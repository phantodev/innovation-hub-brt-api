import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserProfile } from '@prisma/client';

import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/security/roles.guard';
import { CreateInviteDto, CreateInviteResultDto, UserListItemDto } from './users.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@Controller('users')
@UseGuards(RolesGuard)
@Roles(UserProfile.ADMIN)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Listar usuários (admin)' })
  @ApiOkResponse({ type: UserListItemDto, isArray: true })
  list(): Promise<UserListItemDto[]> {
    return this.users.listUsers();
  }

  @Post('invites')
  @ApiOperation({
    summary: 'Criar usuário pendente e link de convite (sem e-mail)',
  })
  @ApiCreatedResponse({ type: CreateInviteResultDto })
  async createInvite(@Body() body: CreateInviteDto): Promise<CreateInviteResultDto> {
    const result = await this.users.createInvite(body);
    return {
      userId: result.userId,
      email: result.email,
      inviteLink: result.inviteLink,
      expiresAt: result.expiresAt.toISOString(),
    };
  }
}