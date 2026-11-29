import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class CreateBusinessRuleDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  code?: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  description!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  requirementId?: string;
}

export class UpdateBusinessRuleDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  requirementId?: string | null;
}

export class BusinessRuleResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  ideaId!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  description!: string;

  @ApiPropertyOptional()
  requirementId?: string | null;

  @ApiProperty()
  updatedAt!: string;
}