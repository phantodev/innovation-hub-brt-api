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
import { ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth-user.types';
import { CsrfGuard } from '../auth/security/csrf.guard';
import { BusinessRulesService } from './business-rules.service';
import {
  BusinessRuleResponseDto,
  CreateBusinessRuleDto,
  UpdateBusinessRuleDto,
} from './business-rules.dto';

@ApiTags('business-rules')
@Controller('ideas/:ideaId/business-rules')
export class BusinessRulesController {
  constructor(private readonly businessRules: BusinessRulesService) {}

  @Get()
  @ApiOkResponse({ type: BusinessRuleResponseDto, isArray: true })
  list(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
  ): Promise<BusinessRuleResponseDto[]> {
    return this.businessRules.list(user, ideaId);
  }

  @Post()
  @UseGuards(CsrfGuard)
  @ApiOkResponse({ type: BusinessRuleResponseDto })
  create(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Body() body: CreateBusinessRuleDto,
  ): Promise<BusinessRuleResponseDto> {
    return this.businessRules.create(user, ideaId, body);
  }

  @Get(':ruleId')
  @ApiOkResponse({ type: BusinessRuleResponseDto })
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Param('ruleId') ruleId: string,
  ): Promise<BusinessRuleResponseDto> {
    return this.businessRules.findOne(user, ideaId, ruleId);
  }

  @Patch(':ruleId')
  @UseGuards(CsrfGuard)
  @ApiOkResponse({ type: BusinessRuleResponseDto })
  update(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Param('ruleId') ruleId: string,
    @Body() body: UpdateBusinessRuleDto,
  ): Promise<BusinessRuleResponseDto> {
    return this.businessRules.update(user, ideaId, ruleId, body);
  }

  @Delete(':ruleId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(CsrfGuard)
  @ApiNoContentResponse()
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('ideaId') ideaId: string,
    @Param('ruleId') ruleId: string,
  ): Promise<void> {
    await this.businessRules.softDelete(user, ideaId, ruleId);
  }
}