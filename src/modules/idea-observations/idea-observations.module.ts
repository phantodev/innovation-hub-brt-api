import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { IdeasModule } from '../ideas/ideas.module';
import { IdeaObservationsController } from './idea-observations.controller';
import { IdeaObservationsService } from './idea-observations.service';

@Module({
  imports: [AuthModule, IdeasModule],
  controllers: [IdeaObservationsController],
  providers: [IdeaObservationsService],
})
export class IdeaObservationsModule {}