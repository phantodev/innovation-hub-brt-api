import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { IdeasModule } from '../ideas/ideas.module';
import { RequirementsController } from './requirements.controller';
import { RequirementsService } from './requirements.service';

@Module({
  imports: [AuthModule, IdeasModule],
  controllers: [RequirementsController],
  providers: [RequirementsService],
})
export class RequirementsModule {}