import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';

import { AuthService } from './auth.service';
import {
  AcceptInviteDto,
  CsrfResultDto,
  LoginDto,
  LoginResultDto,
} from './auth.dto';
import { Public } from './decorators/public.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import type { AuthUser } from './auth-user.types';
import { CookieService } from './cookie.service';
import { CsrfGuard } from './security/csrf.guard';
import { CsrfService } from './security/csrf.service';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly csrfService: CsrfService,
    private readonly cookies: CookieService,
  ) {}

  @Get('csrf')
  @Public()
  @ApiOperation({ summary: 'Emitir token CSRF' })
  @ApiOkResponse({ type: CsrfResultDto })
  csrf(@Res({ passthrough: true }) res: Response): CsrfResultDto {
    return this.csrfService.issueCsrf(res);
  }

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: 'Login com cookie HttpOnly (access JWT + refresh)' })
  @ApiOkResponse({ type: LoginResultDto })
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResultDto> {
    return this.auth.login(body.email, body.password, res);
  }

  @Get('session')
  @ApiOperation({ summary: 'Sessão atual (requer cookie access ou refresh)' })
  @ApiOkResponse({ type: LoginResultDto })
  async session(@CurrentUser() user: AuthUser): Promise<LoginResultDto> {
    return this.auth.sessionFromRequest(user.id);
  }

  @Post('refresh')
  @Public()
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: 'Renovar access a partir do refresh cookie' })
  @ApiOkResponse({ type: LoginResultDto })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResultDto> {
    const refresh = this.cookies.readRefresh(req);
    if (!refresh) {
      throw new UnauthorizedException('UNAUTHORIZED');
    }
    const user = await this.auth.refreshSession(refresh, res);
    return this.auth.sessionFromRequest(user.id);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: 'Encerrar sessão' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    const refresh = this.cookies.readRefresh(req);
    await this.auth.logout(refresh, res);
  }

  @Post('accept-invite')
  @Public()
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: 'Ativar conta pendente e definir senha' })
  @ApiOkResponse({ type: LoginResultDto })
  async acceptInvite(
    @Body() body: AcceptInviteDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResultDto> {
    return this.auth.acceptInvite(body, res);
  }
}