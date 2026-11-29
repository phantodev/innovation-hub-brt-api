-- AlterEnum UserProfile
ALTER TYPE "UserProfile" ADD VALUE 'PRODUCT_MANAGER';
ALTER TYPE "UserProfile" ADD VALUE 'VICE_PRESIDENCY';

-- CreateEnum
CREATE TYPE "ObservationApprovalLevel" AS ENUM ('NONE', 'OWNER_AND_ARCHITECT', 'OWNER_ARCHITECT_PM', 'OWNER_ARCHITECT_PM_VP');
CREATE TYPE "ObservationStatus" AS ENUM ('EFFECTIVE', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED');
CREATE TYPE "ObservationSlotStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "idea_observations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "idea_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "approval_level" "ObservationApprovalLevel" NOT NULL,
    "status" "ObservationStatus" NOT NULL DEFAULT 'EFFECTIVE',
    "created_by_id" UUID NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "idea_observations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "idea_observation_approval_slots" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "observation_id" UUID NOT NULL,
    "required_profile" "UserProfile" NOT NULL,
    "status" "ObservationSlotStatus" NOT NULL DEFAULT 'PENDING',
    "actor_user_id" UUID,
    "acted_at" TIMESTAMP(3),

    CONSTRAINT "idea_observation_approval_slots_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "idea_observation_approval_slots_observation_id_required_profile_key" ON "idea_observation_approval_slots"("observation_id", "required_profile");
CREATE INDEX "idea_observation_approval_slots_observation_id_idx" ON "idea_observation_approval_slots"("observation_id");
CREATE INDEX "idea_observations_idea_id_deleted_at_created_at_idx" ON "idea_observations"("idea_id", "deleted_at", "created_at" DESC);

ALTER TABLE "idea_observations" ADD CONSTRAINT "idea_observations_idea_id_fkey" FOREIGN KEY ("idea_id") REFERENCES "ideas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "idea_observations" ADD CONSTRAINT "idea_observations_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "idea_observation_approval_slots" ADD CONSTRAINT "idea_observation_approval_slots_observation_id_fkey" FOREIGN KEY ("observation_id") REFERENCES "idea_observations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "idea_observation_approval_slots" ADD CONSTRAINT "idea_observation_approval_slots_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;