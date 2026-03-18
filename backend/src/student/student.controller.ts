import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  UseGuards,
  Request,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Query } from '@nestjs/common';
import { StudentService } from './student.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  BranchGuard,
  getEffectiveBranchId,
} from '../auth/guards/branch.guard';

import { CreateStudentDto, UpdateStudentDto } from './student.dto';
import { UserRole } from '../common/enums';

import { FeeService } from '../fee/fee.service';

@ApiTags('students')
@ApiBearerAuth()
@Controller('students')
@UseGuards(JwtAuthGuard, BranchGuard)
export class StudentController {
  constructor(
    private readonly studentService: StudentService,
    private readonly feeService: FeeService,
  ) {}

  // Static routes first
  @Post()
  async create(@Body() dto: CreateStudentDto, @Request() req) {
    dto.businessId = req.user.businessId;
    if (req.user.branchId) dto.branchId = req.user.branchId;
    if (!dto.branchId) throw new BadRequestException('branchId required');
    if (req.user.role === UserRole.COUNSELOR) {
      dto.counselorId = req.user.id;
    }
    return this.studentService.create(dto);
  }

  @Get()
  findAll(@Request() req) {
    return this.studentService.findAll(
      req.user.businessId,
      getEffectiveBranchId(req.user),
    );
  }

      @Get('unpaid/conversions')
      getUnpaidConversions(@Request() req) {
        return this.studentService.getUnpaidConversions(
          req.user.businessId,
          getEffectiveBranchId(req.user),
        );
      }
  
  @Get('unpaid/overdue')
  getUnpaidOverdue(@Request() req) {
    return this.studentService.getOverdueUnpaidConversions(
      req.user.businessId,
      getEffectiveBranchId(req.user),
    );
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string, @Request() req) {
    const branchId = getEffectiveBranchId(req.user);
    // Service layer now handles not found, business, and branch isolation.
    return this.studentService.findOne(id, req.user.businessId, branchId);
  }

  @Get(':id/payments')
  @ApiOperation({ summary: "Get all fee payments for a specific student" })
  async getStudentPayments(@Param('id', ParseUUIDPipe) id: string, @Request() req) {
    const branchId = getEffectiveBranchId(req.user);
    // First, ensure user has access to this student
    await this.studentService.findOne(id, req.user.businessId, branchId);
    // Then, fetch the payments
    return this.feeService.getPaymentsForStudent(req.user.businessId, id);
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentDto,
    @Request() req,
  ) {
    const branchId = getEffectiveBranchId(req.user);
    // Prevent non-admins from changing the branch
    if (![UserRole.SUPER_ADMIN, UserRole.MASTER_ADMIN].includes(req.user.role)) {
      delete dto.branchId;
    }
    // Service layer handles security and finds the student to update.
    return this.studentService.update(id, req.user.businessId, dto, branchId);
  }


  @Post(':id/request-delete')
  requestDelete(@Param('id', ParseUUIDPipe) id: string, @Request() req) {
    const userBranchId = getEffectiveBranchId(req.user);
    if (!userBranchId) {
      throw new ForbiddenException('You must be assigned to a branch to request deletion.');
    }
    return this.studentService.requestDeleteStudent(
      id,
      req.user.businessId,
      req.user.id,
      userBranchId,
    );
  }

  @Post(':id/delete')
  delete(@Param('id', ParseUUIDPipe) id: string, @Request() req) {
    const branchId = getEffectiveBranchId(req.user);
    return this.studentService.deleteStudentWithApproval(
      id,
      req.user.businessId,
      req.user.role,
      branchId,
    );
  }

  @Post(':id/revert-admission')
  revertAdmission(@Param('id', ParseUUIDPipe) id: string, @Request() req) {
    const branchId = getEffectiveBranchId(req.user);
    return this.studentService.revertAdmissionToLead(
      id,
      req.user.businessId,
      branchId,
    );
  }
}
