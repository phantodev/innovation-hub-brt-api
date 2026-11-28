import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserProfile, UserStatus } from '@prisma/client';
import { IsEmail, IsEnum, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class CreateInviteDto {
  @ApiProperty()
  @IsEmail()
  email!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @ApiProperty({ enum: UserProfile })
  @IsEnum(UserProfile)
  profile!: UserProfile;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  departmentId!: string;
}

export class CreateInviteResultDto {
  @ApiProperty()
  userId!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty({ description: 'Link completo para copiar no admin (sem SMTP)' })
  inviteLink!: string;

  @ApiProperty()
  expiresAt!: string;
}

export class UserListItemDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  email!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  name!: string | null;

  @ApiProperty({ enum: UserProfile })
  profile!: UserProfile;

  @ApiProperty({ enum: UserStatus })
  status!: UserStatus;

  @ApiProperty()
  departmentId!: string;
}