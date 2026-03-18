import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums';
import { WhatsAppSessionService, CloudApiCredentials } from './whatsapp-session.service';
import { WhatsAppMessageService } from './whatsapp-message.service';
import { MessageType, MessageStatus, RecipientType } from './entities/whatsapp-message-log.entity';

@ApiTags('whatsapp')
@Controller('whatsapp')
export class WhatsAppController {
  constructor(
    private sessionService: WhatsAppSessionService,
    private messageService: WhatsAppMessageService,
  ) {}

  // Static routes first
  /**
   * Configure Cloud API credentials
   * This replaces the old QR-based connection flow
   */
  @Post('configure')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Configure WhatsApp Cloud API credentials' })
  async configureCloudApi(
    @Request() req,
    @Body()
    body: {
      phoneNumberId: string;
      wabaId: string;
      accessToken: string;
      webhookVerifyToken?: string;
      displayName?: string;
      phoneNumber?: string;
    },
  ) {
    const businessId = req.user.businessId;
    if (!businessId) {
      throw new BadRequestException('Business ID is required');
    }
    if (!body.phoneNumberId || !body.wabaId || !body.accessToken) {
      throw new BadRequestException('Phone Number ID, WABA ID, and Access Token are required');
    }
    const credentials: CloudApiCredentials = {
      phoneNumberId: body.phoneNumberId,
      wabaId: body.wabaId,
      accessToken: body.accessToken,
      webhookVerifyToken: body.webhookVerifyToken,
      displayName: body.displayName,
      phoneNumber: body.phoneNumber,
    };
    const result = await this.sessionService.configureCloudApi(businessId, credentials);
    return {
      success: true,
      ...result,
    };
  }

  /**
   * Validate Cloud API credentials without saving
   */
  @Post('validate-credentials')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Validate Cloud API credentials' })
  async validateCredentials(
    @Body()
    body: {
      phoneNumberId: string;
      accessToken: string;
    },
  ) {
    if (!body.phoneNumberId || !body.accessToken) {
      throw new BadRequestException('Phone Number ID and Access Token are required');
    }
    const result = await this.sessionService.validateCredentials(
      body.phoneNumberId,
      body.accessToken,
    );

    return {
      success: result.valid,
      data: result,
    };
  }

  /**
   * Get current connection status
   */
  @Get('status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER)
  @ApiOperation({ summary: 'Get WhatsApp Cloud API connection status' })
  async getStatus(@Request() req) {
    const businessId = req.user.businessId;
    if (!businessId) {
      throw new BadRequestException('Business ID is required');
    }

    const status = await this.sessionService.getConnectionStatus(businessId);
    return {
      success: true,
      ...status,
    };
  }

  /**
   * Check connection health (validates token with Meta API)
   */
  @Get('health')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Check WhatsApp Cloud API health' })
  async checkHealth(@Request() req) {
    const businessId = req.user.businessId;
    if (!businessId) {
      throw new BadRequestException('Business ID is required');
    }

    const health = await this.sessionService.checkConnectionHealth(businessId);
    return {
      success: health.isHealthy,
      ...health,
    };
  }

  /**
   * Disconnect/remove Cloud API configuration
   */
  @Post('disconnect')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Disconnect WhatsApp Cloud API' })
  async disconnect(@Request() req) {
    const businessId = req.user.businessId;
    if (!businessId) {
      throw new BadRequestException('Business ID is required');
    }

    await this.sessionService.disconnect(businessId);
    return {
      success: true,
      message: 'WhatsApp Cloud API disconnected successfully',
    };
  }

  /**
   * Resume a paused session (after failures)
   */
  @Post('resume')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Resume a paused WhatsApp session' })
  async resume(@Request() req) {
    const businessId = req.user.businessId;
    if (!businessId) {
      throw new BadRequestException('Business ID is required');
    }

    await this.sessionService.resumeSession(businessId);
    return {
      success: true,
      message: 'WhatsApp session resumed',
    };
  }

  // =====================
  // WEBHOOK HANDLING
  // =====================

  /**
   * Meta Webhook Verification (GET request)
   * This endpoint verifies the webhook with Meta
   */
  @Get('webhook')
  @ApiOperation({ summary: 'Meta Webhook Verification' })
  async webhookVerify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') verifyToken: string,
    @Query('hub.challenge') challenge: string,
  ) {
    // In a multi-tenant setup, we'd need to look up which business this is for
    // For now, we accept any valid verify request and handle business routing in the POST
    
    if (mode === 'subscribe' && verifyToken) {
      // Verify against stored tokens
      const isValid = await this.sessionService.verifyWebhookToken(verifyToken);
      
      if (isValid) {
        return challenge;
      }
    }

    throw new BadRequestException('Webhook verification failed');
  }

