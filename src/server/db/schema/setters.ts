import { pgTable, text, index } from 'drizzle-orm/pg-core';
import { users } from './users';
import { testSessions } from './tests';

export const LEAD_STAGES = [
  'new_lead',
  'contacted',
  'assessment_scheduled',
  'assessment_in_progress',
  'assessment_completed',
  'consultant_assigned',
  'session_scheduled',
  'converted',
  'dropped',
] as const;

export type LeadStage = (typeof LEAD_STAGES)[number];

export const LEAD_PRIORITY_TIERS = ['high', 'medium', 'standard'] as const;
export type LeadPriorityTier = (typeof LEAD_PRIORITY_TIERS)[number];

export const ASSESSMENT_MODES = ['guided', 'self_paced', 'assisted_call'] as const;
export type AssessmentMode = (typeof ASSESSMENT_MODES)[number];

export const ASSESSMENT_SCHEDULE_STATUSES = [
  'scheduled',
  'in_progress',
  'completed',
  'rescheduled',
  'cancelled',
  'missed',
] as const;
export type AssessmentScheduleStatus = (typeof ASSESSMENT_SCHEDULE_STATUSES)[number];

export const SUPPORT_CATEGORIES = [
  'onboarding_help',
  'section_guidance',
  'technical_issue',
  'motivation_checkin',
  'completion_followup',
  'guidance',
] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export const SUPPORT_LOG_STATUSES = ['open', 'in_progress', 'resolved'] as const;
export type SupportLogStatus = (typeof SUPPORT_LOG_STATUSES)[number];

export const leadTracking = pgTable(
  'lead_tracking',
  {
    id: text('id').primaryKey(),
    studentId: text('student_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    setterId: text('setter_id').references(() => users.id, { onDelete: 'set null' }),
    stage: text('stage', { enum: LEAD_STAGES }).notNull().default('new_lead'),
    priorityOverride: text('priority_override', { enum: LEAD_PRIORITY_TIERS }),
    lastContactedAt: text('last_contacted_at'),
    nextFollowUpAt: text('next_follow_up_at'),
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('lead_tracking_student_idx').on(table.studentId),
    index('lead_tracking_setter_idx').on(table.setterId),
    index('lead_tracking_stage_idx').on(table.stage),
  ]
);

export const assessmentSchedules = pgTable(
  'assessment_schedules',
  {
    id: text('id').primaryKey(),
    studentId: text('student_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    setterId: text('setter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    scheduledAt: text('scheduled_at').notNull(), // ISO-8601 UTC
    mode: text('mode', { enum: ASSESSMENT_MODES }).notNull().default('guided'),
    status: text('status', { enum: ASSESSMENT_SCHEDULE_STATUSES }).notNull().default('scheduled'),
    meetingOrSupportLink: text('meeting_or_support_link'),
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('assessment_schedules_student_idx').on(table.studentId),
    index('assessment_schedules_setter_idx').on(table.setterId),
    index('assessment_schedules_status_idx').on(table.status),
    index('assessment_schedules_scheduled_idx').on(table.scheduledAt),
  ]
);

export const assessmentSupportLogs = pgTable(
  'assessment_support_logs',
  {
    id: text('id').primaryKey(),
    studentId: text('student_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    setterId: text('setter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sessionId: text('session_id').references(() => testSessions.id, { onDelete: 'set null' }),
    category: text('category', { enum: SUPPORT_CATEGORIES }).notNull().default('guidance'),
    status: text('status', { enum: SUPPORT_LOG_STATUSES }).notNull().default('open'),
    summary: text('summary').notNull(),
    actionTaken: text('action_taken'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('assessment_support_student_idx').on(table.studentId),
    index('assessment_support_setter_idx').on(table.setterId),
    index('assessment_support_status_idx').on(table.status),
  ]
);
