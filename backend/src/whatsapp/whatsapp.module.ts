import { Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { HttpModule } from '@nestjs/axios';
import { WhatsAppSession } from './entities/whatsapp-session.entity';
import { WhatsAppMessageLog } from './entities/whatsapp-message-log.entity';
import { WhatsAppTemplate } from './entities/whatsapp-template.entity';
import { WhatsAppMessageService } from './whatsapp-message.service';
import { WhatsAppEventService } from './whatsapp-event.service';
import { WhatsAppController } from './whatsapp.controller';
import { Business } from '../business/business.entity';
import { WhatsappCloudApiService } from './whatsapp-cloud-api.service';
import { WhatsAppSessionService } from './whatsapp-session.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      WhatsAppSession, // This can be removed later but kept for now to avoid breaking changes
      WhatsAppMessageLog,
      WhatsAppTemplate,
      Business,
    ]),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    HttpModule.register({
      timeout: 30000,
      maxRedirects: 5,
    }),
  ],
  controllers: [WhatsAppController],
  providers: [
    WhatsAppMessageService,
    WhatsAppEventService,
    WhatsappCloudApiService,
    WhatsAppSessionService, // Add the new service
  ],
  exports: [
    WhatsAppMessageService,
    WhatsAppEventService,
    WhatsappCloudApiService,
    WhatsAppSessionService, // Export the new service
  ],
})
export class WhatsAppModule implements OnModuleInit {
  constructor(private messageService: WhatsAppMessageService) {}

  async onModuleInit() {
    // Initialize default templates
    await this.messageService.initializeDefaultTemplates();
  }
}
