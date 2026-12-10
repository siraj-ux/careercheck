ALTER TABLE "student_marklists" ADD COLUMN IF NOT EXISTS "marklist_name" text;--> statement-breakpoint
UPDATE "student_marklists" SET "marklist_name" = COALESCE(NULLIF("marklist_name", ''), "file_name") WHERE "marklist_name" IS NULL OR "marklist_name" = '';--> statement-breakpoint
ALTER TABLE "student_marklists" ALTER COLUMN "marklist_name" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "student_marklists" DROP CONSTRAINT IF EXISTS "student_marklists_user_id_unique";
