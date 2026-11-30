import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IdeaModuleStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateIdeaModuleDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  name!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  description!: string;

  @ApiPropertyOptional({ enum: IdeaModuleStatus })
  @IsOptional()
  @IsEnum(IdeaModuleStatus)
  status?: IdeaModuleStatus;
}

export class UpdateIdeaModuleDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  description?: string;

  @ApiPropertyOptional({ enum: IdeaModuleStatus })
  @IsOptional()
  @IsEnum(IdeaModuleStatus)
  status?: IdeaModuleStatus;
}

export class DeleteIdeaModuleResultDto {
  @ApiProperty()
  cascadedRequirementsCount!: number;
}

export class IdeaModuleResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  ideaId!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ enum: IdeaModuleStatus })
  status!: IdeaModuleStatus;

  @ApiProperty()
  updatedAt!: string;
}

export class EraldinhoModuleDiscoveryResultDto {
  @ApiProperty({ type: [IdeaModuleResponseDto] })
  created!: IdeaModuleResponseDto[];

  @ApiProperty()
  skippedDuplicates!: number;

  @ApiProperty()
  modelLabel!: string;
}