import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Approval } from './approval.entity';
import { ApprovalStatus, ApprovalType, LeadStatus } from '../common/enums';
import { TenantService } from '../tenant/tenant.service';
import { Student } from '../student/student.entity';
import { Lead } from '../lead/lead.entity';
import { ApprovalRuleService } from './approvalRule.service';
import { NotificationService } from '../notification/notification.service';
import { UsersService } from '../users/users.service';
import { UserRole, NotificationType } from '../common/enums';

@Injectable()
export class ApprovalService {
    async findLatestApproval(
      businessId: string,
      type: ApprovalType,
      entityId: string,
      branchId: string
    ) {
      return this.approvalRepository.findOne({
        where: {
          businessId,
          type,
          entityId,
          branchId,
        },
        order: {
          createdAt: 'DESC',
        },
      });
    }
  private readonly logger = new Logger(ApprovalService.name);

  constructor(
    @InjectRepository(Approval)
    private readonly approvalRepository: Repository<Approval>,
    private tenantService: TenantService,
    private approvalRuleService: ApprovalRuleService,
    private notificationService: NotificationService,
    private usersService: UsersService,
  ) {}

  private async getRepository(businessId: string): Promise<Repository<Approval>> {
    const dataSource = await this.tenantService.getTenantConnection(businessId);
    return dataSource.getRepository(Approval);
  }

  private async getStudentRepository(businessId: string): Promise<Repository<Student>> {
    const dataSource = await this.tenantService.getTenantConnection(businessId);
    return dataSource.getRepository(Student);
  }

  private async getLeadRepository(businessId: string): Promise<Repository<Lead>> {
    const dataSource = await this.tenantService.getTenantConnection(businessId);
    return dataSource.getRepository(Lead);
  }

  private async create(businessId: string, approvalData: Partial<Approval>): Promise<Approval> {
    const approvalRepository = await this.getRepository(businessId);
    approvalData.businessId = businessId;
    const approval = approvalRepository.create(approvalData);
    return approvalRepository.save(approval);
  }

  async requestApproval(
    businessId: string,
    type: ApprovalType,
    requesterId: string,
    entityId: string,
    branchId: string,
    context: any,
  ): Promise<Approval> {
    const shouldRequireApproval = await this.approvalRuleService.shouldRequireApproval(
      businessId,
      type,
      context,
    );

    const approvalData: Partial<Approval> = {
      businessId,
      type,
      requestedBy: requesterId,
      entityId,
      branchId,
      context,
      requestData: context, // Ensure requestData is always set
      entityType: type === ApprovalType.LEAD_CONVERSION ? 'lead' : type.toLowerCase(),
      status: shouldRequireApproval ? ApprovalStatus.PENDING : ApprovalStatus.APPROVED,
    };

    if (shouldRequireApproval) {
      this.logger.log(`Approval required for ${type} on entity ${entityId}. Creating request.`);
      const approval = await this.create(businessId, approvalData);
      
      // Send notification to approvers
      await this.notifyApprovers(approval);

      return approval;
    } else {
      this.logger.log(`Approval not required for ${type} on entity ${entityId}. Auto-approving.`);
      // If auto-approved, create a record and handle the action immediately
      const approval = await this.create(businessId, approvalData);
      
      if (type === ApprovalType.LEAD_CONVERSION) {
        await this.handleLeadConversionApproval(businessId, approval);
      }
      
      return approval;
    }
  }

  private async notifyApprovers(approval: Approval) {
    const requester = await this.usersService.findOne(approval.requestedBy);
    const rolesToNotify = [UserRole.BRANCH_MANAGER, UserRole.SUPER_ADMIN];
    
    const notificationData = {
      title: `New Approval Request: ${approval.type}`,
      message: `${requester?.name || 'A user'} has requested approval for ${approval.type}.`,
      type: NotificationType.APPROVAL_REQUEST,
      entityId: approval.id,
      entityType: 'Approval',
      context: {
        approvalId: approval.id,
        approvalType: approval.type,
        requesterName: requester?.name,
      },
    };

    await this.notificationService.createNotificationForRoles(
      approval.businessId,
      approval.branchId,
      rolesToNotify,
      notificationData,
    );
  }

  private async notifyRequester(approval: Approval) {
    const approver = await this.usersService.findOne(approval.approvedBy);
    const statusText = approval.status.toLowerCase();

    const notificationData = {
      title: `Approval ${statusText}`,
      message: `Your request for ${approval.type} has been ${statusText} by ${approver?.name || 'an admin'}.`,
      type: NotificationType.APPROVAL_STATUS_CHANGED,
      userId: approval.requestedBy,
      entityId: approval.id,
      entityType: 'Approval',
      context: {
        approvalId: approval.id,
        approvalType: approval.type,
        status: approval.status,
        approverName: approver?.name,
      },
    };

    await this.notificationService.createNotification(
      approval.businessId,
      notificationData,
    );
  }

  private async enrichApprovalsWithUsers(approvals: Approval[]): Promise<any[]> {
    const userIds = new Set<string>();
    approvals.forEach(a => {
      if (a.requestedBy) userIds.add(a.requestedBy);
      if (a.approvedBy) userIds.add(a.approvedBy);
    });

    if (userIds.size === 0) {
      return approvals;
    }

    const users = await this.usersService.findByIds(Array.from(userIds));
    const userMap = new Map(users.map(u => [u.id, u]));

    return approvals.map(a => ({
      ...a,
      requester: userMap.get(a.requestedBy) || null,
      approver: userMap.get(a.approvedBy) || null,
    }));
  }

