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
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth-user.types';
import { CsrfGuard } from '../auth/security/csrf.guard';
import {
  CreateIdeaModuleDto,
  DeleteIdeaModuleResultDto,
  IdeaModuleResponseDto,
  UpdateIdeaModuleDto,
} from './idea-modules.dto';
import { IdeaModulesService } from './idea-modules.service';

@ApiTags('idea-modules')
@Controller('ideas/:ideaId/modules')
export class IdeaModulesController {
  constructor(private readonly modules: IdeaModulesService) {}

  @Get()
  @ApiOperation({ summary: 'Listar módulos da ideia (dono)' })
  @ApiOkResponse({ type: IdeaModuleResponseDto, isArray: true })
  list(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
  ): Promise<IdeaModuleResponseDto[]> {
    return this.modules.list(user, ideaId);
  }

  @Post()
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: 'Criar módulo' })
  @ApiOkResponse({ type: IdeaModuleResponseDto })
  create(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Body() body: CreateIdeaModuleDto,
  ): Promise<IdeaModuleResponseDto> {
    return this.modules.create(user, ideaId, body);
  }

  @Get(':moduleId')
  @ApiOperation({ summary: 'Detalhe do módulo' })
  @ApiOkResponse({ type: IdeaModuleResponseDto })
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Param('moduleId') moduleId: string,
  ): Promise<IdeaModuleResponseDto> {
    return this.modules.findOne(user, ideaId, moduleId);
  }

  @Patch(':moduleId')
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: 'Atualizar módulo' })
  @ApiOkResponse({ type: IdeaModuleResponseDto })
  update(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Param('moduleId') moduleId: string,
    @Body() body: UpdateIdeaModuleDto,
  ): Promise<IdeaModuleResponseDto> {
    return this.modules.update(user, ideaId, moduleId, body);
  }

  @Delete(':moduleId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: 'Soft delete do módulo' })
  @ApiOkResponse({ type: DeleteIdeaModuleResultDto })
  remove(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Param('moduleId') moduleId: string,
  ): Promise<DeleteIdeaModuleResultDto> {
    return this.modules.softDelete(user, ideaId, moduleId);
  }
}