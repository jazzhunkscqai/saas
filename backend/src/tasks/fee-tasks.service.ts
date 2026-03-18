import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { BusinessService } from '../business/business.service';
import { TenantService } from '../tenant/tenant.service';
import { Installment } from '../fee/installment.entity';
import { NotificationService } from '../notification/notification.service';
import { NotificationType, PaymentStatus } from '../common/enums';
import { MoreThanOrEqual, LessThanOrEqual, Between } from 'typeorm';

@Injectable()
export class FeeTasksService {
  private readonly logger = new Logger(FeeTasksService.name);

  constructor(
    private businessService: BusinessService,
    private tenantService: TenantService,
    private notificationService: NotificationService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async handleFeeReminders() {
    this.logger.log('Running daily fee reminder task...');
    const businesses = await this.businessService.findAll();

    for (const business of businesses) {
      try {
        await this.checkOverdueFees(business.id);
        await this.checkUpcomingFees(business.id);
      } catch (error) {
        this.logger.error(`Failed to process fee reminders for business ${business.id}`, error.stack);
      }
    }
  }

  private async checkOverdueFees(businessId: string) {
    const connection = await this.tenantService.getTenantConnection(businessId);
    const installmentRepo = connection.getRepository(Installment);
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const overdueInstallments = await installmentRepo.find({
      where: {
        dueDate: LessThanOrEqual(today),
        status: PaymentStatus.PENDING,
      },
      relations: ['student'],
    });

    for (const installment of overdueInstallments) {
      this.logger.log(`Found overdue fee for student ${installment.student.name} in business ${businessId}`);
      await this.notificationService.createFeeNotification(
        businessId,
        installment.studentId,
        NotificationType.FEE_OVERDUE,
        installment.amount,
        installment.dueDate,
      );
    }
  }

  private async checkUpcomingFees(businessId: string) {
    const connection = await this.tenantService.getTenantConnection(businessId);
    const installmentRepo = connection.getRepository(Installment);

    const today = new Date();
    const upcomingDate = new Date();
    upcomingDate.setDate(today.getDate() + 3); // 3 days from now

    const upcomingInstallments = await installmentRepo.find({
      where: {
        dueDate: Between(today, upcomingDate),
        status: PaymentStatus.PENDING,
      },
      relations: ['student'],
    });

    for (const installment of upcomingInstallments) {
      this.logger.log(`Found upcoming fee for student ${installment.student.name} in business ${businessId}`);
      await this.notificationService.createFeeNotification(
        businessId,
        installment.studentId,
        NotificationType.FEE_DUE,
        installment.amount,
        installment.dueDate,
      );
    }
  }
}
