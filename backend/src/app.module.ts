import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { BusinessModule } from './business/business.module';
import { BranchModule } from './branch/branch.module';
import { StudentModule } from './student/student.module';
import { FeeModule } from './fee/fee.module';
import { ApprovalModule } from './approval/approval.module';
import { ExpenseModule } from './expense/expense.module';
import { MaterialModule } from './material/material.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { NotificationModule } from './notification/notification.module';
import { ChatModule } from './chat/chat.module';
import { TenantModule } from './tenant/tenant.module';
import { LeadModule } from './lead/lead.module';
import { WhatsAppModule } from './whatsapp/whatsapp.module';
import { typeOrmConfig } from './config/typeorm.config';
import { GstModule } from './gst/gst.module';
import { BillingModule } from './billing/billing.module';
import { TasksModule } from './tasks/tasks.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRoot(typeOrmConfig),
    TenantModule,
    AuthModule,
    UsersModule,
    BusinessModule,
    BranchModule,
    StudentModule,
    FeeModule,
    ApprovalModule,
    ExpenseModule,
    MaterialModule,
    DashboardModule,
    NotificationModule,
    ChatModule,
    LeadModule,
    WhatsAppModule,
    GstModule,
    BillingModule,
    TasksModule,
  ],
})
export class AppModule {}
