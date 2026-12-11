CREATE TABLE IF NOT EXISTS "lead_tracking" (
  "id" text PRIMARY KEY NOT NULL,
  "student_id" text NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE CASCADE,
  "setter_id" text REFERENCES "users"("id") ON DELETE SET NULL,
  "stage" text NOT NULL DEFAULT 'new_lead',
  "priority_override" text,
  "last_contacted_at" text,
  "next_follow_up_at" text,
  "notes" text,
  "created_at" text NOT NULL,
  "updated_at" text NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "lead_tracking_student_idx" ON "lead_tracking" ("student_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "lead_tracking_setter_idx" ON "lead_tracking" ("setter_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "lead_tracking_stage_idx" ON "lead_tracking" ("stage");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "assessment_schedules" (
  "id" text PRIMARY KEY NOT NULL,
  "student_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "setter_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "scheduled_at" text NOT NULL,
  "mode" text NOT NULL DEFAULT 'guided',
  "status" text NOT NULL DEFAULT 'scheduled',
  "meeting_or_support_link" text,
  "notes" text,
  "created_at" text NOT NULL,
  "updated_at" text NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "assessment_schedules_student_idx" ON "assessment_schedules" ("student_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "assessment_schedules_setter_idx" ON "assessment_schedules" ("setter_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "assessment_schedules_status_idx" ON "assessment_schedules" ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "assessment_schedules_scheduled_idx" ON "assessment_schedules" ("scheduled_at");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "assessment_support_logs" (
  "id" text PRIMARY KEY NOT NULL,
  "student_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "setter_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "session_id" text REFERENCES "test_sessions"("id") ON DELETE SET NULL,
  "category" text NOT NULL DEFAULT 'guidance',
  "status" text NOT NULL DEFAULT 'open',
  "summary" text NOT NULL,
  "action_taken" text,
  "created_at" text NOT NULL,
  "updated_at" text NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "assessment_support_student_idx" ON "assessment_support_logs" ("student_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "assessment_support_setter_idx" ON "assessment_support_logs" ("setter_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "assessment_support_status_idx" ON "assessment_support_logs" ("status");--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lead_tracking_stage_check') THEN
    ALTER TABLE "lead_tracking" ADD CONSTRAINT "lead_tracking_stage_check" CHECK ("stage" IN ('new_lead', 'contacted', 'assessment_scheduled', 'assessment_in_progress', 'assessment_completed', 'consultant_assigned', 'session_scheduled', 'converted', 'dropped'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lead_tracking_priority_check') THEN
    ALTER TABLE "lead_tracking" ADD CONSTRAINT "lead_tracking_priority_check" CHECK ("priority_override" IS NULL OR "priority_override" IN ('high', 'medium', 'standard'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'assessment_schedules_mode_check') THEN
    ALTER TABLE "assessment_schedules" ADD CONSTRAINT "assessment_schedules_mode_check" CHECK ("mode" IN ('guided', 'self_paced', 'assisted_call'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'assessment_schedules_status_check') THEN
    ALTER TABLE "assessment_schedules" ADD CONSTRAINT "assessment_schedules_status_check" CHECK ("status" IN ('scheduled', 'in_progress', 'completed', 'rescheduled', 'cancelled', 'missed'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'assessment_support_category_check') THEN
    ALTER TABLE "assessment_support_logs" ADD CONSTRAINT "assessment_support_category_check" CHECK ("category" IN ('onboarding_help', 'section_guidance', 'technical_issue', 'motivation_checkin', 'completion_followup', 'guidance'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'assessment_support_status_check') THEN
    ALTER TABLE "assessment_support_logs" ADD CONSTRAINT "assessment_support_status_check" CHECK ("status" IN ('open', 'in_progress', 'resolved'));
  END IF;
END $$;