import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Business } from './business.entity';
import { TenantService } from '../tenant/tenant.service';
import { SubscriptionPlan, BusinessStatus, PLAN_LIMITS, UserRole } from '../common/enums';
import { UsersService } from '../users/users.service';
import { Branch } from '../branch/branch.entity';
import { BillingService } from '../billing/billing.service';
import { ApprovalRuleService } from '../approval/approvalRule.service';
import * as bcrypt from 'bcrypt';

export interface BusinessRegistrationDto {
  businessName: string;
  businessEmail: string;
  businessPhone: string;
  businessAddress?: string;
  adminName: string;
  adminEmail: string;
  adminPhone?: string;
  password: string;
  plan: SubscriptionPlan;
}

export interface SelfServeSignupDto {
  businessName: string;
  adminName: string;
  adminEmail: string;
  password: string;
  businessPhone?: string;
  businessAddress?: string;
  plan?: SubscriptionPlan;
  branchName?: string;
  branchCity?: string;
  branchStateCode?: string;
  branchPincode?: string;
}

@Injectable()
export class BusinessService {
  private readonly logger = new Logger(BusinessService.name);

  constructor(
    @InjectRepository(Business)
    private businessRepository: Repository<Business>,
    private tenantService: TenantService,
    private usersService: UsersService,
    private billingService: BillingService,
    private approvalRuleService: ApprovalRuleService,
  ) {}

  /**
   * Public registration endpoint - creates business in PENDING status
   */
  async register(registrationData: BusinessRegistrationDto): Promise<Business> {
    // Check if business name already exists
    const existingBusiness = await this.businessRepository.findOne({
      where: { name: registrationData.businessName },
    });
    if (existingBusiness) {
      throw new BadRequestException('A business with this name already exists');
    }

    // Check if admin email already exists
    const existingEmail = await this.businessRepository.findOne({
      where: { pendingAdminEmail: registrationData.adminEmail },
    });
    if (existingEmail) {
      throw new BadRequestException('This email is already registered');
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(registrationData.password, 10);

    // Calculate trial end date (14 days from now)
    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + 14);

    // Create business in pending status
    const business = this.businessRepository.create({
      name: registrationData.businessName,
      email: registrationData.businessEmail,
      phone: registrationData.businessPhone,
      address: registrationData.businessAddress,
      plan: registrationData.plan,
      status: BusinessStatus.PENDING,
      isActive: false, // Will be activated upon approval
      trialEndsAt,
      trialUsed: false,
      pendingAdminName: registrationData.adminName,
      pendingAdminEmail: registrationData.adminEmail,
      pendingAdminPhone: registrationData.adminPhone,
      pendingAdminPassword: hashedPassword,
    });

    return this.businessRepository.save(business);
  }

  /**
   * Approve a pending business registration
   */
  async approve(
    businessId: string,
    approvedBy: string,
    customizations?: {
      plan?: SubscriptionPlan;
      validUntil?: Date;
      customMaxStudents?: number;
      customMaxBranches?: number;
      customMaxStaff?: number;
      enabledFeatures?: string[];
    },
  ): Promise<Business> {
    const business = await this.businessRepository.findOne({
      where: { id: businessId },
    });

    if (!business) {
      throw new NotFoundException('Business not found');
    }

    if (business.status !== BusinessStatus.PENDING) {
      throw new BadRequestException('Business is not in pending status');
    }

    // Update business with approval
    business.status = BusinessStatus.APPROVED;
    business.isActive = true;
    business.approvedBy = approvedBy;
    business.approvedAt = new Date();

    // Apply customizations if provided
    if (customizations) {
      if (customizations.plan) business.plan = customizations.plan;
      if (customizations.validUntil) business.validUntil = customizations.validUntil;
      if (customizations.customMaxStudents !== undefined) {
        business.customMaxStudents = customizations.customMaxStudents;
      }
      if (customizations.customMaxBranches !== undefined) {
        business.customMaxBranches = customizations.customMaxBranches;
      }
      if (customizations.customMaxStaff !== undefined) {
        business.customMaxStaff = customizations.customMaxStaff;
      }
      if (customizations.enabledFeatures) {
        business.enabledFeatures = customizations.enabledFeatures;
      }
    }

    // If no validUntil set, use trial end date
    if (!business.validUntil && business.trialEndsAt) {
      business.validUntil = business.trialEndsAt;
    }

    await this.businessRepository.save(business);

    // Create tenant database
    try {
      this.logger.log(`Creating tenant database for business: ${business.id}`);
      await this.tenantService.createTenantDatabase(business.id);
      this.logger.log(`Tenant database created successfully for business: ${business.id}`);

      // Create the admin user in the master database
      // This will be done by the caller (controller) since we need UsersService
    } catch (error) {
      this.logger.error(`Failed to create tenant database for business: ${business.id}`, error);
      // Revert approval status
      business.status = BusinessStatus.PENDING;
      business.isActive = false;
      await this.businessRepository.save(business);
      throw new BadRequestException('Failed to setup business environment. Please try again.');
    }

    return business;
  }

