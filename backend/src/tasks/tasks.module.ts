import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { FeeTasksService } from './fee-tasks.service';
import { BusinessModule } from '../business/business.module';
import { TenantModule } from '../tenant/tenant.module';
import { NotificationModule } from '../notification/notification.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    BusinessModule,
    TenantModule,
    NotificationModule,
  ],
  providers: [FeeTasksService],
})
export class TasksModule {}
