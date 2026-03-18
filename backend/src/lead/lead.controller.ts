import { 
  Controller, 
  Get, 
  Post, 
  Body, 
  Param, 
  Patch, 
  UseGuards, 
  Request, 
  BadRequestException, 
  ForbiddenException,
  Query,
  ParseUUIDPipe 
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { LeadService } from './lead.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BranchGuard, getEffectiveBranchId, canAccessBranch } from '../auth/guards/branch.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole, LeadStatus } from '../common/enums';
import { IsString, IsNotEmpty, IsNumber, IsOptional, IsDateString, ValidateIf } from 'class-validator';
import { UpdateLeadDto } from './update-lead.dto';

class ConvertLeadDto {
  @IsString()
  @IsNotEmpty()
  course: string;

  @IsNumber()
  @IsNotEmpty()
  totalFee: number;

  @IsNumber()
  @IsOptional()
  discount?: number;

  @IsString()
  @IsOptional()
  studentId?: string;

  @IsDateString()
  @IsOptional()
  enrollmentDate?: Date;

  @IsString()
  @IsOptional()
  remarks?: string;
}

@ApiTags('leads')
@Controller('leads')
@UseGuards(JwtAuthGuard, RolesGuard, BranchGuard)
@ApiBearerAuth()
export class LeadController {
  constructor(private readonly leadService: LeadService) {}

  // Static routes first
  @Post()
  @ApiOperation({ summary: 'Create new lead/walk-in' })
  create(@Body() createLeadDto: any, @Request() req) {
    if (!req.user.businessId) {
      throw new BadRequestException('businessId is required');
    }
    // Auto-assign business from user
    createLeadDto.businessId = req.user.businessId;
    // Auto-assign branch for branch-restricted users
    if (req.user.branchId) {
      createLeadDto.branchId = req.user.branchId;
    } else if (!createLeadDto.branchId) {
      throw new BadRequestException('branchId is required');
    }
    // Auto-assign counselor
    createLeadDto.counselorId = req.user.id;
    createLeadDto.counselorName = req.user.name;
    return this.leadService.create(createLeadDto);
  }

  // Dynamic routes after
  @Post(':id/convert')
  @ApiOperation({ summary: 'Request to convert a lead to a student' })
  @Roles(UserRole.COUNSELOR, UserRole.BRANCH_MANAGER, UserRole.SUPER_ADMIN)
  async convert(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() convertDto: ConvertLeadDto,
    @Request() req,
  ) {
    const businessId = req.user.businessId;
    const branchId = getEffectiveBranchId(req.user);
    const lead = await this.leadService.findOne(id, businessId, branchId);

    // Business logic check for counselor
    if (req.user.role === UserRole.COUNSELOR && lead.counselorId !== req.user.id) {
      throw new ForbiddenException('You can only convert your own leads.');
    }

    return this.leadService.requestConversion(
      id,
      businessId,
      req.user.id,
      convertDto,
    );
  }

