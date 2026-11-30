import { Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth-user.types';
import { CsrfGuard } from '../auth/security/csrf.guard';
import {
  IdeaOverviewReviewDto,
  IdeaOverviewReviewLatestDto,
} from './overview-review.dto';
import { IdeaOverviewReviewService } from './overview-review.service';

@ApiTags('idea-overview-reviews')
@Controller('ideas/:ideaId/overview-reviews')
export class IdeaOverviewReviewController {
  constructor(private readonly reviews: IdeaOverviewReviewService) {}

  @Get('latest')
  @ApiOperation({ summary: 'Última avaliação ERALDINHO da visão geral' })
  @ApiOkResponse({ type: IdeaOverviewReviewLatestDto })
  getLatest(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
  ): Promise<IdeaOverviewReviewLatestDto> {
    return this.reviews.getLatest(user, ideaId);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: 'Solicitar nova avaliação da visão geral (ERALDINHO)' })
  @ApiOkResponse({ type: IdeaOverviewReviewDto })
  create(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
  ): Promise<IdeaOverviewReviewDto> {
    return this.reviews.createReview(user, ideaId);
  }

  @Post('apply-suggested-overview')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @ApiOperation({
    summary: 'Aplicar reorganização sugerida do ERALDINHO na visão geral da ideia',
  })
  @ApiOkResponse({ type: IdeaOverviewReviewLatestDto })
  applySuggestedOverview(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
  ): Promise<IdeaOverviewReviewLatestDto> {
    return this.reviews.applySuggestedOverview(user, ideaId);
  }
}