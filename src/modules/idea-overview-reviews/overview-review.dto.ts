import { EraldinhoOverviewAssistanceMode, EraldinhoOverviewVerdict } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SuggestedOverviewDto {
  @ApiProperty()
  problem!: string;

  @ApiProperty()
  impact!: string;

  @ApiProperty()
  solution!: string;

  @ApiProperty()
  beneficiaries!: string;
}

export class OverviewReviewFieldDto {
  @ApiProperty({ enum: ['problem', 'impact', 'solution', 'beneficiaries'] })
  key!: 'problem' | 'impact' | 'solution' | 'beneficiaries';

  @ApiProperty()
  score!: number;

  @ApiProperty()
  feedback!: string;

  @ApiPropertyOptional()
  example?: string;
}

export class IdeaOverviewReviewDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  ideaId!: string;

  @ApiProperty()
  overallScore!: number;

  @ApiProperty({ enum: EraldinhoOverviewVerdict })
  verdict!: EraldinhoOverviewVerdict;

  @ApiProperty({ type: [OverviewReviewFieldDto] })
  fields!: OverviewReviewFieldDto[];

  @ApiProperty()
  summary!: string;

  @ApiProperty({ enum: EraldinhoOverviewAssistanceMode })
  assistanceMode!: EraldinhoOverviewAssistanceMode;

  @ApiPropertyOptional({ type: SuggestedOverviewDto, nullable: true })
  suggestedOverview!: SuggestedOverviewDto | null;

  @ApiProperty()
  canApplySuggestedOverview!: boolean;

  @ApiProperty()
  overviewFingerprint!: string;

  @ApiProperty()
  evaluatedAt!: string;

  @ApiProperty()
  modelLabel!: string;

  @ApiProperty()
  isStale!: boolean;

  @ApiProperty()
  isApprovedForModules!: boolean;
}

export class IdeaOverviewReviewLatestDto {
  @ApiPropertyOptional({ type: IdeaOverviewReviewDto, nullable: true })
  review!: IdeaOverviewReviewDto | null;

  @ApiProperty()
  isStale!: boolean;

  @ApiProperty()
  isApprovedForModules!: boolean;
}