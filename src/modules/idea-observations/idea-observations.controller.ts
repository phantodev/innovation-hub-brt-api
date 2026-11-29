import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth-user.types';
import { CsrfGuard } from '../auth/security/csrf.guard';
import {
  CreateIdeaObservationDto,
  IdeaObservationResponseDto,
} from './idea-observations.dto';
import { IdeaObservationsService } from './idea-observations.service';

@ApiTags('idea-observations')
@Controller('ideas/:ideaId/observations')
export class IdeaObservationsController {
  constructor(private readonly observations: IdeaObservationsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar observações da ideia' })
  @ApiOkResponse({ type: IdeaObservationResponseDto, isArray: true })
  list(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
  ): Promise<IdeaObservationResponseDto[]> {
    return this.observations.list(user, ideaId);
  }

  @Post()
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: 'Criar observação' })
  @ApiOkResponse({ type: IdeaObservationResponseDto })
  create(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Body() body: CreateIdeaObservationDto,
  ): Promise<IdeaObservationResponseDto> {
    return this.observations.create(user, ideaId, body);
  }

  @Post(':observationId/approve')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: 'Aprovar observação (irreversível por slot)' })
  @ApiOkResponse({ type: IdeaObservationResponseDto })
  approve(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Param('observationId') observationId: string,
  ): Promise<IdeaObservationResponseDto> {
    return this.observations.approve(user, ideaId, observationId);
  }
}