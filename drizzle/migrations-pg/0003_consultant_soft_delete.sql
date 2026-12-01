ALTER TABLE "consultants" ADD COLUMN IF NOT EXISTS "deleted_at" text;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultants_deleted_idx" ON "consultants" USING btree ("deleted_at");
