import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ObservationApprovalLevel, ObservationStatus, UserProfile } from '@prisma/client';
import {
  ArrayUnique,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

import { APPROVER_SWITCH_PROFILES } from './idea-observations.levels';

export class CreateIdeaObservationDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  title!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  description!: string;

  @ApiPropertyOptional({ enum: ObservationApprovalLevel })
  @IsOptional()
  @IsEnum(ObservationApprovalLevel)
  approvalLevel?: ObservationApprovalLevel;

  @ApiPropertyOptional({
    enum: APPROVER_SWITCH_PROFILES,
    isArray: true,
    description: 'Perfis que devem aprovar; vazio = sem aprovação',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsEnum(UserProfile, { each: true })
  requiredProfiles?: UserProfile[];
}

export class ObservationApprovalSlotDto {
  @ApiProperty({ enum: UserProfile })
  requiredProfile!: UserProfile;

  @ApiProperty({ enum: ['PENDING', 'APPROVED', 'REJECTED'] })
  status!: string;

  @ApiProperty({ required: false, nullable: true })
  actorDisplayName!: string | null;

  @ApiProperty({ required: false, nullable: true })
  actedAt!: string | null;
}

export class IdeaObservationResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  ideaId!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ enum: ObservationApprovalLevel })
  approvalLevel!: ObservationApprovalLevel;

  @ApiProperty({ enum: ObservationStatus })
  status!: ObservationStatus;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  createdByUserId!: string;

  @ApiProperty({ type: ObservationApprovalSlotDto, isArray: true })
  approvalSlots!: ObservationApprovalSlotDto[];
}