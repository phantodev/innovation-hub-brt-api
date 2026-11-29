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
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth-user.types';
import { CsrfGuard } from '../auth/security/csrf.guard';
import {
  CreateIdeaDto,
  IdeaResponseDto,
  ListIdeasQueryDto,
  UpdateIdeaDto,
} from './ideas.dto';
import { IdeasService } from './ideas.service';

@ApiTags('ideas')
@Controller('ideas')
export class IdeasController {
  constructor(private readonly ideas: IdeasService) {}

  @Get()
  @ApiOperation({ summary: 'Listar minhas ideias (não deletadas)' })
  @ApiOkResponse({ type: IdeaResponseDto, isArray: true })
  list(
    @CurrentUser() user: AuthUser,
    @Query() query: ListIdeasQueryDto,
  ): Promise<IdeaResponseDto[]> {
    return this.ideas.list(user, query);
  }

  @Post()
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: 'Criar ideia em DRAFT' })
  @ApiOkResponse({ type: IdeaResponseDto })
  create(
    @CurrentUser() user: AuthUser,
    @Body() body: CreateIdeaDto,
  ): Promise<IdeaResponseDto> {
    return this.ideas.create(user, body);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe da ideia (dono)' })
  @ApiOkResponse({ type: IdeaResponseDto })
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<IdeaResponseDto> {
    return this.ideas.findOne(user, id);
  }

  @Patch(':id')
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: 'Atualizar visão geral (somente DRAFT)' })
  @ApiOkResponse({ type: IdeaResponseDto })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: UpdateIdeaDto,
  ): Promise<IdeaResponseDto> {
    return this.ideas.update(user, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: 'Soft delete da ideia' })
  @ApiNoContentResponse()
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<void> {
    await this.ideas.softDelete(user, id);
  }
}