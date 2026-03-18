import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { HttpService } from '@nestjs/axios';
import { Cron, CronExpression } from '@nestjs/schedule';
import { firstValueFrom } from 'rxjs';
import { WhatsAppSessionService } from './whatsapp-session.service';
import {
  WhatsAppMessageLog,
  MessageType,
  MessageStatus,
  RecipientType,
} from './entities/whatsapp-message-log.entity';
import { WhatsAppTemplate, DEFAULT_TEMPLATES, TemplateApprovalStatus } from './entities/whatsapp-template.entity';

export interface SendMessageParams {
  businessId: string;
  branchId?: string;
  sentByUserId?: string;
  recipientPhone: string;
  recipientName?: string;
  recipientType?: RecipientType;
  recipientId?: string;
  messageType: MessageType;
  templateId?: string;
  messageBody?: string;
  templateVariables?: Record<string, any>;
  triggerEntityType?: string;
  triggerEntityId?: string;
}

/**
 * Cloud API message payload for text messages
 */
interface CloudApiTextMessage {
  messaging_product: 'whatsapp';
  recipient_type: 'individual';
  to: string;
  type: 'text';
  text: {
    preview_url: boolean;
    body: string;
  };
}

/**
 * Cloud API message payload for template messages
 */
interface CloudApiTemplateMessage {
  messaging_product: 'whatsapp';
  recipient_type: 'individual';
  to: string;
  type: 'template';
  template: {
    name: string;
    language: {
      code: string;
    };
    components?: Array<{
      type: 'body';
      parameters: Array<{
        type: 'text';
        text: string;
      }>;
    }>;
  };
}

/**
 * WhatsApp Message Service - Cloud API Only
 * 
 * This service handles message sending via Meta's WhatsApp Cloud API.
 * No whatsapp-web.js, no puppeteer, no browser automation.
 */
@Injectable()
export class WhatsAppMessageService {
  private readonly logger = new Logger(WhatsAppMessageService.name);
  private readonly graphApiBaseUrl = 'https://graph.facebook.com/v18.0';

  constructor(
    @InjectRepository(WhatsAppMessageLog)
    private messageLogRepository: Repository<WhatsAppMessageLog>,
    @InjectRepository(WhatsAppTemplate)
    private templateRepository: Repository<WhatsAppTemplate>,
    private sessionService: WhatsAppSessionService,
    private httpService: HttpService,
  ) {}

  /**
   * Initialize default templates if not exists
   */
  async initializeDefaultTemplates(): Promise<void> {
    for (const templateData of DEFAULT_TEMPLATES) {
      const exists = await this.templateRepository.findOne({
        where: {
          name: templateData.name,
          isSystemTemplate: true,
          businessId: null as any,
        },
      });

      if (!exists) {
        const template = this.templateRepository.create({
          ...templateData,
          businessId: null,
        });
        await this.templateRepository.save(template);
        this.logger.log(`Created default template: ${templateData.name}`);
      }
    }
  }

  /**
   * Get templates for a business
   */
  async getTemplates(
    businessId: string,
    messageType?: MessageType,
    userRole?: string,
  ): Promise<WhatsAppTemplate[]> {
    const query = this.templateRepository
      .createQueryBuilder('template')
      .where('(template.businessId = :businessId OR template.businessId IS NULL)', { businessId })
      .andWhere('template.isActive = :isActive', { isActive: true });

    if (messageType) {
      query.andWhere('template.messageType = :messageType', { messageType });
    }

    const templates = await query.getMany();

    // Filter by role if specified
    if (userRole) {
      return templates.filter(
        (t) => !t.allowedRoles || t.allowedRoles.length === 0 || t.allowedRoles.includes(userRole),
      );
    }

    return templates;
  }

