import { Controller, Get, Post, Body, Query, Param, UseGuards, Request, ForbiddenException, BadRequestException } from '@nestjs/common';
import { IssueMaterialDto } from './issue-material.dto';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { MaterialService } from './material.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BranchGuard, getEffectiveBranchId, canAccessBranch } from '../auth/guards/branch.guard';
import { StudentService } from '../student/student.service';
import { UserRole } from '../common/enums';

@ApiTags('materials')
@Controller('materials')
@UseGuards(JwtAuthGuard, BranchGuard)
@ApiBearerAuth()
export class MaterialController {
  constructor(
    private readonly materialService: MaterialService,
    private readonly studentService: StudentService,
  ) {}

  // Static routes first
  @Post('issue')
  async issueMaterial(@Body() issueDto: IssueMaterialDto, @Request() req) {
    const businessId = req.user.businessId;
    if (!businessId) {
      throw new BadRequestException('businessId is required');
    }
    issueDto.issuedBy = req.user.id;
    
    // Verify branch access for the student securely
    if (issueDto.studentId) {
      const effectiveBranchId = getEffectiveBranchId(req.user);
      // This call will now throw an error if the student is not in the user's accessible branch
      await this.studentService.findOne(issueDto.studentId, businessId, effectiveBranchId);
    }
    return this.materialService.issueMaterial(businessId, issueDto);
  }

  @Get()
  findAll(
    @Query('studentId') studentId?: string,
    @Query('search') search?: string,
    @Request() req?,
  ) {
    const businessId = req?.user?.businessId;
    // Use effective branchId based on user role
    const branchId = getEffectiveBranchId(req?.user);
    return this.materialService.findAll(businessId, branchId, studentId, search);
  }

  @Get('stats')
  getStats(@Request() req) {
    const businessId = req.user?.businessId;
    // Use effective branchId based on user role
    const branchId = getEffectiveBranchId(req.user);
    return this.materialService.getStats(businessId, branchId);
  }

  @Get('recent')
  getRecent(@Query('limit') limit: number = 10, @Request() req) {
    const businessId = req.user?.businessId;
    // Use effective branchId based on user role
    const branchId = getEffectiveBranchId(req.user);
    return this.materialService.getRecentIssues(businessId, branchId, limit);
  }

  // Dynamic routes after
  @Get(':id')
  async findOne(@Param('id') id: string, @Request() req) {
    const businessId = req.user.businessId;
    const branchId = getEffectiveBranchId(req.user);
    // The service now handles all isolation logic.
    return this.materialService.findOne(businessId, id, branchId);
  }
}
