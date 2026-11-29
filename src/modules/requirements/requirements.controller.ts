import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth-user.types';
import { CsrfGuard } from '../auth/security/csrf.guard';
import {
  CreateRequirementDto,
  RequirementResponseDto,
  RequirementVersionResponseDto,
  UpdateArchitectObservationsDto,
  UpdateRequirementContentDto,
  UpdateRequirementDto,
} from './requirements.dto';
import { RequirementsService } from './requirements.service';

@ApiTags('requirements')
@Controller('ideas/:ideaId/requirements')
export class RequirementsController {
  constructor(private readonly requirements: RequirementsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar requisitos da ideia' })
  @ApiOkResponse({ type: RequirementResponseDto, isArray: true })
  list(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
  ): Promise<RequirementResponseDto[]> {
    return this.requirements.list(user, ideaId);
  }

  @Post()
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: 'Criar requisito (BUSINESS)' })
  @ApiOkResponse({ type: RequirementResponseDto })
  create(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Body() body: CreateRequirementDto,
  ): Promise<RequirementResponseDto> {
    return this.requirements.create(user, ideaId, body);
  }

  @Get(':requirementId/versions')
  @ApiOkResponse({ type: RequirementVersionResponseDto, isArray: true })
  listVersions(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Param('requirementId') requirementId: string,
  ): Promise<RequirementVersionResponseDto[]> {
    return this.requirements.listVersions(user, ideaId, requirementId);
  }

  @Get(':requirementId')
  @ApiOkResponse({ type: RequirementResponseDto })
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Param('requirementId') requirementId: string,
  ): Promise<RequirementResponseDto> {
    return this.requirements.findOne(user, ideaId, requirementId);
  }

  @Patch(':requirementId')
  @UseGuards(CsrfGuard)
  @ApiOkResponse({ type: RequirementResponseDto })
  update(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Param('requirementId') requirementId: string,
    @Body() body: UpdateRequirementDto,
  ): Promise<RequirementResponseDto> {
    return this.requirements.updateMetadata(user, ideaId, requirementId, body);
  }

  @Patch(':requirementId/content')
  @UseGuards(CsrfGuard)
  @ApiOkResponse({ type: RequirementResponseDto })
  updateContent(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Param('requirementId') requirementId: string,
    @Body() body: UpdateRequirementContentDto,
  ): Promise<RequirementResponseDto> {
    return this.requirements.updateContent(user, ideaId, requirementId, body);
  }

  @Patch(':requirementId/observations')
  @UseGuards(CsrfGuard)
  @ApiOkResponse({ type: RequirementResponseDto })
  updateObservations(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Param('requirementId') requirementId: string,
    @Body() body: UpdateArchitectObservationsDto,
  ): Promise<RequirementResponseDto> {
    return this.requirements.updateObservations(user, ideaId, requirementId, body);
  }

  @Delete(':requirementId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(CsrfGuard)
  @ApiNoContentResponse()
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Param('requirementId') requirementId: string,
  ): Promise<void> {
    await this.requirements.softDelete(user, ideaId, requirementId);
  }
}