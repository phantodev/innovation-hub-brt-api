import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { IdeasAuditService } from './ideas-audit.service';
import { IdeasController } from './ideas.controller';
import { IdeasService } from './ideas.service';

@Module({
  imports: [AuthModule],
  controllers: [IdeasController],
  providers: [IdeasService, IdeasAuditService],
  exports: [IdeasService, IdeasAuditService],
})
export class IdeasModule {}