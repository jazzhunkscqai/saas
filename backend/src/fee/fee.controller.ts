import { Controller, Get, Post, Body, Param, UseGuards, Request, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FeeService } from './fee.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BranchGuard, getEffectiveBranchId } from '../auth/guards/branch.guard';
import { StudentService } from '../student/student.service';
import { Business } from '../business/business.entity';
import { UserRole } from '../common/enums';

@ApiTags('fees')
@Controller('fees')
@UseGuards(JwtAuthGuard, BranchGuard)
@ApiBearerAuth()
export class FeeController {
  constructor(
    private readonly feeService: FeeService,
    private readonly studentService: StudentService,
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
  ) {}

  // Static routes first
  @Post('payment')
  @ApiOperation({ summary: 'Record a fee payment with GST calculation' })
  async recordPayment(@Body() paymentDto: any, @Request() req) {
    try {
      console.log('[FeeController.recordPayment] Received payment data:', paymentDto);
      // Validate required fields
      if (!paymentDto.studentId) throw new BadRequestException('studentId is required');
      if (!paymentDto.amount) throw new BadRequestException('amount is required');
      if (!paymentDto.paymentMode) throw new BadRequestException('paymentMode is required');
      
      const businessId = req.user.businessId;
      const userBranchId = getEffectiveBranchId(req.user);

      // Branch-level users must be assigned to a branch
      if (req.user.role !== UserRole.SUPER_ADMIN && !userBranchId) {
        throw new ForbiddenException('You must be assigned to a branch to record payments.');
      }
      
      // Verify student exists in the accessible branch before proceeding
      const student = await this.studentService.findOne(paymentDto.studentId, businessId, userBranchId);
      if (!student) {
        throw new BadRequestException('Student not found in your accessible branch.');
      }

      // Get business for GST state code
      const business = await this.businessRepository.findOne({ where: { id: businessId } });
      const businessStateCode = business?.stateCode;
      
      paymentDto.collectedBy = req.user.id;
      console.log('[FeeController.recordPayment] Setting collectedBy to:', req.user.id);
      
      const result = await this.feeService.recordPayment(businessId, paymentDto, req.user, businessStateCode);
      console.log('[FeeController.recordPayment] Payment recorded successfully:', result.id);
      return result;
    } catch (error: any) {
      console.error('[FeeController.recordPayment] Error:', error.message || error);
      throw error;
    }
  }

  @Get('payments')
  getPayments(@Request() req) {
    const businessId = req.user.businessId;
    // Use effective branchId based on user role
    const branchId = getEffectiveBranchId(req.user);
    return this.feeService.getPayments(businessId, branchId);
  }

  // Dynamic routes after
  @Get('receipt/:paymentId')
  @ApiOperation({ summary: 'Get full receipt data for a payment (GST-compliant)' })
  async getReceipt(@Param('paymentId') paymentId: string, @Request() req) {
    const businessId = req.user.businessId;
    const branchId = getEffectiveBranchId(req.user);
    
    // Get business details
    const business = await this.businessRepository.findOne({ where: { id: businessId } });
    if (!business) {
      throw new NotFoundException('Business not found');
    }

    // Get payment with all details, now secured by branchId in the service
    const receiptData = await this.feeService.getReceiptData(businessId, paymentId, branchId);
    if (!receiptData) {
      throw new NotFoundException('Payment not found or you do not have permission to view it.');
    }
    
    // Return comprehensive receipt data
    return {
      // Business info
      business: {
        name: business.name,
        gstNumber: business.gstNumber,
        stateCode: business.stateCode,
        address: business.address,
        phone: business.phone,
        email: business.email,
        logo: business.logo,
      },
      // Branch info (where payment was collected)
      branch: receiptData.branch,
      // Payment details
      payment: receiptData.payment,
      // Student info
      student: receiptData.student,
      // Installment info (if any pending)
      nextInstallment: receiptData.nextInstallment,
    };
  }

  @Post('installments')
  createInstallments(@Body() installmentsDto: any, @Request() req) {
    const businessId = req.user.businessId;
    return this.feeService.createInstallments(businessId, installmentsDto.installments);
  }

  @Get('installments/:studentId')
  async getInstallments(@Param('studentId') studentId: string, @Request() req) {
    const businessId = req.user.businessId;
    const branchId = getEffectiveBranchId(req.user);

    // Securely check if student exists in the accessible scope before fetching installments
    await this.studentService.findOne(studentId, businessId, branchId);

    return this.feeService.getInstallments(businessId, studentId);
  }
}
