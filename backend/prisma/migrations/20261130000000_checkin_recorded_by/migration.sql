-- AlterTable
ALTER TABLE "check_ins" ADD COLUMN "recorded_by_id" UUID;

-- AddForeignKey
ALTER TABLE "check_ins" ADD CONSTRAINT "check_ins_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
