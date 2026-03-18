import { Module } from '@nestjs/common';
import { ExpenseService } from './expense.service';
import { ExpenseController } from './expense.controller';
import { TenantModule } from '../tenant/tenant.module';
import { ApprovalModule } from '../approval/approval.module';

@Module({
  imports: [TenantModule, ApprovalModule],
  providers: [ExpenseService],
  controllers: [ExpenseController],
  exports: [ExpenseService],
})
export class ExpenseModule {}
