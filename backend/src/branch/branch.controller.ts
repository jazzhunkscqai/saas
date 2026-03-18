import { Controller, Get, Post, Body, Param, UseGuards, Request, BadRequestException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { BranchService } from './branch.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums';

@ApiTags('branch')
@Controller('branch')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class BranchController {
  constructor(private readonly branchService: BranchService) {}

  // Static routes first
  @Post()
  @Roles(UserRole.SUPER_ADMIN, UserRole.MASTER_ADMIN)
  create(@Body() createBranchDto: any, @Request() req) {
    // Ensure businessId is provided or auto-assign from user
    if (!createBranchDto.businessId && req.user.businessId) {
      createBranchDto.businessId = req.user.businessId;
    }
    if (!createBranchDto.businessId) {
      throw new BadRequestException('businessId is required');
    }
    return this.branchService.create(createBranchDto);
  }

  @Get()
  findAll(@Request() req) {
    if (!req.user.businessId) {
      throw new BadRequestException('businessId is required');
    }
    return this.branchService.findAll(req.user.businessId);
  }

  // Dynamic routes after
  @Get(':id')
  findOne(@Param('id') id: string, @Request() req) {
    if (!req.user.businessId) {
      throw new BadRequestException('businessId is required');
    }
    return this.branchService.findOne(id, req.user.businessId);
  }
}
