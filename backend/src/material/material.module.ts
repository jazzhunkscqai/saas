import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { MaterialService } from './material.service';
import { MaterialController } from './material.controller';
import { TenantModule } from '../tenant/tenant.module';
import { StudentModule } from '../student/student.module';
import { FeeModule } from '../fee/fee.module';

@Module({
  imports: [
    TenantModule,
    StudentModule,
    FeeModule,
    EventEmitterModule.forRoot(),
  ],
  providers: [MaterialService],
  controllers: [MaterialController],
  exports: [MaterialService],
})
export class MaterialModule {}
