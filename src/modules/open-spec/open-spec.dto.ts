import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

class OpenSpecScenarioDto {
  @ApiProperty()
  @IsString()
  id!: string;

  @ApiProperty()
  @IsString()
  given!: string;

  @ApiProperty()
  @IsString()
  when!: string;

  @ApiProperty()
  @IsString()
  then!: string;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  and?: string[];
}

class OpenSpecRequirementItemDto {
  @ApiProperty()
  @IsString()
  id!: string;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  ordinal!: number;

  @ApiProperty()
  @IsString()
  title!: string;

  @ApiProperty()
  @IsString()
  description!: string;

  @ApiProperty({ type: [OpenSpecScenarioDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OpenSpecScenarioDto)
  scenarios!: OpenSpecScenarioDto[];
}

export class OpenSpecV1Dto {
  @ApiProperty({ enum: [1] })
  @IsIn([1])
  schemaVersion!: 1;

  @ApiProperty()
  @IsString()
  intention!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  scope?: string;

  @ApiProperty({ type: [OpenSpecRequirementItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OpenSpecRequirementItemDto)
  requirements!: OpenSpecRequirementItemDto[];
}

export class OpenSpecCompletenessDto {
  @ApiProperty()
  reqCount!: number;

  @ApiProperty()
  completeReqs!: number;

  @ApiProperty()
  percent!: number;

  @ApiProperty({ enum: ['EMPTY', 'DRAFT', 'IN_PROGRESS', 'READY'] })
  status!: 'EMPTY' | 'DRAFT' | 'IN_PROGRESS' | 'READY';
}

export class OpenSpecResponseDto {
  @ApiProperty({ type: OpenSpecV1Dto })
  openSpec!: OpenSpecV1Dto;

  @ApiProperty({ type: OpenSpecCompletenessDto })
  completeness!: OpenSpecCompletenessDto;

  @ApiProperty()
  anchorRequirementId!: string;
}

export class OpenSpecSummaryDto {
  @ApiProperty()
  moduleId!: string;

  @ApiProperty()
  hasSpec!: boolean;

  @ApiProperty({ type: OpenSpecCompletenessDto })
  completeness!: OpenSpecCompletenessDto;

  @ApiProperty({ required: false })
  anchorRequirementId?: string;
}