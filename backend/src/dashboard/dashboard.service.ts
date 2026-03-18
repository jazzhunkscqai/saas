import { Injectable } from '@nestjs/common';
import { Between } from 'typeorm';
import { Student } from '../student/student.entity';
import { FeePayment } from '../fee/fee-payment.entity';
import { Expense } from '../expense/expense.entity';
import { UserRole } from '../common/enums';
import { TenantService } from '../tenant/tenant.service';

@Injectable()
export class DashboardService {
  constructor(
    private tenantService: TenantService,
  ) {}

  private async getRepositories(businessId: string) {
    const dataSource = await this.tenantService.getTenantConnection(businessId);
    return {
      studentRepository: dataSource.getRepository(Student),
      feePaymentRepository: dataSource.getRepository(FeePayment),
      expenseRepository: dataSource.getRepository(Expense),
    };
  }

  async getDashboardStats(businessId: string, branchId?: string, userRole?: UserRole) {
    const { studentRepository, feePaymentRepository, expenseRepository } = 
      await this.getRepositories(businessId);
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    // Last month dates for trend calculation
    const firstDayOfLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const lastDayOfLastMonth = new Date(today.getFullYear(), today.getMonth(), 0);

    // Build query conditions
    const studentWhere: any = branchId ? { branchId } : {};

    // Total students - hide for ACCOUNTS role
    let totalStudents = null;
    if (userRole !== UserRole.ACCOUNTS) {
      totalStudents = await studentRepository.count({ where: studentWhere });
    }

    // Today's collection
    const todayPaymentsQuery = feePaymentRepository
      .createQueryBuilder('payment')
      .leftJoin('payment.student', 'student')
      .where('payment.createdAt >= :today', { today })
      .andWhere('payment.createdAt < :tomorrow', { tomorrow });

    if (branchId) {
      todayPaymentsQuery.andWhere('student.branchId = :branchId', { branchId });
    }

    const todayPayments = await todayPaymentsQuery.getMany();
    const todayCollection = todayPayments.reduce((sum, p) => sum + Number(p.amount), 0);

    // Today's expenses
    const todayExpensesQuery = expenseRepository
      .createQueryBuilder('expense')
      .where('DATE(expense.expenseDate) = DATE(:today)', { today });

    if (branchId) {
      todayExpensesQuery.andWhere('expense.branchId = :branchId', { branchId });
    }

    const todayExpenses = await todayExpensesQuery.getMany();
    const todayExpensesAmount = todayExpenses.reduce((sum, e) => sum + Number(e.amount), 0);

    // For ACCOUNTS role, only show today's data
    if (userRole === UserRole.ACCOUNTS) {
      return {
        todayCollection,
        todayExpenses: todayExpensesAmount,
        totalStudents: null,
        monthlyRevenue: null,
        pendingDues: null,
        monthlyExpenses: null,
        netProfit: null,
      };
    }

    // Monthly revenue
    const monthlyPaymentsQuery = feePaymentRepository
      .createQueryBuilder('payment')
      .leftJoin('payment.student', 'student')
      .where('payment.createdAt >= :firstDay', { firstDay: firstDayOfMonth })
      .andWhere('payment.createdAt <= :lastDay', { lastDay: lastDayOfMonth });

    if (branchId) {
      monthlyPaymentsQuery.andWhere('student.branchId = :branchId', { branchId });
    }

    const monthlyPayments = await monthlyPaymentsQuery.getMany();
    const monthlyRevenue = monthlyPayments.reduce((sum, p) => sum + Number(p.amount), 0);

    // Last month revenue for trend calculation
    const lastMonthPaymentsQuery = feePaymentRepository
      .createQueryBuilder('payment')
      .leftJoin('payment.student', 'student')
      .where('payment.createdAt >= :firstDay', { firstDay: firstDayOfLastMonth })
      .andWhere('payment.createdAt <= :lastDay', { lastDay: lastDayOfLastMonth });

    if (branchId) {
      lastMonthPaymentsQuery.andWhere('student.branchId = :branchId', { branchId });
    }

    const lastMonthPayments = await lastMonthPaymentsQuery.getMany();
    const lastMonthRevenue = lastMonthPayments.reduce((sum, p) => sum + Number(p.amount), 0);

    // Pending dues
    const students = await studentRepository.find({ where: studentWhere });
    const pendingDues = students.reduce(
      (sum, s) => sum + (Number(s.totalFee) - Number(s.paidAmount)),
      0,
    );

    // Monthly expenses
    const expenseWhere: any = {
      expenseDate: Between(firstDayOfMonth, lastDayOfMonth),
    };
    if (branchId) {
      expenseWhere.branchId = branchId;
    }

    const expenses = await expenseRepository.find({ where: expenseWhere });
    const monthlyExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);

    return {
      totalStudents,
      todayCollection,
      monthlyRevenue,
      lastMonthRevenue,
      pendingDues,
      monthlyExpenses,
      netProfit: monthlyRevenue - monthlyExpenses,
    };
  }

  async getRecentActivities(businessId: string, branchId?: string, limit: number = 10) {
    const { studentRepository, feePaymentRepository, expenseRepository } = 
      await this.getRepositories(businessId);
    
    // Get recent students
    const studentsQuery = studentRepository
      .createQueryBuilder('student')
      .select(['student.id', 'student.name', 'student.createdAt', 'student.course'])
      .orderBy('student.createdAt', 'DESC')
      .take(limit);

    if (branchId) {
      studentsQuery.andWhere('student.branchId = :branchId', { branchId });
    }

    const recentStudents = await studentsQuery.getMany();

    // Get recent payments
    const paymentsQuery = feePaymentRepository
      .createQueryBuilder('payment')
      .leftJoinAndSelect('payment.student', 'student')
      .select([
        'payment.id',
        'payment.amount',
        'payment.createdAt',
        'payment.receiptNumber',
        'student.name',
      ])
      .orderBy('payment.createdAt', 'DESC')
      .take(limit);

    if (branchId) {
      paymentsQuery.andWhere('student.branchId = :branchId', { branchId });
    }

    const recentPayments = await paymentsQuery.getMany();

    // Get recent expenses
    const expensesQuery = expenseRepository
      .createQueryBuilder('expense')
      .select([
        'expense.id',
        'expense.category',
        'expense.amount',
        'expense.createdAt',
        'expense.approvalStatus',
      ])
      .orderBy('expense.createdAt', 'DESC')
      .take(limit);

    if (branchId) {
      expensesQuery.andWhere('expense.branchId = :branchId', { branchId });
    }

    const recentExpenses = await expensesQuery.getMany();

    // Combine and sort all activities
    const activities = [
      ...recentStudents.map((s) => ({
        id: s.id,
        type: 'student',
        title: `New student enrolled: ${s.name}`,
        subtitle: s.course,
        timestamp: s.createdAt,
      })),
      ...recentPayments.map((p) => ({
        id: p.id,
        type: 'payment',
        title: `Payment received: ₹${Number(p.amount).toLocaleString('en-IN')}`,
        subtitle: p.student?.name || 'Unknown Student',
        timestamp: p.createdAt,
      })),
      ...recentExpenses.map((e) => ({
        id: e.id,
        type: 'expense',
        title: `Expense recorded: ₹${Number(e.amount).toLocaleString('en-IN')}`,
        subtitle: `${e.category} (${e.approvalStatus})`,
        timestamp: e.createdAt,
      })),
    ];

    // Sort by timestamp (most recent first) and limit
    return activities
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit);
  }
}
