import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ChatService } from './chat.service';

@ApiTags('chat')
@Controller('chat')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  // Static routes first
  @Post('branch')
  async sendBranchMessage(
    @Request() req,
    @Body() body: { message: string },
  ) {
    return this.chatService.sendBranchMessage(
      req.user.id,
      req.user.branchId,
      body.message,
      req.user.role,
    );
  }

  @Get('users')
  async getMessagableUsers(@Request() req) {
    return this.chatService.getMessagableUsers(
      req.user.id,
      req.user.role,
      req.user.branchId,
    );
  }

  @Get('branch')
  async getBranchMessages(@Request() req, @Query('limit') limit?: string) {
    const messageLimit = limit ? parseInt(limit, 10) : 50;
    return this.chatService.getBranchMessages(req.user.branchId, messageLimit);
  }

  @Get('conversations')
  async getConversations(@Request() req) {
    return this.chatService.getConversations(req.user.id, req.user.branchId);
  }

  @Post('read')
  async markAsRead(@Request() req, @Body() body: { messageIds: string[] }) {
    await this.chatService.markAsRead(body.messageIds, req.user.id);
    return { success: true };
  }

  @Get('unread-count')
  async getUnreadCount(@Request() req) {
    const count = await this.chatService.getUnreadCount(
      req.user.id,
      req.user.branchId,
    );
    return { count };
  }

  // Dynamic routes after
  @Post('direct/:recipientId')
  async sendDirectMessage(
    @Request() req,
    @Param('recipientId') recipientId: string,
    @Body() body: { message: string },
  ) {
    return this.chatService.sendDirectMessage(
      req.user.id,
      recipientId,
      req.user.branchId,
      body.message,
      req.user.role,
    );
  }

  @Get('direct/:userId')
  async getDirectMessages(
    @Request() req,
    @Param('userId') userId: string,
    @Query('limit') limit?: string,
  ) {
    const messageLimit = limit ? parseInt(limit, 10) : 50;
    return this.chatService.getDirectMessages(req.user.id, userId, messageLimit);
  }

  // Poll for new messages
  @Get('poll')
  async pollMessages(@Request() req: any, @Query('since') since: string) {
    const sinceDate = new Date(since);
    return this.chatService.getMessagesSince(
      req.user.branchId,
      sinceDate,
      req.user.id,
    );
  }
}
