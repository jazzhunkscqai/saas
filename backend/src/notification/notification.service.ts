import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Notification } from './notification.entity';
import { Student } from '../student/student.entity';
import { User } from '../users/user.entity';
import { UserRole, NotificationType, NotificationStatus } from '../common/enums';
import { TenantService } from '../tenant/tenant.service';
import { GstStatement, GstFilingStatus } from '../gst/gst-statement.entity';

@Injectable()
export class NotificationService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private tenantService: TenantService,
  ) {}

  private async getRepositories(businessId: string) {
    const dataSource = await this.tenantService.getTenantConnection(businessId);
    return {
      notificationRepository: dataSource.getRepository(Notification),
      studentRepository: dataSource.getRepository(Student),
      // gstRepository is not a standard entity, so we remove it for now
      // gstRepository: dataSource.getRepository(GstStatement),
    };
  }

  async createNotification(
    businessId: string,
    notificationData: Partial<Notification>,
  ): Promise<Notification> {
    const { notificationRepository } = await this.getRepositories(businessId);
    const notification = notificationRepository.create({
      ...notificationData,
      businessId,
      status: NotificationStatus.UNREAD,
    });
    return notificationRepository.save(notification);
  }

  async createNotificationForRoles(
    businessId: string,
    branchId: string,
    roles: UserRole[],
    notificationData: Partial<Notification>,
  ): Promise<void> {
    const users = await this.userRepository.find({
      where: {
        businessId,
        branchId,
        role: In(roles),
      },
    });

    if (users.length === 0) return;

    const notifications = users.map(user => ({
      ...notificationData,
      userId: user.id,
      businessId,
      status: NotificationStatus.UNREAD,
    }));

    const { notificationRepository } = await this.getRepositories(businessId);
    await notificationRepository.save(notifications);
  }

  async createFeeNotification(
    businessId: string,
    studentId: string,
    notificationType: NotificationType,
    dueAmount: number,
    dueDate: Date,
  ): Promise<void> {
    const { notificationRepository, studentRepository } = await this.getRepositories(businessId);
    
    // Get student details
    const student = await studentRepository.findOne({
      where: { id: studentId },
    });

    if (!student) {
      return;
    }

    // Get all account users for this branch from master DB
    const accountUsers = await this.userRepository.find({
      where: {
        branchId: student.branchId,
        role: UserRole.ACCOUNTS,
        businessId,
      },
    });

    // Create notification for each account user
    const notifications = accountUsers.map((user) => {
      const { title, message } = this.getNotificationContent(
        notificationType,
        student,
        dueAmount,
        dueDate,
      );

      return notificationRepository.create({
        type: notificationType,
        status: NotificationStatus.UNREAD,
        title,
        message,
        studentId,
        userId: user.id,
        dueAmount,
        dueDate,
        businessId,
      });
    });

    if (notifications.length > 0) {
      await notificationRepository.save(notifications);
    }
  }

  private getNotificationContent(
    type: NotificationType,
    student: Student,
    dueAmount: number,
    dueDate: Date,
  ): { title: string; message: string } {
    const formattedDate = new Date(dueDate).toLocaleDateString('en-IN');
    const formattedAmount = dueAmount.toFixed(2);

    switch (type) {
      case NotificationType.FEE_DUE:
        return {
          title: `Fee Due - ${student.name}`,
          message: `Student ${student.name} (${student.enrollmentId || 'N/A'}) has a fee of ₹${formattedAmount} due on ${formattedDate}.`,
        };

      case NotificationType.FEE_OVERDUE:
        return {
          title: `Fee Overdue - ${student.name}`,
          message: `Fee of ₹${formattedAmount} for student ${student.name} (${student.enrollmentId || 'N/A'}) is overdue since ${formattedDate}.`,
        };
      
      case NotificationType.PAYMENT_RECEIVED:
        return {
          title: `Payment Received - ${student.name}`,
          message: `Received a payment of ₹${formattedAmount} from student ${student.name} (${student.enrollmentId || 'N/A'}).`,
        };

      default:
        return {
          title: 'Notification',
          message: 'You have a new notification.',
        };
    }
  }

  async getNotificationsForUser(
    businessId: string,
    userId: string,
    status?: NotificationStatus,
  ): Promise<Notification[]> {
    const { notificationRepository } = await this.getRepositories(businessId);
    const where: any = { userId };
    if (status) {
      where.status = status;
    }
    return notificationRepository.find({
      where,
      order: { createdAt: 'DESC' },
    });
  }

  async markAsRead(businessId: string, notificationId: string, userId: string): Promise<Notification> {
    const { notificationRepository } = await this.getRepositories(businessId);
    const notification = await notificationRepository.findOne({ where: { id: notificationId, userId } });
    if (!notification) {
      throw new Error('Notification not found or access denied');
    }
    notification.status = NotificationStatus.READ;
    return notificationRepository.save(notification);
  }

  async markAllAsRead(businessId: string, userId: string): Promise<any> {
    const { notificationRepository } = await this.getRepositories(businessId);
    await notificationRepository.update(
      { userId, status: NotificationStatus.UNREAD },
      { status: NotificationStatus.READ },
    );
    return { success: true, message: 'All notifications marked as read.' };
  }

  async createGstPendingNotification(businessId: string, month: number, year: number): Promise<void> {
    const filingMonth = `${year}-${String(month).padStart(2, '0')}`;
    const notificationData = {
      businessId,
      type: NotificationType.GST_PENDING,
      title: 'GST Filing Due',
      message: `GST filing for ${filingMonth} is due.`,
      entityType: 'GstStatement',
      context: { month, year },
    };
    // This should probably notify users with 'ACCOUNTS' role
    await this.createNotificationForRoles(businessId, null, [UserRole.ACCOUNTS, UserRole.SUPER_ADMIN], notificationData);
  }

  async dismissGstPendingNotification(businessId: string, month: number, year: number): Promise<void> {
    const { notificationRepository } = await this.getRepositories(businessId);
    await notificationRepository.update(
      {
        businessId,
        type: NotificationType.GST_PENDING,
        context: { month, year },
        status: NotificationStatus.UNREAD,
      },
      { status: NotificationStatus.DISMISSED },
    );
  }

  // This method is for system-wide notifications, like GST filings
  async createGstNotification(
    businessId: string,
    gstStatementId: string,
    filingMonth: string,
  ): Promise<void> {
    // This method needs to be re-evaluated as GstStatement is not a standard entity
  }

  async getGstPendingNotifications(businessId: string): Promise<Notification[]> {
    const { notificationRepository } = await this.getRepositories(businessId);
    return notificationRepository.find({
      where: {
        type: NotificationType.GST_PENDING,
        status: NotificationStatus.UNREAD,
      },
    });
  }
}
