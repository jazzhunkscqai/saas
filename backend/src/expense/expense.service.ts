import { Injectable, BadRequestException, ForbiddenException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Expense } from './expense.entity';
import { ApprovalStatus, UserRole, ApprovalType } from '../common/enums';
import { TenantService } from '../tenant/tenant.service';
import { ApprovalService } from '../approval/approval.service';

@Injectable()
export class ExpenseService {
  constructor(
    private tenantService: TenantService,
    private approvalService: ApprovalService,
  ) {}

  private async getRepository(businessId: string): Promise<Repository<Expense>> {
    const dataSource = await this.tenantService.getTenantConnection(businessId);
    return dataSource.getRepository(Expense);
  }

  async create(businessId: string, expenseData: Partial<Expense>, user: any): Promise<Expense> {
    const expenseRepository = await this.getRepository(businessId);
    
    if (user.role !== UserRole.ACCOUNTS) {
      throw new ForbiddenException('Only accounts users can add expenses');
    }

    // Create the expense first, so we have an ID
    expenseData.branchId = user.branchId;
    expenseData.businessId = businessId;
    expenseData.approvalStatus = ApprovalStatus.PENDING; // Start as pending
    const expense = expenseRepository.create(expenseData);
    await expenseRepository.save(expense);

    // Now, request approval
    const approval = await this.approvalService.requestApproval(
      businessId,
      ApprovalType.EXPENSE,
      user.id,
      expense.id,
      user.branchId,
      { amount: expense.amount, category: expense.category }
    );

    // Update expense status based on approval result
    expense.approvalStatus = approval.status;
    return expenseRepository.save(expense);
  }

  async findAll(businessId: string, branchId?: string): Promise<Expense[]> {
    const expenseRepository = await this.getRepository(businessId);
    const where = branchId ? { branchId } : {};
    return expenseRepository.find({
      where,
      order: { expenseDate: 'DESC' },
    });
  }

  async findOne(businessId: string, id: string, branchId?: string): Promise<Expense> {
    const expenseRepository = await this.getRepository(businessId);
    
    const whereClause: any = { id, businessId };
    if (branchId) {
      whereClause.branchId = branchId;
    }

    const expense = await expenseRepository.findOne({ where: whereClause });
    if (!expense) {
      throw new BadRequestException('Expense not found or you do not have permission to access it.');
    }
    return expense;
  }

  async getReport(
    businessId: string, 
    branchId?: string, 
    fromDate?: Date, 
    toDate?: Date
  ): Promise<{ category: string; total: number; count: number }[]> {
    const expenseRepository = await this.getRepository(businessId);
    const queryBuilder = expenseRepository.createQueryBuilder('expense')
      .select('expense.category', 'category')
      .addSelect('SUM(expense.amount)', 'total')
      .addSelect('COUNT(expense.id)', 'count')
      .where('expense.businessId = :businessId', { businessId })
      .andWhere('expense.approvalStatus = :status', { status: ApprovalStatus.APPROVED })
      .groupBy('expense.category')
      .orderBy('total', 'DESC');

    if (branchId) {
      queryBuilder.andWhere('expense.branchId = :branchId', { branchId });
    }

    if (fromDate && toDate) {
      queryBuilder.andWhere('expense.expenseDate BETWEEN :fromDate AND :toDate', { fromDate, toDate });
    } else if (fromDate) {
      queryBuilder.andWhere('expense.expenseDate >= :fromDate', { fromDate });
    } else if (toDate) {
      queryBuilder.andWhere('expense.expenseDate <= :toDate', { toDate });
    }

    const report = await queryBuilder.getRawMany();
    // Convert raw results to correctly typed numbers
    return report.map(r => ({
      category: r.category,
      total: parseFloat(r.total),
      count: parseInt(r.count, 10),
    }));
  }
}
