import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BusinessService } from './business.service';
import { BusinessController } from './business.controller';
import { Business } from './business.entity';
import { TenantModule } from '../tenant/tenant.module';
import { UsersModule } from '../users/users.module';
import { BillingModule } from '../billing/billing.module';
import { ApprovalModule } from '../approval/approval.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Business]),
    TenantModule,
    UsersModule,
    BillingModule,
    ApprovalModule,
  ],
  providers: [BusinessService],
  controllers: [BusinessController],
  exports: [BusinessService],
})
export class BusinessModule {}
