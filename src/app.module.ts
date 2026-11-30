import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { AuthModule } from './modules/auth/auth.module';
import { DepartmentsModule } from './modules/departments/departments.module';
import { BusinessRulesModule } from './modules/business-rules/business-rules.module';
import { IdeaOverviewReviewModule } from './modules/idea-overview-reviews/overview-review.module';
import { IdeaModulesModule } from './modules/idea-modules/idea-modules.module';
import { IdeaObservationsModule } from './modules/idea-observations/idea-observations.module';
import { IdeasModule } from './modules/ideas/ideas.module';
import { OpenSpecModule } from './modules/open-spec/open-spec.module';
import { RequirementsModule } from './modules/requirements/requirements.module';
import { UsersModule } from './modules/users/users.module';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    HealthModule,
    AuthModule,
    DepartmentsModule,
    IdeasModule,
    IdeaModulesModule,
    IdeaOverviewReviewModule,
    IdeaObservationsModule,
    RequirementsModule,
    OpenSpecModule,
    BusinessRulesModule,
    UsersModule,
  ],
})
export class AppModule {}