  /**
   * Create a custom template for a business
   */
  async createTemplate(
    businessId: string,
    data: Partial<WhatsAppTemplate>,
  ): Promise<WhatsAppTemplate> {
    const template = this.templateRepository.create({
      ...data,
      businessId,
      isSystemTemplate: false,
      approvalStatus: TemplateApprovalStatus.NOT_SUBMITTED,
    });
    return this.templateRepository.save(template);
  }

  /**
   * Parse template with variables (for preview only, Cloud API uses numbered params)
   */
  parseTemplate(templateBody: string, variables: Record<string, any>): string {
    let parsed = templateBody;
    for (const [key, value] of Object.entries(variables)) {
      const regex = new RegExp(`{{${key}}}`, 'g');
      parsed = parsed.replace(regex, String(value ?? ''));
    }
    return parsed;
  }

  /**
   * Queue a message for sending
   */
  async queueMessage(params: SendMessageParams): Promise<WhatsAppMessageLog> {
    const {
      businessId,
      branchId,
      sentByUserId,
      recipientPhone,
      recipientName,
      recipientType,
      recipientId,
      messageType,
      templateId,
      messageBody,
      templateVariables,
      triggerEntityType,
      triggerEntityId,
    } = params;

    // Format phone number (remove spaces, add country code if needed)
    const formattedPhone = this.formatPhoneNumber(recipientPhone);

    // Get template if templateId provided
    let finalMessageBody = messageBody;
    if (templateId && templateVariables) {
      const template = await this.templateRepository.findOne({
        where: { id: templateId },
      });
      if (template) {
        finalMessageBody = this.parseTemplate(template.templateBody, templateVariables);
      }
    }

    // Get session info for sender phone
    const status = await this.sessionService.getConnectionStatus(businessId);

    const message = this.messageLogRepository.create({
      businessId,
      branchId,
      sentByUserId,
      senderPhone: status.phoneNumber,
      recipientPhone: formattedPhone,
      recipientName,
      recipientType,
      recipientId,
      messageType,
      templateId,
      messageBody: finalMessageBody,
      templateVariables,
      status: MessageStatus.QUEUED,
      triggerEntityType,
      triggerEntityId,
    });

    return this.messageLogRepository.save(message);
  }

  /**
   * Process queued messages - Cloud API Version
   */
  @Cron(CronExpression.EVERY_10_SECONDS)
  async processMessageQueue(): Promise<void> {
    // Get all queued messages ready to send
    const messages = await this.messageLogRepository.find({
      where: [
        { status: MessageStatus.QUEUED },
        {
          status: MessageStatus.PENDING,
          nextRetryAt: LessThan(new Date()),
        },
      ],
      order: { createdAt: 'ASC' },
      take: 10, // Process 10 at a time
    });

    for (const message of messages) {
      await this.processMessage(message);
    }
  }

