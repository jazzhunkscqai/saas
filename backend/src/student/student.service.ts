
import {
  Injectable,
  BadRequestException,
  Logger,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { LessThan, Between } from 'typeorm';
import { TenantService } from '../tenant/tenant.service';
import { Student } from './student.entity';
import { Lead } from '../lead/lead.entity';
import { Branch } from '../branch/branch.entity';
import { ApprovalService } from '../approval/approval.service';
import { ApprovalType, ApprovalStatus, LeadStatus, UserRole } from '../common/enums';

@Injectable()
export class StudentService {
  private logger = new Logger(StudentService.name);

  constructor(
    private readonly tenantService: TenantService,
    @Inject(forwardRef(() => ApprovalService))
    private readonly approvalService: ApprovalService,
  ) {}

  private async repo(businessId: string) {
    const conn = await this.tenantService.getTenantConnection(businessId);
    return conn.getRepository(Student);
  }

  private async getLeadRepo(businessId: string) {
    const conn = await this.tenantService.getTenantConnection(businessId);
    return conn.getRepository(Lead);
  }

  private async getBranchRepo(businessId: string) {
    const conn = await this.tenantService.getTenantConnection(businessId);
    return conn.getRepository(Branch);
  }


  async create(dto: Partial<Student>) {
    if (!dto.businessId || !dto.branchId) {
      throw new BadRequestException('businessId & branchId required');
    }

    const studentRepo = await this.repo(dto.businessId);
    const branchRepo = await this.getBranchRepo(dto.businessId);

    // --- Generate Unique Enrollment ID ---
    const branch = await branchRepo.findOne({ where: { id: dto.branchId, businessId: dto.businessId }});
    if (!branch || !branch.code) {
      throw new BadRequestException(`Branch with code not found for ID: ${dto.branchId}`);
    }

    const currentYear = new Date().getFullYear();
    const yearStart = new Date(currentYear, 0, 1);
    const yearEnd = new Date(currentYear, 11, 31, 23, 59, 59);

    const lastStudent = await studentRepo.findOne({
      where: {
        branchId: dto.branchId,
        businessId: dto.businessId,
        createdAt: Between(yearStart, yearEnd),
      },
      order: { enrollmentId: 'DESC' },
    });

    let newSequence = 1;
    if (lastStudent && lastStudent.enrollmentId) {
      const match = lastStudent.enrollmentId.match(/-(\d+)$/);
      if (match) {
        newSequence = parseInt(match[1], 10) + 1;
      }
    }
    
    dto.enrollmentId = `${branch.code}-${currentYear}-${String(newSequence).padStart(4, '0')}`;
    // --- End ID Generation ---

    return studentRepo.save(dto);
  }

  async findOne(id: string, businessId: string, branchId?: string) {
    const studentRepo = await this.repo(businessId);
    const where: any = { id, businessId };
    if (branchId) where.branchId = branchId;
    return studentRepo.findOne({ where });
  }

  async findAll(businessId: string, branchId?: string) {
    const studentRepo = await this.repo(businessId);
    const where: any = { businessId };
    if (branchId) where.branchId = branchId;
    return studentRepo.find({ where });
  }

  async update(id: string, businessId: string, dto: Partial<Student>, branchId?: string) {
    const studentRepo = await this.repo(businessId);
    const student = await this.findOne(id, businessId, branchId);
    if (!student) throw new BadRequestException('Student not found');
    await studentRepo.update(id, dto);
    return studentRepo.findOne({ where: { id, businessId } });
  }

  async requestDeleteStudent(
    businessId: string,
    userId: string,
    studentId: string,
    branchId: string,
  ) {
    return this.approvalService.requestApproval(
      businessId,
      ApprovalType.STUDENT_DELETE,
      userId,
      studentId,
      branchId,
      {},
    );
  }

  async deleteStudentWithApproval(
    studentId: string,
    businessId: string,
    role: UserRole,
    userBranchId?: string,
  ) {
    // Securely fetch the student, respecting branch isolation for the user
    const student = await this.findOne(studentId, businessId, userBranchId);
    if (!student) {
      throw new BadRequestException('Student not found or access denied.');
    }

    const r = await this.repo(businessId);
    // Get repositories for related entities
    const conn = await this.tenantService.getTenantConnection(businessId);
    const feePaymentRepo = conn.getRepository('fee_payments');
    const installmentRepo = conn.getRepository('installments');
    const materialIssueRepo = conn.getRepository('material_issues');

    // Only allow direct delete for privileged roles, otherwise require approval
    if ([UserRole.BRANCH_MANAGER, UserRole.SUPER_ADMIN, UserRole.MASTER_ADMIN].includes(role)) {
      // Remove related records (payments, installments, material issues)
      await feePaymentRepo.delete({ studentId });
      await installmentRepo.delete({ studentId });
      await materialIssueRepo.delete({ studentId });
      await r.delete(studentId);
      return { deleted: true };
    }

    const approval = await this.approvalService.findLatestApproval(
      businessId,
      ApprovalType.STUDENT_DELETE,
      studentId,
      student.branchId, // The student's own branchId for the approval lookup
    );

    if (!approval || approval.status !== ApprovalStatus.APPROVED) {
      throw new BadRequestException('Delete not approved');
    }

    // Remove related records (payments, installments, material issues)
    await feePaymentRepo.delete({ studentId });
    await installmentRepo.delete({ studentId });
    await materialIssueRepo.delete({ studentId });
    await r.delete(studentId);
    return { deleted: true };
  }

  async revertAdmissionToLead(id: string, businessId: string, branchId?: string) {
    const student = await this.findOne(id, businessId, branchId);

    if (Number(student.paidAmount) > 0) {
      throw new BadRequestException('Cannot revert admission for a student who has already paid fees.');
    }

    if (!student.leadId) {
      throw new BadRequestException('This student was not converted from a lead and cannot be reverted.');
    }

    const leadRepo = await this.getLeadRepo(businessId);
    const lead = await leadRepo.findOne({ where: { id: student.leadId, businessId }});

    if (!lead) {
      // This case should be rare, but good to handle.
      // We can still delete the student record.
      await (await this.repo(businessId)).delete(id);
      throw new BadRequestException(`Original lead not found, but student record for ${student.name} has been deleted.`);
    }

    // Reset the lead's status
    await leadRepo.update(lead.id, { 
      status: LeadStatus.FOLLOW_UP,
      convertedStudentId: null,
      convertedAt: null,
    });

    // Delete the student record
    await (await this.repo(businessId)).delete(id);

    return { message: `Admission for ${student.name} successfully reverted to lead.` };
  }


  async getUnpaidConversions(businessId: string, branchId?: string) {
    return (await this.repo(businessId)).find({
      where: { businessId, ...(branchId && { branchId }), paidAmount: 0 },
    });
  }

  async getOverdueUnpaidConversions(businessId: string, branchId?: string) {
    return (await this.repo(businessId)).find({
      where: {
        businessId,
        ...(branchId && { branchId }),
        paidAmount: 0,
        enrollmentDate: LessThan(new Date()),
      },
    });
  }
}



