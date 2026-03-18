import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { Student } from '../student/student.entity';
import { FeePayment } from '../fee/fee-payment.entity';
import { LeadStatus } from '../common/enums';

@Injectable()
export class StudentFeeMonitorService {
  private readonly logger = new Logger(StudentFeeMonitorService.name);

  constructor(
    @InjectRepository(Student)
    private readonly studentRepository: Repository<Student>,
    @InjectRepository(FeePayment)
    private readonly feePaymentRepository: Repository<FeePayment>,
  ) {}

  // Runs every day at 2am
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async revertUnpaidConvertedLeads() {
    this.logger.log('Running revertUnpaidConvertedLeads job...');
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

    // Find students created from leads, converted within last 2 days, not paid any fee
    const students = await this.studentRepository.find({
      where: {
        leadStatus: LeadStatus.CONVERTED,
        convertedAt: LessThan(twoDaysAgo),
      },
    });

    for (const student of students) {
      const payments = await this.feePaymentRepository.find({
        where: { studentId: student.id },
      });
      if (!payments || payments.length === 0) {
        // Revert to hot lead
        student.leadStatus = LeadStatus.HOT;
        student.revertReason = 'Converted but fee not paid yet';
        await this.studentRepository.save(student);
        this.logger.log(`Reverted student ${student.id} to hot lead (unpaid)`);
      }
    }
  }
}
