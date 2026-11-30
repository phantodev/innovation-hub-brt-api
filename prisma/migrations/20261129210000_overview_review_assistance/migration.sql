CREATE TYPE "EraldinhoOverviewAssistanceMode" AS ENUM ('NEEDS_MORE_DETAIL', 'REALIGN_SUGGESTED', 'EVALUATION_ONLY');

ALTER TABLE "idea_overview_reviews"
ADD COLUMN "assistance_mode" "EraldinhoOverviewAssistanceMode" NOT NULL DEFAULT 'EVALUATION_ONLY',
ADD COLUMN "suggested_overview" JSONB;