ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "place" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "registering_as" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "education_level" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "current_class" integer;--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_registering_as_check') THEN
    ALTER TABLE "users" ADD CONSTRAINT "users_registering_as_check" CHECK ("registering_as" IS NULL OR "registering_as" IN ('student', 'parent'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_education_level_check') THEN
    ALTER TABLE "users" ADD CONSTRAINT "users_education_level_check" CHECK ("education_level" IS NULL OR "education_level" IN ('School', 'UG'));
  END IF;
END $$;
