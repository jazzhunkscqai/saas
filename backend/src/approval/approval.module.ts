import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApprovalService } from './approval.service';
import { ApprovalController } from './approval.controller';
import { ApprovalRuleService } from './approvalRule.service'; // Ensure this is included
import { Approval } from './approval.entity';
import { ApprovalRule } from './approval-rule.entity';
import { TenantModule } from '../tenant/tenant.module';
import { NotificationModule } from '../notification/notification.module';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Approval, ApprovalRule]), // Include ApprovalRule
    TenantModule,
    NotificationModule,
    UsersModule,
  ],
  providers: [ApprovalService, ApprovalRuleService],
  controllers: [ApprovalController],
  exports: [ApprovalService, ApprovalRuleService],
})
export class ApprovalModule {}
