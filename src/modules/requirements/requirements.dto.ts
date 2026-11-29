import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  RequirementCategory,
  RequirementLayer,
  RequirementStatus,
} from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class CreateRequirementDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  code?: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  title!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  summary!: string;

  @ApiProperty()
  @IsUUID()
  ideaModuleId!: string;

  @ApiProperty({ enum: RequirementCategory })
  @IsEnum(RequirementCategory)
  category!: RequirementCategory;

  @ApiPropertyOptional({ enum: RequirementStatus })
  @IsOptional()
  @IsEnum(RequirementStatus)
  status?: RequirementStatus;

  @ApiPropertyOptional({ enum: RequirementLayer })
  @IsOptional()
  @IsEnum(RequirementLayer)
  layer?: RequirementLayer;
}

export class UpdateRequirementDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  summary?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  ideaModuleId?: string;

  @ApiPropertyOptional({ enum: RequirementCategory })
  @IsOptional()
  @IsEnum(RequirementCategory)
  category?: RequirementCategory;

  @ApiPropertyOptional({ enum: RequirementStatus })
  @IsOptional()
  @IsEnum(RequirementStatus)
  status?: RequirementStatus;
}

export class UpdateRequirementContentDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  content!: string;
}

export class UpdateArchitectObservationsDto {
  @ApiProperty()
  @IsString()
  architectComplement!: string;
}

export class RequirementVersionResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  requirementId!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty()
  content!: string;

  @ApiProperty()
  authorUserId!: string;

  @ApiProperty()
  createdAt!: string;
}

export class RequirementResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  ideaId!: string;

  @ApiProperty()
  ideaModuleId!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  summary!: string;

  @ApiProperty({ enum: RequirementCategory })
  category!: RequirementCategory;

  @ApiProperty({ enum: RequirementLayer })
  layer!: RequirementLayer;

  @ApiProperty({ enum: RequirementStatus })
  status!: RequirementStatus;

  @ApiPropertyOptional()
  architectComplement?: string | null;

  @ApiProperty()
  currentVersionId!: string;

  @ApiProperty()
  updatedAt!: string;

  @ApiPropertyOptional({ type: RequirementVersionResponseDto })
  currentVersion?: RequirementVersionResponseDto;
}