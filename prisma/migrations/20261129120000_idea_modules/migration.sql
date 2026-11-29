-- CreateEnum
CREATE TYPE "IdeaModuleStatus" AS ENUM ('IN_DISCOVERY', 'IN_SCOPE', 'VALIDATED', 'ON_HOLD');

-- CreateTable
CREATE TABLE "idea_modules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "idea_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "IdeaModuleStatus" NOT NULL DEFAULT 'IN_DISCOVERY',
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "idea_modules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idea_modules_idea_id_deleted_at_idx" ON "idea_modules"("idea_id", "deleted_at");

-- AddForeignKey
ALTER TABLE "idea_modules" ADD CONSTRAINT "idea_modules_idea_id_fkey" FOREIGN KEY ("idea_id") REFERENCES "ideas"("id") ON DELETE CASCADE ON UPDATE CASCADE;