  /**
   * Meta Webhook Handler (POST request)
   * Receives message status updates and incoming messages
   */
  @Post('webhook')
  @ApiOperation({ summary: 'Meta Webhook Handler' })
  async webhookHandler(@Body() body: any) {
    // Verify this is a WhatsApp webhook
    if (body.object !== 'whatsapp_business_account') {
      return { success: true }; // Acknowledge but ignore
    }

    // Process each entry
    for (const entry of body.entry || []) {
      const changes = entry.changes || [];
      
      for (const change of changes) {
        if (change.field !== 'messages') continue;

        const value = change.value;
        const phoneNumberId = value.metadata?.phone_number_id;
        
        // Get business by phone number ID
        const session = await this.sessionService.findByPhoneNumberId(phoneNumberId);
        if (!session) {
          continue; // Unknown phone number, skip
        }

        // Process message statuses
        const statuses = value.statuses || [];
        for (const status of statuses) {
          const messageId = status.id;
          const statusType = status.status; // sent, delivered, read, failed
          const timestamp = status.timestamp;

          await this.messageService.handleWebhookStatusUpdate(
            messageId,
            statusType,
            timestamp ? parseInt(timestamp) : undefined,
          );
        }

        // Process incoming messages (if you want to handle replies)
        const messages = value.messages || [];
        for (const message of messages) {
          // Log incoming message or trigger auto-response
          // This is optional and can be expanded later
          console.log(`Incoming message from ${message.from}:`, message);
        }
      }
    }

    return { success: true };
  }

  // =====================
  // MESSAGE TEMPLATES
  // =====================

