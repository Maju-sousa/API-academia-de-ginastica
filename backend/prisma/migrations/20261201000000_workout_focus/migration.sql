-- CreateEnum
CREATE TYPE "WorkoutFocus" AS ENUM ('FULL_BODY', 'LOWER', 'UPPER', 'ARMS_CORE');

-- AlterTable
ALTER TABLE "workouts" ADD COLUMN "focus" "WorkoutFocus" NOT NULL DEFAULT 'FULL_BODY';

-- treinos que já existiam recebem o foco pelo título
UPDATE "workouts" SET "focus" = 'LOWER' WHERE "title" ILIKE ANY (ARRAY['%inferior%', '%perna%', '%glúte%', '%posterior%']);
UPDATE "workouts" SET "focus" = 'UPPER' WHERE "title" ILIKE ANY (ARRAY['%superior%', '%peito%', '%costas%', '%ombro%']);
UPDATE "workouts" SET "focus" = 'ARMS_CORE' WHERE "title" ILIKE ANY (ARRAY['%braço%', '%bíceps%', '%tríceps%', '%core%', '%abdômen%']);

-- CreateIndex
CREATE INDEX "workouts_focus_idx" ON "workouts"("focus");
