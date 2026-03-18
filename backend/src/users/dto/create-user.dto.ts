import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsNotEmpty, IsOptional, MinLength } from 'class-validator';
import { UserRole } from '../../common/enums';

export class CreateUserDto {
  @ApiProperty({ example: 'John Doe' })
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'john@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: 'password123' })
  @IsNotEmpty()
  @MinLength(6)
  password: string;

  @ApiProperty({ example: '+1234567890', required: false })
  @IsOptional()
  phone?: string;

  @ApiProperty({ enum: UserRole, example: UserRole.COUNSELOR })
  @IsEnum(UserRole)
  role: UserRole;

  @ApiProperty({ example: 'uuid', required: false })
  @IsOptional()
  businessId?: string;

  @ApiProperty({ example: 'uuid', required: false })
  @IsOptional()
  branchId?: string;
}