  @Get()
  @ApiOperation({ summary: 'Get all leads' })
  findAll(@Request() req, @Query('status') status?: LeadStatus) {
    if (!req.user.businessId) {
      throw new BadRequestException('businessId is required');
    }
    
    const branchId = getEffectiveBranchId(req.user);
    
    // Counselors can only see their own leads
    const counselorId = req.user.role === UserRole.COUNSELOR ? req.user.id : undefined;
    
    return this.leadService.findAll(req.user.businessId, branchId, counselorId, status);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get lead statistics' })
  getStats(@Request() req) {
    if (!req.user.businessId) {
      throw new BadRequestException('businessId is required');
    }
    
    const branchId = getEffectiveBranchId(req.user);
    const counselorId = req.user.role === UserRole.COUNSELOR ? req.user.id : undefined;
    
    return this.leadService.getStats(req.user.businessId, branchId, counselorId);
  }

  @Get('follow-ups-due')
  @ApiOperation({ summary: 'Get leads with follow-ups due today or overdue' })
  getFollowUpsDue(@Request() req) {
    if (!req.user.businessId) {
      throw new BadRequestException('businessId is required');
    }
    
    const branchId = getEffectiveBranchId(req.user);
    const counselorId = req.user.role === UserRole.COUNSELOR ? req.user.id : undefined;
    
    return this.leadService.getFollowUpsDue(req.user.businessId, branchId, counselorId);
  }

  @Get('todays-walkins')
  @ApiOperation({ summary: 'Get today\'s walk-ins' })
  getTodaysWalkIns(@Request() req) {
    if (!req.user.businessId) {
      throw new BadRequestException('businessId is required');
    }
    
    const branchId = getEffectiveBranchId(req.user);
    const counselorId = req.user.role === UserRole.COUNSELOR ? req.user.id : undefined;
    
    return this.leadService.getTodaysWalkIns(req.user.businessId, branchId, counselorId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get lead by ID' })
  async findOne(@Param('id', ParseUUIDPipe) id: string, @Request() req) {
    const businessId = req.user.businessId;
    if (!businessId) {
      throw new BadRequestException('businessId is required');
    }
    
    // The service now handles branch and business isolation.
    // getEffectiveBranchId will be undefined for Super Admins, which is the desired behavior.
    const branchId = getEffectiveBranchId(req.user);
    const lead = await this.leadService.findOne(id, businessId, branchId);

    // Optional: Keep counselor check if it's considered business logic, but the primary
    // branch-level security is now handled by the service.
    if (req.user.role === UserRole.COUNSELOR && lead.counselorId !== req.user.id) {
      throw new ForbiddenException('Access denied: You can only view your own leads');
    }
    
    return lead;
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update lead' })
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() updateLeadDto: UpdateLeadDto, @Request() req) {
    const businessId = req.user.businessId;
    if (!businessId) {
      throw new BadRequestException('businessId is required');
    }

    // The service now handles isolation. No need to pre-fetch the lead here.
    const branchId = getEffectiveBranchId(req.user);
    
    // For counselors, we must still ensure they don't update leads belonging to others.
    // This is a business logic check, not just a data isolation check.
    if (req.user.role === UserRole.COUNSELOR) {
      const lead = await this.leadService.findOne(id, businessId, branchId);
      if (lead.counselorId !== req.user.id) {
        throw new ForbiddenException('Access denied: You can only update your own leads');
      }
    }

    // Convert nextFollowUpDate to Date if present and string
    const dto = { ...updateLeadDto };
    if (dto.nextFollowUpDate && typeof dto.nextFollowUpDate === 'string') {
      dto.nextFollowUpDate = new Date(dto.nextFollowUpDate);
    }

    return this.leadService.update(id, businessId, dto, branchId);
  }

  @Post(':id/follow-up')
  @ApiOperation({ summary: 'Add follow-up to lead' })
  async addFollowUp(
    @Param('id', ParseUUIDPipe) id: string, 
    @Body() followUpDto: { 
      remarks: string; 
      status: LeadStatus;
      nextFollowUpDate?: string;
      nextFollowUpTime?: string;
    }, 
    @Request() req
  ) {
    if (!req.user.businessId) {
      throw new BadRequestException('businessId is required');
    }
    
    const branchId = getEffectiveBranchId(req.user);
    const lead = await this.leadService.findOne(id, req.user.businessId, branchId);
    
    // Counselors can only add follow-ups to their own leads
    if (req.user.role === UserRole.COUNSELOR && lead.counselorId !== req.user.id) {
      throw new ForbiddenException('Access denied: You can only add follow-ups to their own leads');
    }
    
    return this.leadService.addFollowUp(id, req.user.businessId, {
      remarks: followUpDto.remarks,
      status: followUpDto.status,
      nextFollowUpDate: followUpDto.nextFollowUpDate ? new Date(followUpDto.nextFollowUpDate) : undefined,
      nextFollowUpTime: followUpDto.nextFollowUpTime,
      addedById: req.user.id,
      addedByName: req.user.name,
    });
  }
}
