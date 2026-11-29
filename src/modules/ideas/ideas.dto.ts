import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IdeaLifecycleStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateIdeaDto {
  @ApiProperty()
  @IsString()
  @MinLength(3)
  title!: string;

  @ApiProperty()
  @IsString()
  @MinLength(10)
  problem!: string;

  @ApiProperty()
  @IsString()
  @MinLength(5)
  impact!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  solution?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  beneficiaries?: string;
}

export class UpdateIdeaDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(3)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(10)
  problem?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(5)
  impact?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  solution?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  beneficiaries?: string;
}

export class IdeaResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  problem!: string;

  @ApiProperty()
  impact!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  solution!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  beneficiaries!: string | null;

  @ApiProperty({ enum: IdeaLifecycleStatus })
  status!: IdeaLifecycleStatus;

  @ApiProperty()
  departmentId!: string;

  @ApiProperty()
  departmentName!: string;

  @ApiProperty()
  submitterUserId!: string;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class ListIdeasQueryDto {
  @ApiPropertyOptional({ enum: IdeaLifecycleStatus })
  @IsOptional()
  @IsEnum(IdeaLifecycleStatus)
  status?: IdeaLifecycleStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  q?: string;
}