import { Injectable } from '@nestjs/common';
import { Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { FeePayment } from './fee-payment.entity';
import { Installment } from './installment.entity';
import { Student } from '../student/student.entity';
import { Branch } from '../branch/branch.entity';
import { PaymentStatus, ApprovalType, ApprovalStatus, LeadStatus } from '../common/enums';
import { TenantService } from '../tenant/tenant.service';
import { ApprovalService } from '../approval/approval.service';

// Default GST rate for educational services in India
const DEFAULT_GST_RATE = 18;

@Injectable()
export class FeeService {
  constructor(
    private tenantService: TenantService,
    private eventEmitter: EventEmitter2,
    private approvalService: ApprovalService,
  ) {}

  private async getRepositories(businessId: string) {
    const dataSource = await this.tenantService.getTenantConnection(businessId);
    return {
      feePaymentRepository: dataSource.getRepository(FeePayment),
      installmentRepository: dataSource.getRepository(Installment),
      studentRepository: dataSource.getRepository(Student),
      branchRepository: dataSource.getRepository(Branch),
    };
  }

  async editFeeDetails(
    businessId: string,
    studentId: string,
    newTotalFee: number,
    newDiscount: number,
    userId: string,
    branchId: string,
  ) {
    const { studentRepository } = await this.getRepositories(businessId);
    const student = await studentRepository.findOne({ where: { id: studentId, businessId, branchId } });

    if (!student) {
      throw new Error('Student not found in this branch');
    }

    const originalFee = student.totalFee;
    const originalDiscount = student.discount;

    const approval = await this.approvalService.requestApproval(
      businessId,
      ApprovalType.FEE_UPDATE,
      userId,
      studentId,
      branchId,
      {
        studentName: student.name,
        originalFee,
        newTotalFee,
        originalDiscount,
        newDiscount,
      },
    );

    if (approval.status === ApprovalStatus.APPROVED) {
      student.totalFee = newTotalFee;
      student.discount = newDiscount;
      await studentRepository.save(student);
      // TODO: Recalculate installments
    }

    return { approval, student };
  }

  /**
   * Calculate GST breakdown from total amount
   * In India, GST is inclusive in the final price for services
   * Formula: Taxable Amount = Total / (1 + GST Rate/100)
   */
  private calculateGstBreakdown(
    totalAmount: number,
    gstRate: number = DEFAULT_GST_RATE,
    isInterState: boolean = false,
  ) {
    // Calculate taxable amount (reverse calculation from inclusive price)
    const taxableAmount = totalAmount / (1 + gstRate / 100);
    const totalGst = totalAmount - taxableAmount;

    if (isInterState) {
      // Inter-state: Full GST as IGST
      return {
        taxableAmount: Math.round(taxableAmount * 100) / 100,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: Math.round(totalGst * 100) / 100,
        gstRate,
        isInterState: true,
      };
    } else {
      // Intra-state: Split into CGST and SGST (half each)
      const halfGst = totalGst / 2;
      return {
        taxableAmount: Math.round(taxableAmount * 100) / 100,
        cgstAmount: Math.round(halfGst * 100) / 100,
        sgstAmount: Math.round((totalGst - Math.round(halfGst * 100) / 100) * 100) / 100, // Remainder to avoid rounding errors
        igstAmount: 0,
        gstRate,
        isInterState: false,
      };
    }
  }

  async recordPayment(
    businessId: string,
    paymentData: Partial<FeePayment>,
    user: any,
    businessStateCode?: string,
  ): Promise<FeePayment> {
    // Back-dated entry check
    const paymentDate = new Date(paymentData.paymentDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = (today.getTime() - paymentDate.getTime()) / (1000 * 3600 * 24);

    if (diffDays > 1) {
      const approval = await this.approvalService.requestApproval(
        businessId,
        ApprovalType.BACKDATED_PAYMENT,
        user.id,
        paymentData.studentId,
        user.branchId,
        {
          studentId: paymentData.studentId,
          paymentAmount: paymentData.amount,
          paymentDate: paymentData.paymentDate,
          daysDelayed: Math.floor(diffDays),
        },
      );

      if (approval.status !== ApprovalStatus.APPROVED) {
        throw new Error(
          `Back-dated payment entry requires approval. Request ID: ${approval.id}`,
        );
      }
    }

    try {
      const { feePaymentRepository, installmentRepository, studentRepository, branchRepository } =
        await this.getRepositories(businessId);
      
      console.log('[FeeService.recordPayment] Received paymentData:', paymentData);

      // Validate student exists
      const student = await studentRepository.findOne({
        where: { id: paymentData.studentId, businessId, branchId: user.branchId }, // SECURE FETCH
      });
      
      if (!student) {
        throw new Error(`Student with ID ${paymentData.studentId} not found in your branch`);
      }

      console.log('[FeeService.recordPayment] Student found:', student.id, student.name);

      // Get branch for place of supply (GST)
      let branchStateCode: string | null = null;
      let branch: Branch | null = null;
      if (student.branchId) {
        branch = await branchRepository.findOne({ where: { id: student.branchId, businessId } }); // SECURE FETCH
        if (branch) {
          branchStateCode = branch.stateCode || null;
          paymentData.branchId = student.branchId;
          paymentData.placeOfSupply = branchStateCode || undefined;
        }
      }

      // Determine if inter-state (business state != branch state)
      const isInterState = businessStateCode && branchStateCode
        ? businessStateCode !== branchStateCode
        : false;

      // Calculate GST breakdown
      const amount = Number(paymentData.amount);
      const gstBreakdown = this.calculateGstBreakdown(amount, DEFAULT_GST_RATE, isInterState);
      
      // Add GST fields to payment data
      paymentData.taxableAmount = gstBreakdown.taxableAmount;
      paymentData.gstRate = gstBreakdown.gstRate;
      paymentData.cgstAmount = gstBreakdown.cgstAmount;
      paymentData.sgstAmount = gstBreakdown.sgstAmount;
      paymentData.igstAmount = gstBreakdown.igstAmount;
      paymentData.isInterState = gstBreakdown.isInterState;

      console.log('[FeeService.recordPayment] GST breakdown:', gstBreakdown);

      // Generate sequential receipt number per business
      const lastPayment = await feePaymentRepository.findOne({
        where: { businessId },
        order: { createdAt: 'DESC' },
      });

      let sequenceNumber = 1;
      if (lastPayment && lastPayment.receiptNumber) {
        const match = lastPayment.receiptNumber.match(/\d+$/);
        if (match) {
          sequenceNumber = parseInt(match[0]) + 1;
        }
      }

      paymentData.receiptNumber = `RCP-${String(sequenceNumber).padStart(6, '0')}`;
      paymentData.businessId = businessId;
      console.log('[FeeService.recordPayment] Generated receipt number:', paymentData.receiptNumber);

      // Ensure paymentDate is set (required by DB)
      if (!paymentData.paymentDate) {
        paymentData.paymentDate = new Date();
      }
      const payment = feePaymentRepository.create(paymentData);
      console.log('[FeeService.recordPayment] Created payment entity:', payment);

      const savedPayment = await feePaymentRepository.save(payment);
      console.log('[FeeService.recordPayment] Saved payment:', savedPayment.id);

      // Update student paid amount
      student.paidAmount = Number(student.paidAmount) + Number(paymentData.amount);
      
      // If student was in FOLLOW_UP status and payment is received, convert to CONVERTED
      // This handles counselor-converted students that need payment confirmation
      if (student.leadStatus === LeadStatus.FOLLOW_UP && student.paidAmount > 0) {
        student.leadStatus = LeadStatus.CONVERTED;
        console.log('[FeeService.recordPayment] Student status changed from FOLLOW_UP to CONVERTED after payment');
      }
      
      await studentRepository.save(student);
      console.log('[FeeService.recordPayment] Updated student paid amount to:', student.paidAmount);

      // Calculate payment percentage and create installments
      const paymentPercentage = (student.paidAmount / Number(student.totalFee)) * 100;
      const remainingFee = Number(student.totalFee) - student.paidAmount;

      console.log('[FeeService.recordPayment] Payment percentage:', paymentPercentage);
      console.log('[FeeService.recordPayment] Remaining fee:', remainingFee);

      if (remainingFee > 0) {
        // Delete any existing pending installment for this student
        await installmentRepository.delete({
          studentId: student.id,
          status: PaymentStatus.PENDING,
        });

        // Calculate due date based on payment percentage
        const dueDate = this.calculateDueDate(paymentPercentage);

        // Create new installment
        const installment = installmentRepository.create({
          studentId: student.id,
          businessId,
          amount: remainingFee,
          dueDate,
          status: PaymentStatus.PENDING,
        });

        const savedInstallment = await installmentRepository.save(installment);
        console.log('[FeeService.recordPayment] Created installment:', savedInstallment.id);

        // TODO: Notification service needs to be updated for multi-tenancy
      }

      // Emit WhatsApp event for fee received
      const isPartial = student.paidAmount < Number(student.totalFee);
      this.eventEmitter.emit('fee.received', {
        businessId,
        branchId: student.branchId,
        studentId: student.id,
        studentName: student.name,
        studentPhone: student.phone,
        course: student.course,
        amount: Number(paymentData.amount),
        receiptNo: savedPayment.receiptNumber,
        nextDueDate: remainingFee > 0 ? this.formatDate(this.calculateDueDate((student.paidAmount / Number(student.totalFee)) * 100)) : null,
        isPartial,
        balanceAmount: remainingFee,
        instituteName: 'Our Institute', // Will be replaced with actual business name
      });

      return savedPayment;
    } catch (error: any) {
      console.error('[FeeService.recordPayment] Error:', error.message || error);
      console.error('[FeeService.recordPayment] Stack:', error.stack);
      throw error;
    }
  }

  /**
   * Format date to readable string
   */
  private formatDate(date: Date): string {
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  /**
   * Calculate due date based on payment percentage
   * - If paid < 35%: due date after 25 days
   * - If 35% <= paid < 50%: due date after 30 days
   * - If 50% <= paid <= 90%: due date after 46 days
   * - If 90% < paid < 100%: due date after 60 days
   */
  private calculateDueDate(paymentPercentage: number): Date {
    const dueDate = new Date();
    let daysToAdd = 25; // default

    if (paymentPercentage < 35) {
      daysToAdd = 25;
    } else if (paymentPercentage < 50) {
      daysToAdd = 30;
    } else if (paymentPercentage <= 90) {
      daysToAdd = 46;
    } else {
      daysToAdd = 60;
    }

    dueDate.setDate(dueDate.getDate() + daysToAdd);
    return dueDate;
  }

  async getPayments(businessId: string, branchId?: string): Promise<FeePayment[]> {
    const { feePaymentRepository } = await this.getRepositories(businessId);
    
    const queryBuilder = feePaymentRepository
      .createQueryBuilder('payment')
      .leftJoinAndSelect('payment.student', 'student')
      .where('payment.businessId = :businessId', { businessId });

    if (branchId) {
      queryBuilder.andWhere('payment.branchId = :branchId', { branchId });
    }

    return queryBuilder.orderBy('payment.createdAt', 'DESC').getMany();
  }

  async getPaymentsForStudent(businessId: string, studentId: string): Promise<FeePayment[]> {
    const { feePaymentRepository } = await this.getRepositories(businessId);
    return feePaymentRepository.find({
      where: { businessId, studentId },
      order: { paymentDate: 'DESC' },
    });
  }

  async createInstallments(businessId: string, installmentsData: Partial<Installment>[]): Promise<Installment[]> {
    const { installmentRepository } = await this.getRepositories(businessId);
    const installmentsWithBusinessId = installmentsData.map(i => ({ ...i, businessId }));
    const installments = installmentRepository.create(installmentsWithBusinessId);
    return installmentRepository.save(installments);
  }

  async getInstallments(businessId: string, studentId: string): Promise<Installment[]> {
    const { installmentRepository } = await this.getRepositories(businessId);
    return installmentRepository.find({
      where: { studentId, businessId },
      order: { dueDate: 'ASC' },
    });
  }

  /**
   * Get comprehensive receipt data for printing/sharing
   * Includes business, branch, student, payment, and installment details
   */
  async getReceiptData(businessId: string, paymentId: string, branchId?: string): Promise<any> {
    const { feePaymentRepository, studentRepository, installmentRepository, branchRepository } = 
      await this.getRepositories(businessId);

    // Get payment with student, ensuring it's in the correct branch if provided
    const paymentWhere: any = { id: paymentId, businessId };
    if (branchId) {
      paymentWhere.branchId = branchId;
    }
    const payment = await feePaymentRepository.findOne({
      where: paymentWhere,
      relations: ['student'],
    });

    if (!payment) {
      return null;
    }

    // Get student details securely
    const student = payment.student || await studentRepository.findOne({
      where: { id: payment.studentId, businessId },
    });

    // Get branch details securely
    let branch = null;
    if (payment.branchId || student?.branchId) {
      branch = await branchRepository.findOne({
        where: { id: payment.branchId || student?.branchId, businessId },
      });
    }

    // Get next pending installment
    let nextInstallment = null;
    if (student) {
      const pendingInstallments = await installmentRepository.find({
        where: { studentId: student.id, businessId, status: PaymentStatus.PENDING },
        order: { dueDate: 'ASC' },
        take: 1,
      });
      nextInstallment = pendingInstallments[0] || null;
    }

    // Calculate payment type and remaining balance
    const totalFee = student ? Number(student.totalFee) : 0;
    const paidAmount = student ? Number(student.paidAmount) : 0;
    const pendingAmount = totalFee - paidAmount;
    const isPartialPayment = pendingAmount > 0;
    const paymentType = isPartialPayment ? 'Partial Payment' : 'Full Payment';

    return {
      payment: {
        id: payment.id,
        receiptNumber: payment.receiptNumber,
        amount: Number(payment.amount),
        taxableAmount: Number(payment.taxableAmount) || null,
        gstRate: Number(payment.gstRate) || 18,
        cgstAmount: Number(payment.cgstAmount) || null,
        sgstAmount: Number(payment.sgstAmount) || null,
        igstAmount: Number(payment.igstAmount) || null,
        isInterState: payment.isInterState || false,
        placeOfSupply: payment.placeOfSupply,
        paymentMode: payment.paymentMode,
        transactionId: payment.transactionId,
        remarks: payment.remarks,
        createdAt: payment.createdAt,
        paymentType,
        pendingAmount,
        isPartialPayment,
      },
      student: student ? {
        id: student.id,
        enrollmentId: student.enrollmentId,
        name: student.name,
        parentName: student.parentName,
        phone: student.phone,
        email: student.email,
        course: student.course,
        class: student.class,
        totalFee: Number(student.totalFee),
        paidAmount: Number(student.paidAmount),
        branchId: student.branchId,
      } : null,
      branch: branch ? {
        id: branch.id,
        name: branch.name,
        address: branch.address,
        phone: branch.phone,
        email: branch.email,
        city: branch.city,
        pincode: branch.pincode,
        stateCode: branch.stateCode,
      } : null,
      nextInstallment: nextInstallment ? {
        dueDate: nextInstallment.dueDate,
        amount: Number(nextInstallment.amount),
      } : null,
    };
  }

}
