import { Controller, Get, UseGuards, Request, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BranchGuard, getEffectiveBranchId } from '../auth/guards/branch.guard';

@ApiTags('dashboard')
@Controller('dashboard')
@UseGuards(JwtAuthGuard, BranchGuard)
@ApiBearerAuth()
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  getStats(@Request() req) {
    const businessId = req.user.businessId;
    // Use effective branchId based on user role (Super Admin sees all, others see their branch)
    const branchId = getEffectiveBranchId(req.user);
    const userRole = req.user.role;
    return this.dashboardService.getDashboardStats(businessId, branchId, userRole);
  }

  @Get('activities')
  getRecentActivities(@Request() req, @Query('limit') limit?: string) {
    const businessId = req.user.businessId;
    // Use effective branchId based on user role
    const branchId = getEffectiveBranchId(req.user);
    const activityLimit = limit ? parseInt(limit, 10) : 10;
    return this.dashboardService.getRecentActivities(businessId, branchId, activityLimit);
  }
}