  /**
   * Self-serve onboarding: immediately provisions business, tenant DB, default branch, and super admin.
   */
  async selfServeSignup(input: SelfServeSignupDto): Promise<{ business: Business; branchId: string; superAdminId: string }> {
    // Reuse existing checks for uniqueness
    const nameExists = await this.businessRepository.findOne({ where: { name: input.businessName } });
    if (nameExists) {
      throw new BadRequestException('A business with this name already exists');
    }

    const emailExists = await this.businessRepository.findOne({ where: { pendingAdminEmail: input.adminEmail } });
    if (emailExists) {
      throw new BadRequestException('This email is already registered');
    }

    const hashedPassword = await bcrypt.hash(input.password, 10);

    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + 14);

    const business = this.businessRepository.create({
      name: input.businessName,
      email: input.adminEmail,
      phone: input.businessPhone,
      address: input.businessAddress,
      plan: input.plan ?? SubscriptionPlan.STARTER,
      status: BusinessStatus.APPROVED,
      isActive: true,
      trialEndsAt,
      validUntil: trialEndsAt,
      trialUsed: false,
      pendingAdminName: input.adminName,
      pendingAdminEmail: input.adminEmail,
      pendingAdminPhone: input.businessPhone,
      pendingAdminPassword: hashedPassword,
    });

    const savedBusiness = await this.businessRepository.save(business);

