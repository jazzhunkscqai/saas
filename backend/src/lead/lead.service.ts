import { Injectable, BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { Lead, LeadFollowUp, LeadSource } from './lead.entity';
import { TenantService } from '../tenant/tenant.service';
import { LeadStatus, ApprovalType, ApprovalStatus } from '../common/enums';
import { ApprovalService } from '../approval/approval.service';
import { StudentService } from '../student/student.service';
import { Student } from '../student/student.entity';

@Injectable()
export class LeadService {
  private readonly logger = new Logger(LeadService.name);

  constructor(
    private tenantService: TenantService,
    private approvalService: ApprovalService,
    private studentService: StudentService,
  ) {}

  private async getLeadRepository(businessId: string) {
    const connection = await this.tenantService.getTenantConnection(businessId);
    return connection.getRepository(Lead);
  }

  private async getFollowUpRepository(businessId: string) {
    const connection = await this.tenantService.getTenantConnection(businessId);
    return connection.getRepository(LeadFollowUp);
  }

  private async repo(businessId: string) {
    const conn = await this.tenantService.getTenantConnection(businessId);
    return conn.getRepository(Lead);
  }

  private async convertLeadToStudent(lead: Lead, data: any) {
    return this.studentService.create({
      name: lead.name,
      phone: lead.phone,
      branchId: lead.branchId,
      businessId: lead.businessId,
      course: data.course,
      totalFee: data.totalFee,
      paidAmount: 0,
      enrollmentDate: new Date(),
      leadId: lead.id,
    });
  }

  async requestConversion(
    leadId: string,
    businessId: string,
    userId: string,
    conversionData: {
      course: string;
      totalFee: number;
      discount?: number;
      studentId?: string;
      enrollmentDate?: Date;
      remarks?: string;
    },
  ): Promise<any> {
    const lead = await this.findOne(leadId, businessId);
    if (lead.status === LeadStatus.CONVERTED) {
      throw new BadRequestException('Lead is already converted.');
    }

    const approval = await this.approvalService.requestApproval(
      businessId,
      ApprovalType.LEAD_CONVERSION,
      userId,
      leadId,
      lead.branchId,
      {
        leadName: lead.name,
        leadPhone: lead.phone,
        ...conversionData,
      },
    );

    const leadRepository = await this.getLeadRepository(businessId);
    if (approval.status === ApprovalStatus.APPROVED) {
      // Auto-approved, so convert immediately
      const student = await this.convertLeadToStudent(lead, conversionData);
      await leadRepository.update(leadId, {
        status: LeadStatus.CONVERTED,
        convertedStudentId: student.id,
        convertedAt: new Date(),
      });
      return { ...approval, student };
    } else {
      // Pending approval
      await leadRepository.update(leadId, { status: LeadStatus.PENDING_CONVERSION });
      return approval;
    }
  }

  async create(leadData: Partial<Lead>): Promise<Lead> {
    try {
      // Validate required fields
      if (!leadData.name) throw new BadRequestException('name is required');
      if (!leadData.phone) throw new BadRequestException('phone is required');
      if (!leadData.branchId) throw new BadRequestException('branchId is required');
      if (!leadData.businessId) throw new BadRequestException('businessId is required');
      if (!leadData.counselorId) throw new BadRequestException('counselorId is required');

      const repository = await this.getLeadRepository(leadData.businessId);
      const lead = repository.create({
        ...leadData,
        status: LeadStatus.NEW,
      });
      this.logger.log(`[LeadService.create] Created lead for: ${leadData.name}`);
      return await repository.save(lead);
    } catch (error: any) {
      this.logger.error('[LeadService.create] Error:', error);
      if (error.status === 400) {
        throw error;
      }
      throw new BadRequestException(error.message || 'Failed to create lead');
    }
  }

  async findAll(businessId: string, branchId?: string, counselorId?: string, status?: LeadStatus): Promise<Lead[]> {
    if (!businessId) {
      throw new BadRequestException('businessId is required');
    }
    const repository = await this.getLeadRepository(businessId);
    
    const queryBuilder = repository.createQueryBuilder('lead')
      .leftJoinAndSelect('lead.followUps', 'followUps')
      .orderBy('lead.createdAt', 'DESC')
      .addOrderBy('followUps.createdAt', 'DESC');

    if (branchId) {
      queryBuilder.andWhere('lead.branchId = :branchId', { branchId });
    }
    
    if (counselorId) {
      queryBuilder.andWhere('lead.counselorId = :counselorId', { counselorId });
    }

    if (status) {
      queryBuilder.andWhere('lead.status = :status', { status });
    }

    return queryBuilder.getMany();
  }

  async findOne(id: string, businessId: string, branchId?: string): Promise<Lead> {
    if (!businessId) {
      throw new BadRequestException('businessId is required');
    }
    const repository = await this.getLeadRepository(businessId);
    
    const whereClause: any = { id, businessId };
    if (branchId) {
      whereClause.branchId = branchId;
    }

    const lead = await repository.findOne({
      where: whereClause,
      relations: ['followUps'],
      order: { followUps: { createdAt: 'DESC' } },
    });
    
    if (!lead) {
      throw new NotFoundException(`Lead with ID ${id} not found in this business/branch`);
    }
    
    return lead;
  }

  async update(id: string, businessId: string, updateData: Partial<Lead>, branchId?: string): Promise<Lead> {
    if (!businessId) {
      throw new BadRequestException('businessId is required');
    }
    const repository = await this.getLeadRepository(businessId);

    const whereClause: any = { id, businessId };
    if (branchId) {
      whereClause.branchId = branchId;
    }
    
    const updateResult = await repository.update(whereClause, updateData);

    if (updateResult.affected === 0) {
      throw new NotFoundException(`Lead with ID ${id} not found in this business/branch`);
    }

    return this.findOne(id, businessId, branchId);
  }

  async addFollowUp(
    leadId: string,
    businessId: string,
    followUpData: {
      remarks: string;
      status: LeadStatus;
      nextFollowUpDate?: Date;
      nextFollowUpTime?: string;
      addedById: string;
      addedByName: string;
    }
  ): Promise<Lead> {
    if (!businessId) {
      throw new BadRequestException('businessId is required');
    }

    const leadRepository = await this.getLeadRepository(businessId);
    const followUpRepository = await this.getFollowUpRepository(businessId);

    // Create follow-up record
    const followUp = followUpRepository.create({
      leadId,
      remarks: followUpData.remarks,
      status: followUpData.status,
      nextFollowUpDate: followUpData.nextFollowUpDate,
      nextFollowUpTime: followUpData.nextFollowUpTime,
      addedById: followUpData.addedById,
      addedByName: followUpData.addedByName,
    });
    await followUpRepository.save(followUp);

    // Update lead status and next follow-up
    await leadRepository.update(leadId, {
      status: followUpData.status,
      nextFollowUpDate: followUpData.nextFollowUpDate,
      nextFollowUpTime: followUpData.nextFollowUpTime,
    });

    return this.findOne(leadId, businessId);
  }

  async getFollowUpsDue(businessId: string, branchId?: string, counselorId?: string): Promise<Lead[]> {
    if (!businessId) {
      throw new BadRequestException('businessId is required');
    }
    
    const repository = await this.getLeadRepository(businessId);
    const today = new Date().toISOString().split('T')[0];
    
    const queryBuilder = repository.createQueryBuilder('lead')
      .leftJoinAndSelect('lead.followUps', 'followUps')
      .where('lead.nextFollowUpDate <= :today', { today })
      .andWhere('lead.status NOT IN (:...excludedStatuses)', { 
        excludedStatuses: [LeadStatus.CONVERTED, LeadStatus.DROPPED] 
      })
      .orderBy('lead.nextFollowUpDate', 'ASC');

    if (branchId) {
      queryBuilder.andWhere('lead.branchId = :branchId', { branchId });
    }
    
    if (counselorId) {
      queryBuilder.andWhere('lead.counselorId = :counselorId', { counselorId });
    }

    return queryBuilder.getMany();
  }

  async getTodaysWalkIns(businessId: string, branchId?: string, counselorId?: string): Promise<Lead[]> {
    if (!businessId) {
      throw new BadRequestException('businessId is required');
    }
    
    const repository = await this.getLeadRepository(businessId);
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));
    
    const queryBuilder = repository.createQueryBuilder('lead')
      .leftJoinAndSelect('lead.followUps', 'followUps')
      .where('lead.createdAt >= :startOfDay', { startOfDay })
      .andWhere('lead.createdAt <= :endOfDay', { endOfDay })
      .orderBy('lead.createdAt', 'DESC');

    if (branchId) {
      queryBuilder.andWhere('lead.branchId = :branchId', { branchId });
    }
    
    if (counselorId) {
      queryBuilder.andWhere('lead.counselorId = :counselorId', { counselorId });
    }

    return queryBuilder.getMany();
  }

  async getStats(businessId: string, branchId?: string, counselorId?: string): Promise<any> {
    if (!businessId) {
      throw new BadRequestException('businessId is required');
    }
    
    const repository = await this.getLeadRepository(businessId);
    const today = new Date().toISOString().split('T')[0];
    
    let baseQuery: any = {};
    if (branchId) baseQuery.branchId = branchId;
    if (counselorId) baseQuery.counselorId = counselorId;

    const [
      totalLeads,
      newLeads,
      followUpLeads,
      convertedLeads,
      droppedLeads,
      pendingConversion,
    ] = await Promise.all([
      repository.count({ where: baseQuery }),
      repository.count({ where: { ...baseQuery, status: LeadStatus.NEW } }),
      repository.count({ where: { ...baseQuery, status: LeadStatus.FOLLOW_UP } }),
      repository.count({ where: { ...baseQuery, status: LeadStatus.CONVERTED } }),
      repository.count({ where: { ...baseQuery, status: LeadStatus.DROPPED } }),
      repository.count({ where: { ...baseQuery, status: LeadStatus.PENDING_CONVERSION } }),
    ]);

    // Get follow-ups due today
    const followUpsDueQuery = repository.createQueryBuilder('lead')
      .where('lead.nextFollowUpDate <= :today', { today })
      .andWhere('lead.status NOT IN (:...excludedStatuses)', { 
        excludedStatuses: [LeadStatus.CONVERTED, LeadStatus.DROPPED] 
      });
    
    if (branchId) followUpsDueQuery.andWhere('lead.branchId = :branchId', { branchId });
    if (counselorId) followUpsDueQuery.andWhere('lead.counselorId = :counselorId', { counselorId });
    
    const followUpsDueCount = await followUpsDueQuery.getCount();

    // Get today's walk-ins
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todaysWalkInsQuery = repository.createQueryBuilder('lead')
      .where('lead.createdAt >= :todayStart', { todayStart });
    
    if (branchId) todaysWalkInsQuery.andWhere('lead.branchId = :branchId', { branchId });
    if (counselorId) todaysWalkInsQuery.andWhere('lead.counselorId = :counselorId', { counselorId });
    
    const todaysWalkIns = await todaysWalkInsQuery.getCount();

    return {
      totalLeads,
      newLeads,
      followUpLeads,
      convertedLeads,
      droppedLeads,
      pendingConversion,
      followUpsDue: followUpsDueCount,
      todaysWalkIns,
      conversionRate: totalLeads > 0 ? ((convertedLeads / totalLeads) * 100).toFixed(1) : 0,
    };
  }
}
