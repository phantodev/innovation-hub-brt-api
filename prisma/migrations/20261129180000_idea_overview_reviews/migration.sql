-- CreateEnum
CREATE TYPE "EraldinhoOverviewVerdict" AS ENUM ('APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "idea_overview_reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "idea_id" UUID NOT NULL,
    "overall_score" INTEGER NOT NULL,
    "verdict" "EraldinhoOverviewVerdict" NOT NULL,
    "fields" JSONB NOT NULL,
    "summary" TEXT NOT NULL,
    "overview_fingerprint" TEXT NOT NULL,
    "prompt_version" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idea_overview_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idea_overview_reviews_idea_id_created_at_idx" ON "idea_overview_reviews"("idea_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "idea_overview_reviews" ADD CONSTRAINT "idea_overview_reviews_idea_id_fkey" FOREIGN KEY ("idea_id") REFERENCES "ideas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "idea_overview_reviews" ADD CONSTRAINT "idea_overview_reviews_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;