import { Controller, Get, Patch, Param, UseGuards, Request, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { NotificationService } from './notification.service';
import { NotificationStatus } from '../common/enums';

@ApiTags('notifications')
@Controller('notifications')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class NotificationController {
  constructor(private notificationService: NotificationService) {}

  // Static routes first
  @Get()
  @ApiOperation({ summary: "Get user's notifications" })
  async getNotifications(
    @Request() req: any,
    @Query('status') status?: NotificationStatus,
  ) {
    const businessId = req.user.businessId;
    return this.notificationService.getNotificationsForUser(
      businessId,
      req.user.id,
      status,
    );
  }

  @Patch('read/all')
  @ApiOperation({ summary: 'Mark all unread notifications as read' })
  async markAllAsRead(@Request() req: any) {
    const businessId = req.user.businessId;
    return this.notificationService.markAllAsRead(businessId, req.user.id);
  }

  // Dynamic routes after
  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark a notification as read' })
  async markAsRead(@Param('id') notificationId: string, @Request() req: any) {
    const businessId = req.user.businessId;
    return this.notificationService.markAsRead(
      businessId,
      notificationId,
      req.user.id,
    );
  }
}
