import { Module } from '@nestjs/common';

import { PrismaModule } from '../../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { IdeasModule } from '../ideas/ideas.module';
import { OpenSpecController } from './open-spec.controller';
import { OpenSpecService } from './open-spec.service';

@Module({
  imports: [AuthModule, PrismaModule, IdeasModule],
  controllers: [OpenSpecController],
  providers: [OpenSpecService],
})
export class OpenSpecModule {}