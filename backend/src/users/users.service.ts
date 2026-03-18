import { Injectable, NotFoundException, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from './user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UserRole } from '../common/enums';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
  ) {}

  async create(createUserDto: CreateUserDto): Promise<User> {
    try {
      // Validate required fields
      if (!createUserDto.name) throw new BadRequestException('name is required');
      if (!createUserDto.email) throw new BadRequestException('email is required');
      if (!createUserDto.password) throw new BadRequestException('password is required');
      if (!createUserDto.role) throw new BadRequestException('role is required');
      if (!createUserDto.businessId) throw new BadRequestException('businessId is required');

      // Check if email already exists
      const existingUser = await this.usersRepository.findOne({
        where: { email: createUserDto.email },
      });
      if (existingUser) {
        throw new BadRequestException('Email already in use');
      }

      const hashedPassword = await bcrypt.hash(createUserDto.password, 10);
      const user = this.usersRepository.create({
        ...createUserDto,
        password: hashedPassword,
      });
      return await this.usersRepository.save(user);
    } catch (error: any) {
      console.error('[UsersService.create] Error:', error);
      if (error.status === 400) {
        throw error;
      }
      throw new BadRequestException(error.message || 'Failed to create user');
    }
  }

  async findAll(businessId?: string, branchId?: string): Promise<User[]> {
    const query: any = {};
    if (businessId) query.businessId = businessId;
    if (branchId) query.branchId = branchId;
    return this.usersRepository.find({
      where: query,
      relations: ['business'],
    });
  }

  async findByRole(role: UserRole): Promise<User[]> {
    return this.usersRepository.find({
      where: { role },
      relations: ['business'],
    });
  }

  async findByIds(ids: string[]): Promise<User[]> {
    if (!ids || ids.length === 0) {
      return [];
    }
    return this.usersRepository.findByIds(ids);
  }

  async findOne(id: string): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { id },
      relations: ['business'],
    });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    return user;
  }

  async findByEmail(email: string): Promise<User> {
    return this.usersRepository.findOne({
      where: { email },
      relations: ['business'],
    });
  }

  async update(id: string, updateData: Partial<User>): Promise<User> {
    // Hash password if provided
    if (updateData.password) {
      updateData.password = await bcrypt.hash(updateData.password, 10);
    }
    await this.usersRepository.update(id, updateData);
    return this.findOne(id);
  }

  async updateWithHashedPassword(id: string, hashedPassword: string): Promise<User> {
    // Directly set pre-hashed password without re-hashing
    await this.usersRepository.update(id, { password: hashedPassword });
    return this.findOne(id);
  }

  async remove(id: string): Promise<void> {
    const result = await this.usersRepository.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
  }

  // Profile Management Methods
  async updateProfile(id: string, updateData: UpdateProfileDto): Promise<User> {
    const user = await this.findOne(id);
    
    // Only update allowed profile fields
    const allowedFields = ['name', 'email', 'phone', 'profilePicture', 'address', 'city', 'state', 'country', 'bio'];
    const filteredData: Partial<User> = {};
    
    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        filteredData[field] = updateData[field];
      }
    }
    
    await this.usersRepository.update(id, filteredData);
    return this.findOne(id);
  }

  async changePassword(id: string, currentPassword: string, newPassword: string): Promise<{ message: string }> {
    const user = await this.usersRepository.findOne({
      where: { id },
      select: ['id', 'password'],
    });
    
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    
    // Verify current password
    const isPasswordValid = await bcrypt.compare(currentPassword, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    
    // Hash and update new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await this.usersRepository.update(id, { password: hashedPassword });
    
    return { message: 'Password changed successfully' };
  }
}