    try {
      // Create tenant DB and schema
      await this.tenantService.createTenantDatabase(savedBusiness.id);

      // Create default branch inside tenant DB
      const branchRepo = (await this.tenantService.getTenantConnection(savedBusiness.id)).getRepository(Branch);
      const branch = await branchRepo.save(branchRepo.create({
        name: input.branchName || 'Main Branch',
        city: input.branchCity,
        stateCode: input.branchStateCode,
        pincode: input.branchPincode,
        businessId: savedBusiness.id,
        isActive: true,
      }));

      // Create super admin user in master DB
      const superAdmin = await this.usersService.create({
        name: input.adminName,
        email: input.adminEmail,
        phone: input.businessPhone,
        password: input.password,
        role: UserRole.SUPER_ADMIN,
        businessId: savedBusiness.id,
        branchId: branch.id,
      });

      // Create trial subscription scaffold
      await this.billingService.createTrialSubscription(savedBusiness.id, savedBusiness.plan, trialEndsAt);

      // Seed default approval rules per tenant
      await this.approvalRuleService.upsertDefaultRules(savedBusiness.id);

      return { business: savedBusiness, branchId: branch.id, superAdminId: superAdmin.id };
    } catch (err) {
      this.logger.error('Self-serve provisioning failed', err);
      // Cleanup business record if provisioning failed
      await this.businessRepository.delete(savedBusiness.id);
      throw new BadRequestException('Failed to provision business, please try again.');
    }
  }

  /**
   * Reject a pending business registration
   */
  async reject(businessId: string, rejectedBy: string, reason: string): Promise<Business> {
    const business = await this.businessRepository.findOne({
      where: { id: businessId },
    });

    if (!business) {
      throw new NotFoundException('Business not found');
    }

    if (business.status !== BusinessStatus.PENDING) {
      throw new BadRequestException('Business is not in pending status');
    }

    business.status = BusinessStatus.REJECTED;
    business.rejectionReason = reason;
    business.approvedBy = rejectedBy;
    business.approvedAt = new Date();

    return this.businessRepository.save(business);
  }

  /**
   * Suspend an approved business
   */
  async suspend(businessId: string, reason: string): Promise<Business> {
    const business = await this.businessRepository.findOne({
      where: { id: businessId },
    });

    if (!business) {
      throw new NotFoundException('Business not found');
    }

    business.status = BusinessStatus.SUSPENDED;
    business.isActive = false;
    business.rejectionReason = reason;

    return this.businessRepository.save(business);
  }

  /**
   * Reactivate a suspended business
   */
  async reactivate(businessId: string): Promise<Business> {
    const business = await this.businessRepository.findOne({
      where: { id: businessId },
    });

    if (!business) {
      throw new NotFoundException('Business not found');
    }

    if (business.status !== BusinessStatus.SUSPENDED) {
      throw new BadRequestException('Business is not suspended');
    }

    business.status = BusinessStatus.APPROVED;
    business.isActive = true;
    business.rejectionReason = null;

    return this.businessRepository.save(business);
  }

  /**
   * Update subscription plan
   */
  async updatePlan(
    businessId: string,
    plan: SubscriptionPlan,
    validUntil?: Date,
  ): Promise<Business> {
    const business = await this.businessRepository.findOne({
      where: { id: businessId },
    });

    if (!business) {
      throw new NotFoundException('Business not found');
    }

    business.plan = plan;
    if (validUntil) {
      business.validUntil = validUntil;
    }

    return this.businessRepository.save(business);
  }

  /**
   * Get plan limits for a business (considering custom overrides)
   */
  getPlanLimits(business: Business): {
    maxStudents: number;
    maxBranches: number;
    maxStaff: number;
    features: string[];
  } {
    const baseLimits = PLAN_LIMITS[business.plan];
    
    return {
      maxStudents: business.customMaxStudents ?? baseLimits.maxStudents,
      maxBranches: business.customMaxBranches ?? baseLimits.maxBranches,
      maxStaff: business.customMaxStaff ?? baseLimits.maxStaff,
      features: business.enabledFeatures?.length > 0 
        ? business.enabledFeatures 
        : baseLimits.features,
    };
  }

  /**
   * Check if a business has access to a specific feature
   */
  hasFeature(business: Business, feature: string): boolean {
    const limits = this.getPlanLimits(business);
    return limits.features.includes(feature);
  }

  /**
   * Get all pending businesses
   */
  async findPending(): Promise<Business[]> {
    return this.businessRepository.find({
      where: { status: BusinessStatus.PENDING },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Get statistics for master admin dashboard
   */
  async getStats(): Promise<{
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    suspended: number;
    byPlan: Record<string, number>;
  }> {
    const [total, pending, approved, rejected, suspended] = await Promise.all([
      this.businessRepository.count(),
      this.businessRepository.count({ where: { status: BusinessStatus.PENDING } }),
      this.businessRepository.count({ where: { status: BusinessStatus.APPROVED } }),
      this.businessRepository.count({ where: { status: BusinessStatus.REJECTED } }),
      this.businessRepository.count({ where: { status: BusinessStatus.SUSPENDED } }),
    ]);

    const byPlan = {
      [SubscriptionPlan.STARTER]: await this.businessRepository.count({ 
        where: { plan: SubscriptionPlan.STARTER, status: BusinessStatus.APPROVED } 
      }),
      [SubscriptionPlan.PROFESSIONAL]: await this.businessRepository.count({ 
        where: { plan: SubscriptionPlan.PROFESSIONAL, status: BusinessStatus.APPROVED } 
      }),
      [SubscriptionPlan.ENTERPRISE]: await this.businessRepository.count({ 
        where: { plan: SubscriptionPlan.ENTERPRISE, status: BusinessStatus.APPROVED } 
      }),
    };

    return { total, pending, approved, rejected, suspended, byPlan };
  }

  async create(businessData: Partial<Business>): Promise<Business> {
    // Create business record in master database
    const business = this.businessRepository.create({
      ...businessData,
      status: BusinessStatus.APPROVED, // Admin-created businesses are auto-approved
      isActive: true,
    });
    const savedBusiness = await this.businessRepository.save(business);

    // Create separate database for this tenant
    try {
      this.logger.log(`Creating tenant database for business: ${savedBusiness.id}`);
      await this.tenantService.createTenantDatabase(savedBusiness.id);
      this.logger.log(`Tenant database created successfully for business: ${savedBusiness.id}`);
    } catch (error) {
      this.logger.error(`Failed to create tenant database for business: ${savedBusiness.id}`, error);
      // Don't rollback the business creation, but log the error
      // Admin can manually create the database if needed
    }

    return savedBusiness;
  }

  async findAll(status?: BusinessStatus): Promise<Business[]> {
    const where = status ? { status } : {};
    return this.businessRepository.find({ 
      where,
      relations: ['users'],
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Business> {
    return this.businessRepository.findOne({
      where: { id },
      relations: ['users'],
    });
  }

  async isBillingLocked(businessId: string): Promise<boolean> {
    return this.billingService.isPastDueOrCanceled(businessId);
  }

  async update(id: string, businessData: Partial<Business>): Promise<Business> {
    await this.businessRepository.update(id, businessData);
    return this.findOne(id);
  }

  async isValidityExpired(businessId: string): Promise<boolean> {
    const business = await this.businessRepository.findOne({ where: { id: businessId } });
    if (!business || !business.validUntil) {
      return false; // No validity set means no expiry
    }
    return new Date(business.validUntil) < new Date();
  }
}