  /**
   * Get message templates
   */
  @Get('templates')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER, UserRole.COUNSELOR)
  @ApiOperation({ summary: 'Get message templates' })
  async getTemplates(
    @Request() req,
    @Query('messageType') messageType?: MessageType,
  ) {
    const businessId = req.user.businessId;
    if (!businessId) {
      throw new BadRequestException('Business ID is required');
    }

    const templates = await this.messageService.getTemplates(
      businessId,
      messageType,
      req.user.role,
    );

    return {
      success: true,
      data: templates,
    };
  }

  /**
   * Create a custom template
   */
  @Post('templates')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a custom message template' })
  async createTemplate(
    @Request() req,
    @Body()
    body: {
      name: string;
      description?: string;
      messageType: MessageType;
      templateBody: string;
      variables?: string[];
      allowedRoles?: string[];
      externalTemplateName?: string;
      language?: string;
    },
  ) {
    const businessId = req.user.businessId;
    if (!businessId) {
      throw new BadRequestException('Business ID is required');
    }

    const template = await this.messageService.createTemplate(businessId, body);
    return {
      success: true,
      data: template,
    };
  }

  // =====================
  // MANUAL MESSAGE SENDING
  // =====================

  /**
   * Send a follow-up message (Counselors)
   */
  @Post('send/follow-up')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER, UserRole.COUNSELOR)
  @ApiOperation({ summary: 'Send a follow-up message to a lead' })
  async sendFollowUp(
    @Request() req,
    @Body()
    body: {
      leadId: string;
      leadName: string;
      leadPhone: string;
      course: string;
      templateId?: string;
      customMessage?: string;
    },
  ) {
    const businessId = req.user.businessId;
    if (!businessId) {
      throw new BadRequestException('Business ID is required');
    }

    // Check if Cloud API is configured
    const isConnected = await this.sessionService.isConnected(businessId);
    if (!isConnected) {
      throw new BadRequestException('WhatsApp Cloud API is not configured. Please add your credentials in settings.');
    }

    const template = body.templateId
      ? (await this.messageService.getTemplates(businessId, MessageType.FOLLOW_UP, req.user.role)).find(
          (t) => t.id === body.templateId,
        )
      : (await this.messageService.getTemplates(businessId, MessageType.FOLLOW_UP, req.user.role))[0];

    if (!template && !body.customMessage) {
      throw new BadRequestException('Template or custom message is required');
    }

    // For counselors, only allow template-based messages
    if (req.user.role === UserRole.COUNSELOR && body.customMessage) {
      throw new ForbiddenException('Counselors can only send template-based messages');
    }

    const message = await this.messageService.sendMessageNow({
      businessId,
      branchId: req.user.branchId,
      sentByUserId: req.user.userId,
      recipientPhone: body.leadPhone,
      recipientName: body.leadName,
      recipientId: body.leadId,
      recipientType: RecipientType.LEAD,
      messageType: MessageType.FOLLOW_UP,
      templateId: template?.id,
      messageBody: body.customMessage || undefined,
      templateVariables: template
        ? {
            lead_name: body.leadName,
            course: body.course,
            institute_name: req.user.businessName || 'Our Institute',
          }
        : undefined,
      triggerEntityType: 'lead',
      triggerEntityId: body.leadId,
    });

    return {
      success: true,
      data: message,
    };
  }

  /**
   * Send a broadcast message (Branch-wise)
   */
  @Post('send/broadcast')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER)
  @ApiOperation({ summary: 'Send a broadcast message' })
  async sendBroadcast(
    @Request() req,
    @Body()
    body: {
      recipients: Array<{
        phone: string;
        name: string;
        id?: string;
        type?: RecipientType;
      }>;
      message: string;
      branchId?: string;
    },
  ) {
    const businessId = req.user.businessId;
    if (!businessId) {
      throw new BadRequestException('Business ID is required');
    }

    // Branch managers can only send to their branch
    if (req.user.role === UserRole.BRANCH_MANAGER && body.branchId !== req.user.branchId) {
      throw new ForbiddenException('You can only send broadcasts to your branch');
    }

    // Check if Cloud API is configured
    const isConnected = await this.sessionService.isConnected(businessId);
    if (!isConnected) {
      throw new BadRequestException('WhatsApp Cloud API is not configured. Please add your credentials in settings.');
    }

    const results = [];
    for (const recipient of body.recipients) {
      const message = await this.messageService.queueMessage({
        businessId,
        branchId: body.branchId || req.user.branchId,
        sentByUserId: req.user.userId,
        recipientPhone: recipient.phone,
        recipientName: recipient.name,
        recipientId: recipient.id,
        recipientType: recipient.type,
        messageType: MessageType.BROADCAST,
        messageBody: body.message,
      });
      results.push(message);
    }

    return {
      success: true,
      message: `${results.length} messages queued for sending`,
      data: results,
    };
  }

  /**
   * Send a custom message (Super Admin only)
   */
  @Post('send/custom')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Send a custom message' })
  async sendCustom(
    @Request() req,
    @Body()
    body: {
      recipientPhone: string;
      recipientName?: string;
      recipientId?: string;
      recipientType?: RecipientType;
      message: string;
      branchId?: string;
    },
  ) {
    const businessId = req.user.businessId;
    if (!businessId) {
      throw new BadRequestException('Business ID is required');
    }

    // Check if Cloud API is configured
    const isConnected = await this.sessionService.isConnected(businessId);
    if (!isConnected) {
      throw new BadRequestException('WhatsApp Cloud API is not configured. Please add your credentials in settings.');
    }

    const message = await this.messageService.sendMessageNow({
      businessId,
      branchId: body.branchId,
      sentByUserId: req.user.userId,
      recipientPhone: body.recipientPhone,
      recipientName: body.recipientName,
      recipientId: body.recipientId,
      recipientType: body.recipientType,
      messageType: MessageType.CUSTOM,
      messageBody: body.message,
    });

    return {
      success: true,
      data: message,
    };
  }

  // =====================
  // MESSAGE LOGS
  // =====================

  /**
   * Get message logs
   */
  @Get('logs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER)
  @ApiOperation({ summary: 'Get message logs' })
  async getLogs(
    @Request() req,
    @Query('branchId') branchId?: string,
    @Query('status') status?: MessageStatus,
    @Query('messageType') messageType?: MessageType,
    @Query('recipientPhone') recipientPhone?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const businessId = req.user.businessId;
    if (!businessId) {
      throw new BadRequestException('Business ID is required');
    }

    // Branch managers can only see their branch logs
    const effectiveBranchId =
      req.user.role === UserRole.BRANCH_MANAGER ? req.user.branchId : branchId;

    const result = await this.messageService.getMessageLogs(businessId, {
      branchId: effectiveBranchId,
      status,
      messageType,
      recipientPhone,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      page: page ? parseInt(page) : 1,
      limit: limit ? parseInt(limit) : 20,
    });

    return {
      success: true,
      ...result,
    };
  }

  /**
   * Get message stats
   */
  @Get('stats')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN, UserRole.BRANCH_MANAGER)
  @ApiOperation({ summary: 'Get message statistics' })
  async getStats(@Request() req, @Query('branchId') branchId?: string) {
    const businessId = req.user.businessId;
    if (!businessId) {
      throw new BadRequestException('Business ID is required');
    }

    // Branch managers can only see their branch stats
    const effectiveBranchId =
      req.user.role === UserRole.BRANCH_MANAGER ? req.user.branchId : branchId;

    const stats = await this.messageService.getMessageStats(businessId, effectiveBranchId);
    return {
      success: true,
      data: stats,
    };
  }

  /**
   * Cancel a queued message
   */
  @Delete('messages/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Cancel a queued message' })
  async cancelMessage(@Param('id') id: string) {
    await this.messageService.cancelMessage(id);
    return {
      success: true,
      message: 'Message cancelled',
    };
  }

  /**
   * Retry a failed message
   */
  @Post('messages/:id/retry')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Retry a failed message' })
  async retryMessage(@Param('id') id: string) {
    await this.messageService.retryMessage(id);
    return {
      success: true,
      message: 'Message queued for retry',
    };
  }
}
