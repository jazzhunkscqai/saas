import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WhatsappCloudApiService } from './whatsapp-cloud-api.service';
import { MessageType, RecipientType } from './entities/whatsapp-message-log.entity';
import { WhatsAppTemplate } from './entities/whatsapp-template.entity';

import { Business } from '../business/business.entity';
import { WhatsAppMessageService } from './whatsapp-message.service';

// ... (event interfaces remain the same)

@Injectable()
export class WhatsAppEventService {
  private readonly logger = new Logger(WhatsAppEventService.name);

  constructor(
    private readonly whatsappCloudApiService: WhatsappCloudApiService,
    private readonly messageService: WhatsAppMessageService,
    @InjectRepository(WhatsAppTemplate)
    private readonly templateRepository: Repository<WhatsAppTemplate>,
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
  ) {}

  private async getTemplate(businessId: string, messageType: MessageType): Promise<WhatsAppTemplate | null> {
    return this.templateRepository.findOne({
      where: [
        { businessId, messageType, isActive: true },
        { businessId: null as any, messageType, isActive: true, isSystemTemplate: true },
      ],
      order: { businessId: 'DESC' },
    });
  }

  @OnEvent('fee.received')
  async handleFeeReceived(event: any): Promise<void> {
    this.logger.log(`Processing fee.received event for student: ${event.studentId}`);
    
    const business = await this.businessRepository.findOne({ where: { id: event.businessId }});
    if (!business || !business.whatsappCloudToken || !business.whatsappPhoneNumberId) {
      this.logger.warn(`WhatsApp not configured for business ${event.businessId}. Skipping message.`);
      return;
    }

    const messageType = event.isPartial ? MessageType.PARTIAL_PAYMENT : MessageType.FEE_RECEIVED;
    const template = await this.getTemplate(event.businessId, messageType);
    
    if (!template || !template.externalTemplateName) {
      this.logger.warn(`No active external template name found for message type: ${messageType} for business ${event.businessId}`);
      return;
    }

    const parameters = event.isPartial
      ? [
          { type: 'text', text: event.studentName },
          { type: 'text', text: event.amount.toLocaleString('en-IN') },
          { type: 'text', text: event.receiptNo },
          { type: 'text', text: event.balanceAmount?.toLocaleString('en-IN') || '0' },
          { type: 'text', text: event.nextDueDate || 'N/A' },
        ]
      : [
          { type: 'text', text: event.studentName },
          { type: 'text', text: event.amount.toLocaleString('en-IN') },
          { type: 'text', text: event.receiptNo },
        ];
    
    const components = [{ type: 'body', parameters: parameters }];

    try {
      await this.whatsappCloudApiService.sendTemplateMessage(
        event.studentPhone,
        template.externalTemplateName,
        'en_US',
        components,
        business.whatsappCloudToken,
        business.whatsappPhoneNumberId
      );
        await this.messageService.queueMessage({
          businessId: event.businessId,
          branchId: event.branchId,
          recipientPhone: event.studentPhone,
          recipientName: event.studentName,
          recipientId: event.studentId,
          recipientType: RecipientType.STUDENT,
          messageType: messageType,
          templateId: template.id,
          messageBody: `Sent template '${template.externalTemplateName}'`,
        });
    } catch (error) {
      this.logger.error(`Error sending fee.received message for student ${event.studentId}`, error);
    }
  }

  @OnEvent('fee.installment_reminder')
  async handleInstallmentReminder(event: any): Promise<void> {
    this.logger.log(`[TODO] Refactor and implement 'fee.installment_reminder' for business: ${event.businessId}`);
  }

  @OnEvent('student.admission_confirmed')
  async handleAdmissionConfirmed(event: any): Promise<void> {
    this.logger.log(`[TODO] Refactor and implement 'student.admission_confirmed' for business: ${event.businessId}`);
  }

  @OnEvent('material.issued')
  async handleMaterialIssued(event: any): Promise<void> {
    this.logger.log(`[TODO] Refactor and implement 'material.issued' for business: ${event.businessId}`);
  }

  @OnEvent('lead.follow_up_reminder')
  async handleFollowUpReminder(event: any): Promise<void> {
    this.logger.log(`[TODO] Refactor and implement 'lead.follow_up_reminder' for business: ${event.businessId}`);
  }
}
