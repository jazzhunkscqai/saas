
import { Module, forwardRef } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StudentService } from './student.service';
import { StudentController } from './student.controller';
import { TenantModule } from '../tenant/tenant.module';
import { ApprovalModule } from '../approval/approval.module';
import { FeeModule } from '../fee/fee.module';
import { Student } from './student.entity';
import { FeePayment } from '../fee/fee-payment.entity';
import { StudentFeeMonitorService } from './student-fee-monitor.service';

@Module({
  imports: [
    TenantModule,
    forwardRef(() => ApprovalModule),
    forwardRef(() => FeeModule),
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([Student, FeePayment]),
  ],
  controllers: [StudentController],
  providers: [StudentService, StudentFeeMonitorService],
  exports: [StudentService],
})
export class StudentModule {}
