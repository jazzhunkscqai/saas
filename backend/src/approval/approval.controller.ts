import { Controller, Get, Post, Body, Param, Patch, Query, UseGuards, Request, ForbiddenException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ApprovalService } from './approval.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { BranchGuard, getEffectiveBranchId, canAccessBranch } from '../auth/guards/branch.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole, ApprovalStatus, ApprovalType } from '../common/enums';
import { IsEnum, IsString, IsNotEmpty, IsOptional, IsObject } from 'class-validator';

class CreateApprovalRequestDto {
  @IsEnum(ApprovalType)
  @IsNotEmpty()
  type: ApprovalType;

  @IsString()
  @IsNotEmpty()
  entityId: string;

  @IsObject()
  @IsOptional()
  context: any;

  @IsString()
  @IsOptional()
  branchId?: string;
}

@ApiTags('approvals')
@Controller('approvals')
@UseGuards(JwtAuthGuard, RolesGuard, BranchGuard)
@ApiBearerAuth()
export class ApprovalController {
  constructor(private readonly approvalService: ApprovalService) {}

  // Static routes first
  @Post()
  create(@Body() createApprovalDto: CreateApprovalRequestDto, @Request() req) {
    const { type, entityId, context } = createApprovalDto;
    const requesterId = req.user.id;
    const branchId = req.user.branchId || createApprovalDto.branchId;
    const businessId = req.user.businessId;
    if (!branchId) {
      throw new ForbiddenException('Branch ID is required for this operation.');
    }
    return this.approvalService.requestApproval(
      businessId,
      type,
      requesterId,
      entityId,
      branchId,
      context,
    );
  }

  @Get()
  @Roles(UserRole.BRANCH_MANAGER, UserRole.SUPER_ADMIN, UserRole.MASTER_ADMIN)
  findAll(@Request() req, @Query('status') status?: string) {
    const businessId = req.user.businessId;
    // Use effective branchId based on user role
    const branchId = getEffectiveBranchId(req.user);
    const approvalStatus = status as ApprovalStatus || undefined;
    return this.approvalService.findAll(businessId, branchId, approvalStatus);
  }

  @Get('pending')
  @Roles(UserRole.BRANCH_MANAGER, UserRole.SUPER_ADMIN, UserRole.MASTER_ADMIN)
  findPending(@Request() req) {
    const businessId = req.user.businessId;
    // Use effective branchId based on user role
    const branchId = getEffectiveBranchId(req.user);
    return this.approvalService.findPending(businessId, branchId);
  }

  @Get('stats')
  @Roles(UserRole.BRANCH_MANAGER, UserRole.SUPER_ADMIN, UserRole.MASTER_ADMIN)
  getStats(@Request() req) {
    const businessId = req.user.businessId;
    // Use effective branchId based on user role
    const branchId = getEffectiveBranchId(req.user);
    return this.approvalService.getStats(businessId, branchId);
  }

  // Dynamic routes after
  @Get(':id')
  @Roles(UserRole.BRANCH_MANAGER, UserRole.SUPER_ADMIN, UserRole.MASTER_ADMIN)
  async findOne(@Param('id') id: string, @Request() req) {
    const businessId = req.user.businessId;
    const approval = await this.approvalService.findOne(businessId, id);
    // Validate branch access
    if (approval && !canAccessBranch(req.user, approval.branchId)) {
      throw new ForbiddenException('Access denied: Approval belongs to a different branch');
    }
    return approval;
  }

  @Patch(':id/approve')
  @Roles(UserRole.BRANCH_MANAGER, UserRole.SUPER_ADMIN, UserRole.MASTER_ADMIN)
  async approve(@Param('id') id: string, @Request() req) {
    const businessId = req.user.businessId;
    
    // Validate branch access before approval
    const approval = await this.approvalService.findOne(businessId, id);
    if (approval && !canAccessBranch(req.user, approval.branchId)) {
      throw new ForbiddenException('Access denied: Approval belongs to a different branch');
    }
    
    return this.approvalService.approve(businessId, id, req.user.id);
  }

  @Patch(':id/reject')
  @Roles(UserRole.BRANCH_MANAGER, UserRole.SUPER_ADMIN, UserRole.MASTER_ADMIN)
  async reject(@Param('id') id: string, @Body() body: any, @Request() req) {
    const businessId = req.user.businessId;
    
    // Validate branch access before rejection
    const approval = await this.approvalService.findOne(businessId, id);
    if (approval && !canAccessBranch(req.user, approval.branchId)) {
      throw new ForbiddenException('Access denied: Approval belongs to a different branch');
    }
    
    return this.approvalService.reject(businessId, id, req.user.id, body.reason);
  }
}
