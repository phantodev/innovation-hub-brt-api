-- CreateEnum
CREATE TYPE "RequirementLayer" AS ENUM ('BUSINESS', 'TECHNICAL');
CREATE TYPE "RequirementCategory" AS ENUM ('FUNCTIONAL', 'NON_FUNCTIONAL', 'BUSINESS_RULE', 'INTEGRATION');
CREATE TYPE "RequirementStatus" AS ENUM ('IDENTIFIED', 'PENDING_CONFIRMATION', 'CONFIRMED', 'CONFLICTING', 'MISSING', 'SUPERSEDED', 'DELIVERED');
CREATE TYPE "RequirementSource" AS ENUM ('MANUAL', 'ERALDINHO');

-- CreateTable
CREATE TABLE "requirements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "idea_id" UUID NOT NULL,
    "idea_module_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "category" "RequirementCategory" NOT NULL,
    "layer" "RequirementLayer" NOT NULL DEFAULT 'BUSINESS',
    "status" "RequirementStatus" NOT NULL DEFAULT 'IDENTIFIED',
    "parent_requirement_id" UUID,
    "architect_complement" TEXT,
    "current_version_id" UUID,
    "source" "RequirementSource" NOT NULL DEFAULT 'MANUAL',
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "requirements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "requirement_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "requirement_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "author_user_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "requirement_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "business_rules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "idea_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "requirement_id" UUID,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "business_rules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "requirements_current_version_id_key" ON "requirements"("current_version_id");
CREATE UNIQUE INDEX "requirements_idea_id_code_key" ON "requirements"("idea_id", "code");
CREATE INDEX "requirements_idea_id_deleted_at_idx" ON "requirements"("idea_id", "deleted_at");
CREATE INDEX "requirements_idea_module_id_deleted_at_idx" ON "requirements"("idea_module_id", "deleted_at");

CREATE UNIQUE INDEX "requirement_versions_requirement_id_version_key" ON "requirement_versions"("requirement_id", "version");
CREATE INDEX "requirement_versions_requirement_id_version_idx" ON "requirement_versions"("requirement_id", "version" DESC);

CREATE UNIQUE INDEX "business_rules_idea_id_code_key" ON "business_rules"("idea_id", "code");
CREATE INDEX "business_rules_idea_id_deleted_at_idx" ON "business_rules"("idea_id", "deleted_at");
CREATE INDEX "business_rules_requirement_id_idx" ON "business_rules"("requirement_id");

-- AddForeignKey
ALTER TABLE "requirements" ADD CONSTRAINT "requirements_idea_id_fkey" FOREIGN KEY ("idea_id") REFERENCES "ideas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "requirements" ADD CONSTRAINT "requirements_idea_module_id_fkey" FOREIGN KEY ("idea_module_id") REFERENCES "idea_modules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "requirements" ADD CONSTRAINT "requirements_parent_requirement_id_fkey" FOREIGN KEY ("parent_requirement_id") REFERENCES "requirements"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "requirements" ADD CONSTRAINT "requirements_current_version_id_fkey" FOREIGN KEY ("current_version_id") REFERENCES "requirement_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "requirement_versions" ADD CONSTRAINT "requirement_versions_requirement_id_fkey" FOREIGN KEY ("requirement_id") REFERENCES "requirements"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "requirement_versions" ADD CONSTRAINT "requirement_versions_author_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "business_rules" ADD CONSTRAINT "business_rules_idea_id_fkey" FOREIGN KEY ("idea_id") REFERENCES "ideas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "business_rules" ADD CONSTRAINT "business_rules_requirement_id_fkey" FOREIGN KEY ("requirement_id") REFERENCES "requirements"("id") ON DELETE SET NULL ON UPDATE CASCADE;