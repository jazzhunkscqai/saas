import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Delete,
  UseGuards,
  Request,
  Query,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateProfileDto, ChangePasswordDto } from './dto/update-profile.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums';

@ApiTags('users')
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // Static routes first
  @Post()
  @Roles(UserRole.MASTER_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create new user' })
  create(@Body() createUserDto: CreateUserDto, @Request() req) {
    // Ensure businessId is provided
    if (!createUserDto.businessId && req.user.businessId) {
      createUserDto.businessId = req.user.businessId;
    }
    if (!createUserDto.businessId) {
      throw new BadRequestException('businessId is required');
    }
    return this.usersService.create(createUserDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all users' })
  findAll(@Request() req, @Query('branchId') branchId?: string) {
    // Master admin can only see Super Admin users
    if (req.user.role === UserRole.MASTER_ADMIN) {
      return this.usersService.findByRole(UserRole.SUPER_ADMIN);
    }
    // Super admin can see all users in their business
    if (req.user.role === UserRole.SUPER_ADMIN) {
      return this.usersService.findAll(req.user.businessId, branchId);
    }
    // Branch managers can only see users in their branch
    if (req.user.role === UserRole.BRANCH_MANAGER && req.user.branchId) {
      return this.usersService.findAll(req.user.businessId, req.user.branchId);
    }
    // Other roles (counselor, accounts, logistics) can only see users in their branch
    if (req.user.branchId) {
      return this.usersService.findAll(req.user.businessId, req.user.branchId);
    }
    // Fallback to business-level filtering
    return this.usersService.findAll(req.user.businessId);
  }

  // Dynamic routes after
  @Get(':id')
  @ApiOperation({ summary: 'Get user by ID' })
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.MASTER_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update user' })
  async update(@Param('id') id: string, @Body() updateData: any, @Request() req) {
    const targetUser = await this.usersService.findOne(id);
    // Master Admin can only update Super Admin users
    if (req.user.role === UserRole.MASTER_ADMIN) {
      if (targetUser.role !== UserRole.SUPER_ADMIN) {
        throw new ForbiddenException('Master Admin can only update Super Admin users');
      }
    }
    // Super Admin can only update users in their own business
    if (req.user.role === UserRole.SUPER_ADMIN) {
      if (targetUser.businessId !== req.user.businessId) {
        throw new ForbiddenException('You can only update users in your business');
      }
      // Super Admin cannot update Master Admin users
      if (targetUser.role === UserRole.MASTER_ADMIN) {
        throw new ForbiddenException('You cannot update Master Admin users');
      }
    }
    // Don't allow changing role to master_admin
    if (updateData.role === UserRole.MASTER_ADMIN) {
      throw new ForbiddenException('Cannot assign Master Admin role');
    }
    
    return this.usersService.update(id, updateData);
  }

  @Delete(':id')
  @Roles(UserRole.MASTER_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Delete user' })
  async remove(@Param('id') id: string, @Request() req) {
    const targetUser = await this.usersService.findOne(id);
    
    // Master Admin can only delete Super Admin users
    if (req.user.role === UserRole.MASTER_ADMIN) {
      if (targetUser.role !== UserRole.SUPER_ADMIN) {
        throw new ForbiddenException('Master Admin can only delete Super Admin users');
      }
    }
    
    // Super Admin can only delete users in their own business
    if (req.user.role === UserRole.SUPER_ADMIN) {
      if (targetUser.businessId !== req.user.businessId) {
        throw new ForbiddenException('You can only delete users in your business');
      }
      // Super Admin cannot delete Master Admin users
      if (targetUser.role === UserRole.MASTER_ADMIN) {
        throw new ForbiddenException('You cannot delete Master Admin users');
      }
    }
    
    // Prevent deleting yourself
    if (targetUser.id === req.user.id) {
      throw new ForbiddenException('You cannot delete your own account');
    }
    
    return this.usersService.remove(id);
  }

  // Profile Management Endpoints
  @Get('profile/me')
  @ApiOperation({ summary: 'Get current user profile' })
  getMyProfile(@Request() req) {
    return this.usersService.findOne(req.user.id);
  }

  @Patch('profile/me')
  @ApiOperation({ summary: 'Update current user profile' })
  async updateMyProfile(@Body() updateProfileDto: UpdateProfileDto, @Request() req) {
    // If email is being changed, check if it's already in use
    if (updateProfileDto.email && updateProfileDto.email !== req.user.email) {
      const existingUser = await this.usersService.findByEmail(updateProfileDto.email);
      if (existingUser && existingUser.id !== req.user.id) {
        throw new BadRequestException('Email is already in use');
      }
    }
    
    // Don't allow updating sensitive fields through profile endpoint
    const { ...safeData } = updateProfileDto;
    return this.usersService.updateProfile(req.user.id, safeData);
  }

  @Patch('profile/change-password')
  @ApiOperation({ summary: 'Change current user password' })
  async changePassword(@Body() changePasswordDto: ChangePasswordDto, @Request() req) {
    // Validate passwords match
    if (changePasswordDto.newPassword !== changePasswordDto.confirmPassword) {
      throw new BadRequestException('New password and confirm password do not match');
    }
    
    return this.usersService.changePassword(
      req.user.id,
      changePasswordDto.currentPassword,
      changePasswordDto.newPassword
    );
  }
}