  async findAll(businessId: string, branchId?: string, status?: ApprovalStatus): Promise<Approval[]> {
    const approvalRepository = await this.getRepository(businessId);
    const where: any = {};
    if (branchId) {
      where.branchId = branchId;
    }
    if (status) {
      where.status = status;
    }
    const approvals = await approvalRepository.find({
      where,
      order: { createdAt: 'DESC' },
    });
    return this.enrichApprovalsWithUsers(approvals);
  }

  async findPending(businessId: string, branchId?: string): Promise<Approval[]> {
    const approvalRepository = await this.getRepository(businessId);
    const where: any = { status: ApprovalStatus.PENDING };
    if (branchId) {
      where.branchId = branchId;
    }
    const approvals = await approvalRepository.find({
      where,
      order: { createdAt: 'DESC' },
    });
    return this.enrichApprovalsWithUsers(approvals);
  }

  async findOne(businessId: string, id: string): Promise<Approval> {
    const approvalRepository = await this.getRepository(businessId);
    const approval = await approvalRepository.findOne({
      where: { id },
    });
    if (!approval) {
      throw new NotFoundException('Approval not found');
    }
    const [enrichedApproval] = await this.enrichApprovalsWithUsers([approval]);
    return enrichedApproval;
  }

  async getStats(businessId: string, branchId?: string): Promise<any> {
    const approvalRepository = await this.getRepository(businessId);
    const where: any = {};
    if (branchId) {
      where.branchId = branchId;
    }

    const all = await approvalRepository.find({ where });
    
    const pending = all.filter(a => a.status === ApprovalStatus.PENDING).length;
    const approved = all.filter(a => a.status === ApprovalStatus.APPROVED).length;
    const rejected = all.filter(a => a.status === ApprovalStatus.REJECTED).length;

    // Count by type
    const byType = {
      expense: all.filter(a => a.type === ApprovalType.EXPENSE).length,
      refund: all.filter(a => a.type === ApprovalType.REFUND).length,
      fee_update: all.filter(a => a.type === ApprovalType.FEE_UPDATE).length,
      fee_correction: all.filter(a => a.type === ApprovalType.FEE_CORRECTION).length,
      student_edit: all.filter(a => a.type === ApprovalType.STUDENT_EDIT).length,
      material_request: all.filter(a => a.type === ApprovalType.MATERIAL_REQUEST).length,
      leave_request: all.filter(a => a.type === ApprovalType.LEAVE_REQUEST).length,
      lead_conversion: all.filter(a => a.type === ApprovalType.LEAD_CONVERSION).length,
    };

    return { total: all.length, pending, approved, rejected, byType };
  }

  private async handleLeadConversionApproval(businessId: string, approval: Approval) {
    const leadRepository = await this.getLeadRepository(businessId);
    const studentRepository = await this.getStudentRepository(businessId);

    const lead = await leadRepository.findOne({ where: { id: approval.entityId } });
    if (!lead) {
      throw new NotFoundException(`Lead with ID ${approval.entityId} not found during approval handling.`);
    }

    // Create student from lead details
    const studentData: Partial<Student> = {
      name: lead.name,
      phone: lead.phone,
      email: lead.email,
      address: lead.address,
      gender: lead.gender,
      dob: lead.dob,
      class: lead.class,
      school: lead.school,
      board: lead.board,
      course: approval.context.course,
      totalFee: approval.context.totalFee,
      discount: approval.context.discount || 0,
      paidAmount: 0,
      branchId: lead.branchId,
      businessId: lead.businessId,
      leadId: lead.id,
      leadStatus: LeadStatus.FOLLOW_UP, // Converted but unpaid
    };
    
    const student = await studentRepository.save(studentRepository.create(studentData));

    // Update lead status
    await leadRepository.update(lead.id, {
      status: LeadStatus.CONVERTED,
      convertedStudentId: student.id,
      convertedAt: new Date(),
    });

    this.logger.log(`Successfully converted lead ${lead.id} to student ${student.id}`);
  }

  async approve(businessId: string, id: string, approverId: string): Promise<Approval> {
    const approvalRepository = await this.getRepository(businessId);
    const approval = await this.findOne(businessId, id);
    
    // Handle lead conversion approval
    if (approval.type === ApprovalType.LEAD_CONVERSION) {
      await this.handleLeadConversionApproval(businessId, approval);
    }
    
    await approvalRepository.update(id, {
      status: ApprovalStatus.APPROVED,
      approvedBy: approverId,
    });

    const updatedApproval = await this.findOne(businessId, id);
    await this.notifyRequester(updatedApproval);

    return updatedApproval;
  }

  async reject(businessId: string, id: string, approverId: string, reason: string): Promise<Approval> {
    const approvalRepository = await this.getRepository(businessId);
    
    await approvalRepository.update(id, {
      status: ApprovalStatus.REJECTED,
      approvedBy: approverId,
      rejectionReason: reason,
    });
    
    const updatedApproval = await this.findOne(businessId, id);
    await this.notifyRequester(updatedApproval);

    // Revert lead status if it was a conversion request
    if (updatedApproval.type === ApprovalType.LEAD_CONVERSION) {
      const leadRepository = await this.getLeadRepository(businessId);
      await leadRepository.update(updatedApproval.entityId, { status: LeadStatus.FOLLOW_UP });
    }

    return updatedApproval;
  }
}
