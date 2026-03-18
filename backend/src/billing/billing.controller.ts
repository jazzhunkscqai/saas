import { Controller, Get, Patch, Body, Param, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { BillingService } from './billing.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums';
import { Subscription } from './subscription.entity';

@ApiTags('billing')
@Controller('billing')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  // Static routes first
  @Get('subscriptions')
  @Roles(UserRole.MASTER_ADMIN)
  @ApiOperation({ summary: 'Get all tenant subscriptions' })
  getAllSubscriptions() {
    return this.billingService.getAllSubscriptions();
  }

  // Dynamic routes after
  @Patch('subscriptions/:id')
  @Roles(UserRole.MASTER_ADMIN)
  @ApiOperation({ summary: 'Update a tenant subscription' })
  updateSubscription(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateData: Partial<Subscription>,
  ) {
    return this.billingService.updateSubscription(id, updateData);
  }
}
