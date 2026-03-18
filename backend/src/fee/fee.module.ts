import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { FeeService } from './fee.service';
import { FeeController } from './fee.controller';
import { TenantModule } from '../tenant/tenant.module';
import { forwardRef } from '@nestjs/common';
import { StudentModule } from '../student/student.module';
import { Business } from '../business/business.entity';
import { ApprovalModule } from '../approval/approval.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Business]),
    TenantModule,
    forwardRef(() => StudentModule),
    ApprovalModule,
    EventEmitterModule.forRoot(),
  ],
  providers: [FeeService],
  controllers: [FeeController],
  exports: [FeeService],
})
export class FeeModule {}
