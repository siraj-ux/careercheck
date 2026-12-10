ALTER TABLE "student_profiles" ADD COLUMN IF NOT EXISTS "academic_completed" integer;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN IF NOT EXISTS "term_marks_type" text;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN IF NOT EXISTS "term_marks_json" text;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN IF NOT EXISTS "marklist_file_name" text;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN IF NOT EXISTS "marklist_mime_type" text;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN IF NOT EXISTS "marklist_size_bytes" integer;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN IF NOT EXISTS "marklist_uploaded_at" text;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "student_marklists" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE CASCADE,
  "file_name" text NOT NULL,
  "mime_type" text NOT NULL,
  "size_bytes" integer NOT NULL,
  "content_base64" text NOT NULL,
  "created_at" text NOT NULL,
  "updated_at" text NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "student_marklists_user_idx" ON "student_marklists" ("user_id");--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'student_profiles_academic_completed_check') THEN
    ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_academic_completed_check" CHECK ("academic_completed" IS NULL OR "academic_completed" IN (0, 1));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'student_profiles_term_marks_type_check') THEN
    ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_term_marks_type_check" CHECK ("term_marks_type" IS NULL OR "term_marks_type" IN ('class', 'semester', 'year'));
  END IF;
END $$;
