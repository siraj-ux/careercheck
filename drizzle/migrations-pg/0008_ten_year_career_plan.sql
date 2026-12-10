CREATE TABLE IF NOT EXISTS "consultant_plan_inputs" (
  "id" text PRIMARY KEY NOT NULL,
  "student_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "consultant_id" text NOT NULL REFERENCES "consultants"("id") ON DELETE CASCADE,
  "target_career" text NOT NULL,
  "backup_career" text,
  "study_geography" text NOT NULL DEFAULT 'india',
  "post_degree_track" text NOT NULL DEFAULT 'job',
  "target_exams_json" text,
  "skill_gaps_json" text,
  "family_constraints" text,
  "consultant_summary" text,
  "created_at" text NOT NULL,
  "updated_at" text NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultant_plan_inputs_student_idx" ON "consultant_plan_inputs" ("student_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultant_plan_inputs_consultant_idx" ON "consultant_plan_inputs" ("consultant_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "consultant_plan_inputs_student_consultant_uidx" ON "consultant_plan_inputs" ("student_id", "consultant_id");--> statement-breakpoint
ALTER TABLE "roadmaps" ADD COLUMN IF NOT EXISTS "horizon_years" integer NOT NULL DEFAULT 10;--> statement-breakpoint
ALTER TABLE "roadmaps" ADD COLUMN IF NOT EXISTS "title" text;--> statement-breakpoint
ALTER TABLE "roadmaps" ADD COLUMN IF NOT EXISTS "vision_summary" text;--> statement-breakpoint
ALTER TABLE "roadmaps" ADD COLUMN IF NOT EXISTS "intake_snapshot_json" text;--> statement-breakpoint
ALTER TABLE "roadmap_milestones" ADD COLUMN IF NOT EXISTS "year_number" integer NOT NULL DEFAULT 1;--> statement-breakpoint
ALTER TABLE "roadmap_milestones" ADD COLUMN IF NOT EXISTS "stage_label" text;--> statement-breakpoint
ALTER TABLE "roadmap_milestones" ADD COLUMN IF NOT EXISTS "expected_outcome" text;--> statement-breakpoint
ALTER TABLE "roadmap_milestones" ADD COLUMN IF NOT EXISTS "estimated_cost_band" text;--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'consultant_plan_inputs_geo_check') THEN
    ALTER TABLE "consultant_plan_inputs" ADD CONSTRAINT "consultant_plan_inputs_geo_check" CHECK ("study_geography" IN ('india', 'abroad', 'hybrid'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'consultant_plan_inputs_track_check') THEN
    ALTER TABLE "consultant_plan_inputs" ADD CONSTRAINT "consultant_plan_inputs_track_check" CHECK ("post_degree_track" IN ('job', 'pg', 'govt', 'research', 'entrepreneurship'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'roadmap_milestones_year_check') THEN
    ALTER TABLE "roadmap_milestones" ADD CONSTRAINT "roadmap_milestones_year_check" CHECK ("year_number" >= 1 AND "year_number" <= 10);
  END IF;
END $$;
