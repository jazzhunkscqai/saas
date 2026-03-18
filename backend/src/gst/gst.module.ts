import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GstController } from './gst.controller';
import { GstService } from './gst.service';
import { TenantModule } from '../tenant/tenant.module';
import { Business } from '../business/business.entity';
import { UsersModule } from '../users/users.module';
import { NotificationModule } from '../notification/notification.module';

@Module({
  imports: [TypeOrmModule.forFeature([Business]), TenantModule, UsersModule, NotificationModule],
  controllers: [GstController],
  providers: [GstService],
})
export class GstModule {}
