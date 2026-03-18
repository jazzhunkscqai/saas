import { Controller, Get, Post, Patch, Body, Param, UseGuards, Request, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { BusinessService, BusinessRegistrationDto, SelfServeSignupDto } from './business.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole, SubscriptionPlan, BusinessStatus } from '../common/enums';
import { UsersService } from '../users/users.service';

@ApiTags('business')
@Controller('business')
export class BusinessController {
  constructor(
    private readonly businessService: BusinessService,
    private readonly usersService: UsersService,
  ) {}

  // Static routes first
  /**
   * Public endpoint - Register a new business (no authentication required)
   */
  @Post('register')
  async register(@Body() registrationData: BusinessRegistrationDto) {
    const business = await this.businessService.register(registrationData);
    return {
      success: true,
      message: 'Registration submitted successfully. You will be notified once approved.',
      businessId: business.id,
    };
  }

  /**
   * Public endpoint - Self-serve signup (auto-provisions tenant + super admin)
   */
  @Post('self-serve')
  async selfServe(@Body() body: SelfServeSignupDto) {
    const result = await this.businessService.selfServeSignup(body);
    return {
      success: true,
      message: 'Business provisioned successfully',
      businessId: result.business.id,
      branchId: result.branchId,
      superAdminId: result.superAdminId,
      trialEndsAt: result.business.trialEndsAt,
      plan: result.business.plan,
    };
  }

  /**
   * Master Admin - Get business statistics
   */
  @Get('stats')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.MASTER_ADMIN)
  getStats() {
    return this.businessService.getStats();
  }

  /**
   * Master Admin - Get pending business registrations
   */
  @Get('pending')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.MASTER_ADMIN)
  getPending() {
    return this.businessService.findPending();
  }

  // Dynamic routes after
  /**
   * Master Admin - Approve a business registration
   */
  @Patch(':id/approve')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.MASTER_ADMIN)
  async approve(
    @Param('id') id: string,
    @Request() req: any,
    @Body() customizations?: {
      plan?: SubscriptionPlan;
      validUntil?: string;
      customMaxStudents?: number;
      customMaxBranches?: number;
      customMaxStaff?: number;
      enabledFeatures?: string[];
    },
  ) {
    // Convert validUntil string to Date if provided
    const parsedCustomizations = customizations ? {
      ...customizations,
      validUntil: customizations.validUntil ? new Date(customizations.validUntil) : undefined,
    } : undefined;
    const business = await this.businessService.approve(
      id,
      req.user.userId,
      parsedCustomizations,
    );
    // Create the admin user for this business
    if (business.pendingAdminEmail && business.pendingAdminPassword) {
      try {
        await this.usersService.create({
          name: business.pendingAdminName,
          email: business.pendingAdminEmail,
          phone: business.pendingAdminPhone,
          password: 'temp', // Will be replaced
          role: UserRole.SUPER_ADMIN,
          businessId: business.id,
        });

        // Update the user with the already-hashed password (don't re-hash)
        const user = await this.usersService.findByEmail(business.pendingAdminEmail);
        if (user) {
          await this.usersService.updateWithHashedPassword(user.id, business.pendingAdminPassword);
        }
      } catch (error) {
        console.error('Error creating admin user:', error);
        // Business is still approved, admin user creation failed
      }
    }

    return {
      success: true,
      message: 'Business approved successfully',
      business,
    };
  }

  /**
   * Master Admin - Reject a business registration
   */
  @Patch(':id/reject')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.MASTER_ADMIN)
  async reject(
    @Param('id') id: string,
    @Request() req: any,
    @Body() body: { reason: string },
  ) {
    const business = await this.businessService.reject(id, req.user.userId, body.reason);
    return {
      success: true,
      message: 'Business registration rejected',
      business,
    };
  }

  /**
   * Master Admin - Suspend a business
   */
  @Patch(':id/suspend')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.MASTER_ADMIN)
  async suspend(@Param('id') id: string, @Body() body: { reason: string }) {
    const business = await this.businessService.suspend(id, body.reason);
    return {
      success: true,
      message: 'Business suspended',
      business,
    };
  }

  /**
   * Master Admin - Reactivate a suspended business
   */
  @Patch(':id/reactivate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.MASTER_ADMIN)
  async reactivate(@Param('id') id: string) {
    const business = await this.businessService.reactivate(id);
    return {
      success: true,
      message: 'Business reactivated',
      business,
    };
  }

  /**
   * Master Admin - Update subscription plan
   */
  @Patch(':id/plan')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.MASTER_ADMIN)
  async updatePlan(
    @Param('id') id: string,
    @Body() body: { plan: SubscriptionPlan; validUntil?: string },
  ) {
    const validUntil = body.validUntil ? new Date(body.validUntil) : undefined;
    const business = await this.businessService.updatePlan(id, body.plan, validUntil);
    return {
      success: true,
      message: 'Subscription plan updated',
      business,
    };
  }

  /**
   * Get plan limits for a business
   */
  @Get(':id/limits')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async getLimits(@Param('id') id: string) {
    const business = await this.businessService.findOne(id);
    if (!business) {
      return { error: 'Business not found' };
    }
    return this.businessService.getPlanLimits(business);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.MASTER_ADMIN)
  create(@Body() createBusinessDto: any) {
    return this.businessService.create(createBusinessDto);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.MASTER_ADMIN)
  findAll(@Query('status') status?: BusinessStatus) {
    return this.businessService.findAll(status);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  findOne(@Param('id') id: string) {
    return this.businessService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles(UserRole.MASTER_ADMIN)
  update(@Param('id') id: string, @Body() updateBusinessDto: any) {
    return this.businessService.update(id, updateBusinessDto);
  }
}