  /**
   * Process a single message via Cloud API
   */
  async processMessage(message: WhatsAppMessageLog): Promise<void> {
    const { businessId, recipientPhone, messageBody, templateId, templateVariables } = message;

    // Get session for messaging (Cloud API credentials)
    const session = await this.sessionService.getSessionForMessaging(businessId);
    if (!session) {
      this.logger.warn(`WhatsApp Cloud API not configured for business ${businessId}`);
      await this.updateMessageStatus(message.id, MessageStatus.PENDING, {
        errorMessage: 'WhatsApp Cloud API not configured. Please add your credentials in settings.',
        nextRetryAt: new Date(Date.now() + 5 * 60 * 1000), // Retry in 5 minutes
      });
      return;
    }

    // Check rate limits
    const { canSend } = await this.sessionService.incrementMessageCount(businessId);
    if (!canSend) {
      this.logger.warn(`Daily message limit reached for business ${businessId}`);
      await this.updateMessageStatus(message.id, MessageStatus.PENDING, {
        errorMessage: 'Daily message limit reached',
        nextRetryAt: new Date(new Date().setHours(24, 0, 0, 0)), // Retry next day
      });
      return;
    }

    try {
      // Update status to pending
      await this.updateMessageStatus(message.id, MessageStatus.PENDING);

      // Format phone number
      const cleanPhone = recipientPhone.replace(/\D/g, '');
      if (cleanPhone.length < 10) {
        throw new Error(`Invalid phone number: ${recipientPhone}`);
      }

      // Determine if we should use template or text message
      let messagePayload: CloudApiTextMessage | CloudApiTemplateMessage;
      
      if (templateId) {
        // Use template message
        const template = await this.templateRepository.findOne({
          where: { id: templateId },
        });

        if (template && template.externalTemplateName) {
          // Build template parameters from variables
          const parameters = template.variables?.map((varName) => ({
            type: 'text' as const,
            text: String(templateVariables?.[varName] ?? ''),
          })) || [];

          messagePayload = {
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: cleanPhone,
            type: 'template',
            template: {
              name: template.externalTemplateName,
              language: {
                code: template.language || 'en',
              },
              components: parameters.length > 0 ? [
                {
                  type: 'body',
                  parameters,
                },
              ] : undefined,
            },
          };
        } else {
          // Fallback to text message if no external template name
          messagePayload = {
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: cleanPhone,
            type: 'text',
            text: {
              preview_url: false,
              body: messageBody || '',
            },
          };
        }
      } else {
        // Plain text message
        messagePayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: cleanPhone,
          type: 'text',
          text: {
            preview_url: false,
            body: messageBody || '',
          },
        };
      }

      // Send via Cloud API
      const url = `${this.graphApiBaseUrl}/${session.phoneNumberId}/messages`;
      const response = await firstValueFrom(
        this.httpService.post(url, messagePayload, {
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
            'Content-Type': 'application/json',
          },
        }),
      );

      // Extract message ID from response
      const whatsappMessageId = response.data?.messages?.[0]?.id;

      // Update status to sent
      await this.updateMessageStatus(message.id, MessageStatus.SENT, {
        whatsappMessageId,
        sentAt: new Date(),
      });

      // Reset failure count
      await this.sessionService.resetFailureCount(businessId);

