import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { IdeasModule } from '../ideas/ideas.module';
import { IdeaModulesController } from './idea-modules.controller';
import { IdeaModulesService } from './idea-modules.service';

@Module({
  imports: [AuthModule, IdeasModule],
  controllers: [IdeaModulesController],
  providers: [IdeaModulesService],
})
export class IdeaModulesModule {}