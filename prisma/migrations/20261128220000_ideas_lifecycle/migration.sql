-- CreateEnum
CREATE TYPE "IdeaLifecycleStatus" AS ENUM ('DRAFT', 'PROTOTYPED', 'IN_DEVELOPMENT', 'WAITING_ADJUSTMENTS', 'PUBLISHED', 'DELIVERED');

-- CreateTable
CREATE TABLE "ideas" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "title" TEXT NOT NULL,
    "problem" TEXT NOT NULL,
    "impact" TEXT NOT NULL,
    "solution" TEXT,
    "beneficiaries" TEXT,
    "status" "IdeaLifecycleStatus" NOT NULL DEFAULT 'DRAFT',
    "department_id" UUID NOT NULL,
    "submitter_user_id" UUID NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ideas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idea_audit_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "idea_id" UUID NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "diff" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idea_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ideas_submitter_user_id_deleted_at_idx" ON "ideas"("submitter_user_id", "deleted_at");

-- CreateIndex
CREATE INDEX "ideas_status_idx" ON "ideas"("status");

-- CreateIndex
CREATE INDEX "idea_audit_events_idea_id_created_at_idx" ON "idea_audit_events"("idea_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "ideas" ADD CONSTRAINT "ideas_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ideas" ADD CONSTRAINT "ideas_submitter_user_id_fkey" FOREIGN KEY ("submitter_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "idea_audit_events" ADD CONSTRAINT "idea_audit_events_idea_id_fkey" FOREIGN KEY ("idea_id") REFERENCES "ideas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "idea_audit_events" ADD CONSTRAINT "idea_audit_events_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;