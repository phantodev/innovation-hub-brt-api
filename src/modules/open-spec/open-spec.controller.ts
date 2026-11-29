import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth-user.types';
import { CsrfGuard } from '../auth/security/csrf.guard';
import {
  OpenSpecResponseDto,
  OpenSpecSummaryDto,
  OpenSpecV1Dto,
} from './open-spec.dto';
import { OpenSpecService } from './open-spec.service';

@ApiTags('open-spec')
@Controller('ideas/:ideaId')
export class OpenSpecController {
  constructor(private readonly openSpec: OpenSpecService) {}

  @Get('open-spec-summaries')
  @ApiOperation({ summary: 'Resumo Open Spec por módulo' })
  @ApiOkResponse({ type: OpenSpecSummaryDto, isArray: true })
  listSummaries(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
  ): Promise<OpenSpecSummaryDto[]> {
    return this.openSpec.listSummaries(user, ideaId);
  }

  @Get('modules/:moduleId/open-spec')
  @ApiOperation({ summary: 'Open Spec do módulo' })
  @ApiOkResponse({ type: OpenSpecResponseDto })
  get(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Param('moduleId') moduleId: string,
  ): Promise<OpenSpecResponseDto> {
    return this.openSpec.get(user, ideaId, moduleId);
  }

  @Put('modules/:moduleId/open-spec')
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: 'Salvar Open Spec do módulo' })
  @ApiOkResponse({ type: OpenSpecResponseDto })
  put(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Param('moduleId') moduleId: string,
    @Body() body: OpenSpecV1Dto,
  ): Promise<OpenSpecResponseDto> {
    return this.openSpec.put(user, ideaId, moduleId, body);
  }
}