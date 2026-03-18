import { Controller, Get, Post, Body, Param, UseGuards, Request, BadRequestException, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ExpenseService } from './expense.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BranchGuard, getEffectiveBranchId } from '../auth/guards/branch.guard';

@ApiTags('expenses')
@Controller('expenses')
@UseGuards(JwtAuthGuard, BranchGuard)
@ApiBearerAuth()
export class ExpenseController {
  constructor(private readonly expenseService: ExpenseService) {}

  // Static routes first
  @Post()
  create(@Body() createExpenseDto: any, @Request() req) {
    if (!req.user.branchId) {
      throw new BadRequestException('User must be assigned to a branch to create expenses');
    }
    createExpenseDto.recordedBy = req.user.id;
    const businessId = req.user.businessId;
    return this.expenseService.create(businessId, createExpenseDto, req.user);
  }

  @Get()
  findAll(@Request() req) {
    const businessId = req.user.businessId;
    const branchId = getEffectiveBranchId(req.user);
    return this.expenseService.findAll(businessId, branchId);
  }

  @Get('report')
  @ApiOperation({ summary: 'Get a category-wise expense report' })
  getReport(
    @Request() req,
    @Query('branchId') branchId?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const businessId = req.user.businessId;
    let targetBranchId = getEffectiveBranchId(req.user);

    // Super admin can filter by branch, other users are restricted to their own.
    if (targetBranchId === undefined && branchId) {
      targetBranchId = branchId;
    }
    
    const from = fromDate ? new Date(fromDate) : undefined;
    const to = toDate ? new Date(toDate) : undefined;

    return this.expenseService.getReport(businessId, targetBranchId, from, to);
  }

  // Dynamic routes after
  @Get(':id')
  findOne(@Param('id') id: string, @Request() req) {
    const businessId = req.user.businessId;
    const branchId = getEffectiveBranchId(req.user);
    return this.expenseService.findOne(businessId, id, branchId);
  }
}
