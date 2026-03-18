import { Module } from '@nestjs/common';
import { LeadController } from './lead.controller';
import { LeadService } from './lead.service';
import { TenantModule } from '../tenant/tenant.module';
import { ApprovalModule } from '../approval/approval.module';
import { StudentModule } from '../student/student.module';

@Module({
  imports: [TenantModule, ApprovalModule, StudentModule],
  controllers: [LeadController],
  providers: [LeadService],
  exports: [LeadService],
})
export class LeadModule {}
