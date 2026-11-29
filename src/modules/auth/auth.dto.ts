import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserProfile } from '@prisma/client';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class CsrfResultDto {
  @ApiProperty()
  csrfToken!: string;
}

export class LoginDto {
  @ApiProperty({ example: 'admin@brt.local' })
  @IsEmail()
  email!: string;

  @ApiProperty()
  @IsString()
  @MinLength(8)
  password!: string;
}

export class AuthSessionUserDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  email!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  name!: string | null;

  @ApiProperty({ enum: UserProfile })
  profile!: UserProfile;
}

export class LoginResultDto {
  @ApiProperty({ type: AuthSessionUserDto })
  user!: AuthSessionUserDto;
}

export class AcceptInviteDto {
  @ApiProperty()
  @IsString()
  @MinLength(32)
  token!: string;

  @ApiProperty()
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiPropertyOptional()
  @IsString()
  @MinLength(1)
  name?: string;
}