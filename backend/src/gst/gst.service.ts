import { Injectable, BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { TenantService } from '../tenant/tenant.service';
import { GstStatement, GstFilingStatus } from './gst-statement.entity';
import { FeePayment } from '../fee/fee-payment.entity';
import { Branch } from '../branch/branch.entity';
import { Business } from '../business/business.entity';
import { BusinessStatus } from '../common/enums';
import { NotificationService } from '../notification/notification.service';

export interface BranchBreakdown {
  branchId: string | null;
  branchName: string;
  branchGSTIN?: string | null;
  totalTaxableAmount: number;
  totalCGST: number;
  totalSGST: number;
  totalIGST: number;
  totalGST: number;
  receipts: number;
}

export interface StatementWithBreakdown {
  statement: GstStatement;
  branches: BranchBreakdown[];
  consolidated: Omit<BranchBreakdown, 'branchId' | 'branchName' | 'branchGSTIN' | 'receipts'> & {
    totalGST: number;
    receipts: number;
  };
}

@Injectable()
export class GstService {
  private readonly logger = new Logger(GstService.name);

  constructor(
    private readonly tenantService: TenantService,
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
    private readonly notificationService: NotificationService,
  ) {}

  /**
   * CRON JOB: Runs at 2 AM on the 1st day of every month.
   * Generates the GST statement for the previous month for all active businesses.
   */
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async handleMonthlyGstStatementGeneration() {
    this.logger.log('Starting monthly GST statement generation job...');

    const businesses = await this.businessRepository.find({
      where: { status: BusinessStatus.APPROVED, isActive: true },
    });

    if (!businesses.length) {
      this.logger.log('No active businesses found. Skipping GST statement generation.');
      return;
    }

    // Get the previous month's year and month
    const now = new Date();
    const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const year = prevMonthDate.getFullYear();
    const month = prevMonthDate.getMonth() + 1; // getMonth() is 0-indexed

    this.logger.log(`Generating statements for ${month}/${year} for ${businesses.length} businesses.`);

    for (const business of businesses) {
      try {
        this.logger.log(`Generating statement for business: ${business.name} (ID: ${business.id})`);
        await this.generateStatement(business.id, month, year);
        this.logger.log(`Successfully generated statement for business: ${business.id}`);
      } catch (error) {
        this.logger.error(`Failed to generate statement for business: ${business.id}`, error.stack);
      }
    }
    this.logger.log('Monthly GST statement generation job finished.');
  }

  private getMonthRange(year: number, month: number): { start: Date; end: Date } {
    const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59));
    return { start, end };
  }

  private getMonthEnd(year: number, month: number): Date {
    return new Date(Date.UTC(year, month, 0, 23, 59, 59));
  }

  private async getRepositories(businessId: string) {
    const dataSource = await this.tenantService.getTenantConnection(businessId);
    return {
      statementRepo: dataSource.getRepository(GstStatement),
      paymentRepo: dataSource.getRepository(FeePayment),
      branchRepo: dataSource.getRepository(Branch),
    };
  }

  private normalizeNumber(value: any): number {
    return Number(value || 0);
  }

  private async computeBranchBreakdown(
    businessId: string,
    month: number,
    year: number,
  ): Promise<{ branches: BranchBreakdown[]; consolidated: StatementWithBreakdown['consolidated'] }> {
    const { paymentRepo, branchRepo } = await this.getRepositories(businessId);
    const { start, end } = this.getMonthRange(year, month);

    // Aggregate payments by branch
    const raw = await paymentRepo
      .createQueryBuilder('p')
      .select('p.branchId', 'branchId')
      .addSelect('COALESCE(SUM(p.taxableAmount), 0)', 'totalTaxable')
      .addSelect('COALESCE(SUM(p.cgstAmount), 0)', 'totalCGST')
      .addSelect('COALESCE(SUM(p.sgstAmount), 0)', 'totalSGST')
      .addSelect('COALESCE(SUM(p.igstAmount), 0)', 'totalIGST')
      .addSelect('COALESCE(SUM(p.amount), 0)', 'totalAmount')
      .addSelect('COUNT(*)', 'receipts')
      .where('p.businessId = :businessId', { businessId })
      .andWhere('p.createdAt BETWEEN :start AND :end', { start, end })
      .groupBy('p.branchId')
      .getRawMany();

    const branchIds = raw.map((r) => r.branchId).filter(Boolean) as string[];
    const branches = branchIds.length ? await branchRepo.findBy({ id: In(branchIds) }) : [];
    const branchMap = new Map<string, Branch>();
    branches.forEach((b) => branchMap.set(b.id, b));

    const breakdown: BranchBreakdown[] = raw.map((row) => {
      const branch = row.branchId ? branchMap.get(row.branchId) : undefined;
      const taxable = this.normalizeNumber(row.totalTaxable);
      const cgst = this.normalizeNumber(row.totalCGST);
      const sgst = this.normalizeNumber(row.totalSGST);
      const igst = this.normalizeNumber(row.totalIGST);
      const amount = this.normalizeNumber(row.totalAmount);
      return {
        branchId: row.branchId || null,
        branchName: branch?.name || 'Unknown Branch',
        branchGSTIN: branch?.stateCode || null,
        totalTaxableAmount: taxable,
        totalCGST: cgst,
        totalSGST: sgst,
        totalIGST: igst,
        totalGST: amount,
        receipts: Number(row.receipts || 0),
      };
    });

    const consolidated = breakdown.reduce(
      (acc, b) => {
        acc.totalTaxableAmount += b.totalTaxableAmount;
        acc.totalCGST += b.totalCGST;
        acc.totalSGST += b.totalSGST;
        acc.totalIGST += b.totalIGST;
        acc.totalGST += b.totalGST;
        acc.receipts += b.receipts;
        return acc;
      },
      {
        totalTaxableAmount: 0,
        totalCGST: 0,
        totalSGST: 0,
        totalIGST: 0,
        totalGST: 0,
        receipts: 0,
      },
    );

    return { branches: breakdown, consolidated };
  }

  async generateStatement(businessId: string, month: number, year: number): Promise<StatementWithBreakdown> {
    const { statementRepo } = await this.getRepositories(businessId);

    const existing = await statementRepo.findOne({ where: { businessId, month, year } });
    if (existing) {
      return this.getStatement(businessId, month, year);
    }

    const { branches, consolidated } = await this.computeBranchBreakdown(businessId, month, year);

    const statement = statementRepo.create({
      businessId,
      month,
      year,
      totalTaxableAmount: consolidated.totalTaxableAmount,
      totalCGST: consolidated.totalCGST,
      totalSGST: consolidated.totalSGST,
      totalIGST: consolidated.totalIGST,
      totalGST: consolidated.totalGST,
      status: GstFilingStatus.PENDING,
    });

    await statementRepo.save(statement);
    return { statement, branches, consolidated };
  }

  async getStatement(businessId: string, month: number, year: number): Promise<StatementWithBreakdown> {
    const { statementRepo } = await this.getRepositories(businessId);
    const statement = await statementRepo.findOne({ where: { businessId, month, year } });
    if (!statement) {
      throw new NotFoundException('GST statement not found for month');
    }
    const { branches, consolidated } = await this.computeBranchBreakdown(businessId, month, year);
    return { statement, branches, consolidated };
  }

  async listStatements(businessId: string): Promise<GstStatement[]> {
    const { statementRepo } = await this.getRepositories(businessId);
    return statementRepo.find({ where: { businessId }, order: { year: 'DESC', month: 'DESC' } });
  }

  async markFiled(
    businessId: string,
    month: number,
    year: number,
    payload: { filedDate?: string; acknowledgementNo?: string; attachmentUrl?: string; filedByUserId: string },
  ): Promise<GstStatement> {
    const { statementRepo } = await this.getRepositories(businessId);
    const statement = await statementRepo.findOne({ where: { businessId, month, year } });
    if (!statement) {
      throw new NotFoundException('GST statement not found for month');
    }

    statement.status = GstFilingStatus.FILED;
    statement.filedDate = payload.filedDate ? new Date(payload.filedDate) : new Date();
    statement.filedByUserId = payload.filedByUserId;
    statement.acknowledgementNo = payload.acknowledgementNo || statement.acknowledgementNo;
    statement.attachmentUrl = payload.attachmentUrl || statement.attachmentUrl;

    const saved = await statementRepo.save(statement);

    // Stop GST pending reminders for this month
    await this.notificationService.dismissGstPendingNotification(businessId, month, year);

    return saved;
  }

  async ensureGenerated(businessId: string, month: number, year: number) {
    const { statementRepo } = await this.getRepositories(businessId);
    const existing = await statementRepo.findOne({ where: { businessId, month, year } });
    if (!existing) {
      return this.generateStatement(businessId, month, year);
    }
    const result = await this.getStatement(businessId, month, year);

    // Trigger pending reminder if the month has ended and status is still pending
    const monthEnd = this.getMonthEnd(year, month);
    if (result.statement.status === GstFilingStatus.PENDING && monthEnd < new Date()) {
      await this.notificationService.createGstPendingNotification(businessId, month, year);
    }

    return result;
  }

  async exportCsv(businessId: string, month: number, year: number): Promise<{ filename: string; csv: string }> {
    const business = await this.businessRepository.findOne({ where: { id: businessId } });
    const safeName = business?.name?.replace(/\s+/g, '_') || 'Business';
    const { branches, consolidated } = await this.ensureGenerated(businessId, month, year);

    const header = [
      'Branch Name',
      'Branch GSTIN',
      'Taxable Amount',
      'CGST',
      'SGST',
      'IGST',
      'Total GST',
      'Receipts',
    ];

    const rows = branches.map((b) => [
      b.branchName,
      b.branchGSTIN || '',
      b.totalTaxableAmount.toFixed(2),
      b.totalCGST.toFixed(2),
      b.totalSGST.toFixed(2),
      b.totalIGST.toFixed(2),
      b.totalGST.toFixed(2),
      b.receipts,
    ]);

    rows.push([
      'Consolidated',
      '',
      consolidated.totalTaxableAmount.toFixed(2),
      consolidated.totalCGST.toFixed(2),
      consolidated.totalSGST.toFixed(2),
      consolidated.totalIGST.toFixed(2),
      consolidated.totalGST.toFixed(2),
      consolidated.receipts,
    ]);

    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const filename = `GST_Statement_${safeName}_${month}-${year}.csv`;
    return { filename, csv };
  }

  async exportPdfPlaceholder(
    businessId: string,
    month: number,
    year: number,
  ): Promise<{ filename: string; html: string }> {
    const business = await this.businessRepository.findOne({ where: { id: businessId } });
    const safeName = business?.name?.replace(/\s+/g, '_') || 'Business';
    const { branches, consolidated, statement } = await this.ensureGenerated(businessId, month, year);

    const rows = branches
      .map(
        (b) =>
          `<tr><td>${b.branchName}</td><td>${b.branchGSTIN || ''}</td><td>${b.totalTaxableAmount.toFixed(
            2,
          )}</td><td>${b.totalCGST.toFixed(2)}</td><td>${b.totalSGST.toFixed(2)}</td><td>${b.totalIGST.toFixed(
            2,
          )}</td><td>${b.totalGST.toFixed(2)}</td><td>${b.receipts}</td></tr>`,
      )
      .join('');

    const html = `<!doctype html><html><head><meta charset="utf-8"><title>GST Statement</title>
      <style>table{width:100%;border-collapse:collapse;font-family:Arial;font-size:12px;}th,td{border:1px solid #ccc;padding:6px;text-align:left;}th{background:#f3f4f6;}h1{font-size:18px;}</style>
      </head><body>
      <h1>GST Statement - ${safeName} (${month}/${year})</h1>
      <p>Status: ${statement.status}</p>
      <table>
        <thead><tr><th>Branch</th><th>GSTIN</th><th>Taxable</th><th>CGST</th><th>SGST</th><th>IGST</th><th>Total GST</th><th>Receipts</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><th>Consolidated</th><th></th><th>${consolidated.totalTaxableAmount.toFixed(
          2,
        )}</th><th>${consolidated.totalCGST.toFixed(2)}</th><th>${consolidated.totalSGST.toFixed(
      2,
    )}</th><th>${consolidated.totalIGST.toFixed(2)}</th><th>${consolidated.totalGST.toFixed(
      2,
    )}</th><th>${consolidated.receipts}</th></tr></tfoot>
      </table>
      </body></html>`;

    const filename = `GST_Statement_${safeName}_${month}-${year}.pdf`;
    return { filename, html };
  }
}