      this.logger.log(`Message sent successfully via Cloud API: ${message.id} -> ${whatsappMessageId}`);
    } catch (error: any) {
      this.logger.error(`Failed to send message ${message.id}:`, error.response?.data || error.message);

      // Extract error details from Cloud API response
      const cloudApiError = error.response?.data?.error;
      const errorMsg = cloudApiError?.message || error.message || 'Unknown error';
      const errorCode = cloudApiError?.code;

      // Classify Cloud API errors
      const isPermanentError = 
        errorCode === 131026 || // Receiver not on WhatsApp
        errorCode === 131051 || // Invalid phone number
        errorCode === 131052 || // Missing/invalid phone number
        errorMsg.includes('not registered on WhatsApp') ||
        errorMsg.includes('Invalid phone number');

      const isAuthError =
        errorCode === 190 || // Invalid/expired access token
        errorCode === 104 || // Invalid access token
        errorMsg.includes('access token') ||
        errorMsg.includes('OAuthException');

      const isTemplateError =
        errorCode === 132000 || // Template not found
        errorCode === 132001 || // Template paused
        errorCode === 132015 || // Template rejected
        errorMsg.includes('template');

      const isRateLimitError =
        errorCode === 130429 || // Rate limit hit
        errorCode === 80007 || // Rate limit (generic)
        errorMsg.includes('rate limit');

      if (isPermanentError) {
        // Permanent failure - don't retry
        this.logger.warn(`Permanent error for message ${message.id}: ${errorMsg}`);
        await this.updateMessageStatus(message.id, MessageStatus.FAILED, {
          errorMessage: errorMsg,
          errorCode: String(errorCode),
          failedAt: new Date(),
        });
        return;
      }

      if (isAuthError) {
        // Auth error - mark session as failed
        this.logger.warn(`Auth error for business ${businessId}`);
        const { WhatsAppConnectionStatus } = await import('./entities/whatsapp-session.entity');
        await this.sessionService.updateSessionStatus(businessId, 
          WhatsAppConnectionStatus.FAILED,
          { disconnectReason: 'Access token invalid or expired' }
        );
        await this.updateMessageStatus(message.id, MessageStatus.PENDING, {
          errorMessage: 'Access token expired. Please reconfigure WhatsApp Cloud API.',
          nextRetryAt: new Date(Date.now() + 30 * 60 * 1000), // Retry in 30 minutes
        });
        return;
      }

      if (isTemplateError) {
        // Template error - retry with shorter delay
        this.logger.warn(`Template error for message ${message.id}: ${errorMsg}`);
        await this.updateMessageStatus(message.id, MessageStatus.FAILED, {
          errorMessage: `Template error: ${errorMsg}. Please check template configuration.`,
          errorCode: String(errorCode),
          failedAt: new Date(),
        });
        return;
      }

      if (isRateLimitError) {
        // Rate limit - retry with longer delay
        this.logger.warn(`Rate limit hit for business ${businessId}`);
        await this.updateMessageStatus(message.id, MessageStatus.PENDING, {
          errorMessage: 'Rate limit reached. Will retry later.',
          nextRetryAt: new Date(Date.now() + 15 * 60 * 1000), // Retry in 15 minutes
        });
        return;
      }

      // Default: exponential backoff retry
      const retryCount = message.retryCount + 1;
      const shouldRetry = retryCount < message.maxRetries;

      // Handle failure
      const isPaused = await this.sessionService.handleFailure(businessId);

      await this.updateMessageStatus(
        message.id,
        shouldRetry ? MessageStatus.PENDING : MessageStatus.FAILED,
        {
          errorMessage: errorMsg,
          errorCode: String(errorCode || ''),
          retryCount,
          nextRetryAt: shouldRetry ? new Date(Date.now() + Math.pow(2, retryCount) * 60000) : undefined,
          failedAt: shouldRetry ? undefined : new Date(),
        },
      );

      if (isPaused) {
        this.logger.warn(`Sending paused for business ${businessId} due to consecutive failures`);
      }
    }
  }

  /**
   * Send message immediately (skip queue)
   */
  async sendMessageNow(params: SendMessageParams): Promise<WhatsAppMessageLog | null> {
    const message = await this.queueMessage(params);
    await this.processMessage(message);
    return this.messageLogRepository.findOne({ where: { id: message.id } });
  }

  /**
   * Update message status
   */
  async updateMessageStatus(
    messageId: string,
    status: MessageStatus,
    additionalData?: Partial<WhatsAppMessageLog>,
  ): Promise<void> {
    await this.messageLogRepository.update(messageId, {
      status,
      ...additionalData,
    });
  }

  /**
   * Get message logs for a business
   */
  async getMessageLogs(
    businessId: string,
    options?: {
      branchId?: string;
      status?: MessageStatus;
      messageType?: MessageType;
      recipientPhone?: string;
      startDate?: Date;
      endDate?: Date;
      page?: number;
      limit?: number;
    },
  ): Promise<{ data: WhatsAppMessageLog[]; total: number; page: number; limit: number }> {
    const { branchId, status, messageType, recipientPhone, startDate, endDate, page = 1, limit = 20 } = options || {};

    const query = this.messageLogRepository
      .createQueryBuilder('message')
      .where('message.businessId = :businessId', { businessId });

    if (branchId) {
      query.andWhere('message.branchId = :branchId', { branchId });
    }

    if (status) {
      query.andWhere('message.status = :status', { status });
    }

    if (messageType) {
      query.andWhere('message.messageType = :messageType', { messageType });
    }

    if (recipientPhone) {
      query.andWhere('message.recipientPhone LIKE :recipientPhone', {
        recipientPhone: `%${recipientPhone}%`,
      });
    }

    if (startDate) {
      query.andWhere('message.createdAt >= :startDate', { startDate });
    }

    if (endDate) {
      query.andWhere('message.createdAt <= :endDate', { endDate });
    }

    query.orderBy('message.createdAt', 'DESC');
    query.skip((page - 1) * limit).take(limit);

    const [data, total] = await query.getManyAndCount();

    return { data, total, page, limit };
  }

  /**
   * Get message stats for a business
   */
  async getMessageStats(businessId: string, branchId?: string): Promise<{
    totalSent: number;
    totalFailed: number;
    totalPending: number;
    todaySent: number;
    byType: Record<string, number>;
  }> {
    const query = this.messageLogRepository
      .createQueryBuilder('message')
      .where('message.businessId = :businessId', { businessId });

    if (branchId) {
      query.andWhere('message.branchId = :branchId', { branchId });
    }

    const messages = await query.getMany();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const stats = {
      totalSent: 0,
      totalFailed: 0,
      totalPending: 0,
      todaySent: 0,
      byType: {} as Record<string, number>,
    };

    for (const msg of messages) {
      if (msg.status === MessageStatus.SENT || msg.status === MessageStatus.DELIVERED) {
        stats.totalSent++;
        if (msg.sentAt && msg.sentAt >= today) {
          stats.todaySent++;
        }
      } else if (msg.status === MessageStatus.FAILED) {
        stats.totalFailed++;
      } else {
        stats.totalPending++;
      }

      stats.byType[msg.messageType] = (stats.byType[msg.messageType] || 0) + 1;
    }

    return stats;
  }

  /**
   * Format phone number for WhatsApp Cloud API
   */
  private formatPhoneNumber(phone: string): string {
    // Remove all non-digit characters
    let cleaned = phone.replace(/\D/g, '');

    // Add India country code if not present (assuming India as default)
    if (cleaned.length === 10) {
      cleaned = '91' + cleaned;
    }

    return cleaned;
  }

  /**
   * Cancel a queued message
   */
  async cancelMessage(messageId: string): Promise<void> {
    const message = await this.messageLogRepository.findOne({
      where: { id: messageId },
    });

    if (message && [MessageStatus.QUEUED, MessageStatus.PENDING].includes(message.status)) {
      await this.updateMessageStatus(messageId, MessageStatus.CANCELLED);
    }
  }

  /**
   * Retry a failed message
   */
  async retryMessage(messageId: string): Promise<void> {
    const message = await this.messageLogRepository.findOne({
      where: { id: messageId },
    });

    if (message && message.status === MessageStatus.FAILED) {
      await this.updateMessageStatus(messageId, MessageStatus.QUEUED, {
        retryCount: 0,
        errorMessage: undefined,
        errorCode: undefined,
        failedAt: undefined,
        nextRetryAt: undefined,
      });
    }
  }

  /**
   * Handle webhook status update from Meta
   */
  async handleWebhookStatusUpdate(
    whatsappMessageId: string,
    status: 'sent' | 'delivered' | 'read' | 'failed',
    timestamp?: number,
  ): Promise<void> {
    const message = await this.messageLogRepository.findOne({
      where: { whatsappMessageId },
    });

    if (!message) {
      this.logger.warn(`Received webhook for unknown message: ${whatsappMessageId}`);
      return;
    }

    const updateTime = timestamp ? new Date(timestamp * 1000) : new Date();

    switch (status) {
      case 'sent':
        await this.updateMessageStatus(message.id, MessageStatus.SENT, {
          sentAt: updateTime,
        });
        break;
      case 'delivered':
        await this.updateMessageStatus(message.id, MessageStatus.DELIVERED, {
          deliveredAt: updateTime,
        });
        break;
      case 'read':
        await this.updateMessageStatus(message.id, MessageStatus.READ, {
          readAt: updateTime,
        });
        break;
      case 'failed':
        await this.updateMessageStatus(message.id, MessageStatus.FAILED, {
          failedAt: updateTime,
        });
        break;
    }
  }
}
