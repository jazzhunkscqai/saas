import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsNumber } from 'class-validator';

export class IssueMaterialDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  materialName: string;

  @ApiProperty()
  @IsNumber()
  quantity: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  remarks?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  studentId: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  issuedBy?: string;
}
