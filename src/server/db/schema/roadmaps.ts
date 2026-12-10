import { pgTable, text, integer, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { users } from './users';
import { consultants } from './consultants';

export const MILESTONE_TYPES = [
  'exam',
  'apply',
  'prep',
  'documents',
  'decide',
  'degree',
  'skill',
  'internship',
  'job',
  'pg_prep',
] as const;

export const STUDY_GEOGRAPHIES = ['india', 'abroad', 'hybrid'] as const;
export const POST_DEGREE_TRACKS = [
  'job',
  'pg',
  'govt',
  'research',
  'entrepreneurship',
] as const;

export const consultantPlanInputs = pgTable(
  'consultant_plan_inputs',
  {
    id: text('id').primaryKey(),
    studentId: text('student_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    consultantId: text('consultant_id')
      .notNull()
      .references(() => consultants.id, { onDelete: 'cascade' }),
    targetCareer: text('target_career').notNull(),
    backupCareer: text('backup_career'),
    studyGeography: text('study_geography', { enum: STUDY_GEOGRAPHIES })
      .notNull()
      .default('india'),
    postDegreeTrack: text('post_degree_track', { enum: POST_DEGREE_TRACKS })
      .notNull()
      .default('job'),
    targetExamsJson: text('target_exams_json'), // JSON array: string[]
    skillGapsJson: text('skill_gaps_json'), // JSON array: string[]
    familyConstraints: text('family_constraints'),
    consultantSummary: text('consultant_summary'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('consultant_plan_inputs_student_idx').on(table.studentId),
    index('consultant_plan_inputs_consultant_idx').on(table.consultantId),
    uniqueIndex('consultant_plan_inputs_student_consultant_uidx').on(
      table.studentId,
      table.consultantId
    ),
  ]
);

export const roadmaps = pgTable(
  'roadmaps',
  {
    id: text('id').primaryKey(),
    studentId: text('student_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    consultantId: text('consultant_id')
      .notNull()
      .references(() => consultants.id, { onDelete: 'cascade' }),
    planType: text('plan_type', { enum: ['primary', 'backup'] })
      .notNull()
      .default('primary'),
    horizonYears: integer('horizon_years').notNull().default(10),
    title: text('title'),
    visionSummary: text('vision_summary'),
    intakeSnapshotJson: text('intake_snapshot_json'),
    isPublished: integer('is_published').notNull().default(0), // 0 or 1
    publishedAt: text('published_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('roadmaps_student_idx').on(table.studentId),
    index('roadmaps_consultant_idx').on(table.consultantId),
  ]
);

export const roadmapMilestones = pgTable(
  'roadmap_milestones',
  {
    id: text('id').primaryKey(),
    roadmapId: text('roadmap_id')
      .notNull()
      .references(() => roadmaps.id, { onDelete: 'cascade' }),
    orderIndex: integer('order_index').notNull(),
    yearNumber: integer('year_number').notNull().default(1), // 1..10
    stageLabel: text('stage_label'),
    type: text('type', {
      enum: MILESTONE_TYPES,
    }).notNull(),
    title: text('title').notNull(),
    description: text('description'),
    expectedOutcome: text('expected_outcome'),
    estimatedCostBand: text('estimated_cost_band'),
    deadline: text('deadline').notNull(), // ISO-8601 date string e.g. "2026-03-22"
    status: text('status', { enum: ['pending', 'in_progress', 'completed'] })
      .notNull()
      .default('pending'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('milestones_roadmap_idx').on(table.roadmapId),
    index('milestones_deadline_idx').on(table.deadline),
  ]
);
