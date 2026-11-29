import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { IdeasModule } from '../ideas/ideas.module';
import { BusinessRulesController } from './business-rules.controller';
import { BusinessRulesService } from './business-rules.service';

@Module({
  imports: [AuthModule, IdeasModule],
  controllers: [BusinessRulesController],
  providers: [BusinessRulesService],
})
export class BusinessRulesModule {}