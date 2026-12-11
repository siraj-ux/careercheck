import { z } from 'zod';
import {
  LEAD_STAGES,
  LEAD_PRIORITY_TIERS,
  ASSESSMENT_MODES,
  ASSESSMENT_SCHEDULE_STATUSES,
  SUPPORT_CATEGORIES,
  SUPPORT_LOG_STATUSES,
  LeadStage,
  LeadPriorityTier,
  AssessmentMode,
  AssessmentScheduleStatus,
  SupportCategory,
  SupportLogStatus,
} from '@/server/db/schema/setters';
import { formatEducationSummary, inferEffectiveEducationLevel } from '@/lib/auth/signupSchema';

export {
  LEAD_STAGES,
  LEAD_PRIORITY_TIERS,
  ASSESSMENT_MODES,
  ASSESSMENT_SCHEDULE_STATUSES,
  SUPPORT_CATEGORIES,
  SUPPORT_LOG_STATUSES,
};

export type {
  LeadStage,
  LeadPriorityTier,
  AssessmentMode,
  AssessmentScheduleStatus,
  SupportCategory,
  SupportLogStatus,
};

export const LEAD_STAGE_META: Record<
  LeadStage,
  { label: string; badgeClass: string; order: number }
> = {
  new_lead: { label: 'New Lead', badgeClass: 'bg-zinc-100 text-zinc-700 border-zinc-200', order: 1 },
  contacted: { label: 'Contacted', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200', order: 2 },
  assessment_scheduled: {
    label: 'Assessment Scheduled',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    order: 3,
  },
  assessment_in_progress: {
    label: 'Assessment In Progress',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    order: 4,
  },
  assessment_completed: {
    label: 'Assessment Completed',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    order: 5,
  },
  consultant_assigned: {
    label: 'Consultant Assigned',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
    order: 6,
  },
  session_scheduled: {
    label: 'Session Scheduled',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
    order: 7,
  },
  converted: {
    label: 'Converted',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    order: 8,
  },
  dropped: {
    label: 'Dropped / On Hold',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    order: 9,
  },
};

export const ASSESSMENT_MODE_LABELS: Record<AssessmentMode, string> = {
  guided: 'Guided Live Assessment',
  assisted_call: 'Phone / Call Assisted',
  self_paced: 'Self-Paced (Scheduled Window)',
};

export const SUPPORT_CATEGORY_LABELS: Record<SupportCategory, string> = {
  onboarding_help: 'Profile & Onboarding Help',
  section_guidance: 'Test Section Guidance',
  technical_issue: 'Technical / Timer Support',
  motivation_checkin: 'Progress Check-in',
  completion_followup: 'Final Section Follow-up',
  guidance: 'General Assessment Guidance',
};

export interface StudentPriorityInfo {
  tier: LeadPriorityTier;
  academicTier: LeadPriorityTier;
  isOverridden: boolean;
  score: number;
  isPlusTwo: boolean;
  isThirdYearCollege: boolean;
  badgeLabel: string;
  reason: string;
  educationSummary: string;
}

/**
 * Computes academic prioritization for a student lead.
 * Highest priority (+2 / 12th Standard and 3rd-year college students) receives score 100 (`high`).
 */
export function computeStudentAcademicPriority(params: {
  educationLevel?: string | null;
  level?: string | null;
  currentClass?: number | null;
  course?: string | null;
  priorityOverride?: LeadPriorityTier | null;
}): StudentPriorityInfo {
  const effectiveLevel = inferEffectiveEducationLevel({
    educationLevel: params.educationLevel,
    level: params.level,
    currentClass: params.currentClass,
  });

  const currentClass = params.currentClass ?? null;
  const isPlusTwo = currentClass === 12;
  const isThirdYearCollege = effectiveLevel === 'UG' && currentClass === 3;

  let academicTier: LeadPriorityTier = 'standard';
  let score = 35;
  let badgeLabel = 'Standard Priority';
  let reason = 'General intake cohort';

  if (isPlusTwo) {
    academicTier = 'high';
    score = 100;
    badgeLabel = 'High · +2 (12th Std)';
    reason = '+2 (12th Standard) student — immediate college & stream deadline window';
  } else if (isThirdYearCollege) {
    academicTier = 'high';
    score = 98;
    badgeLabel = 'High · 3rd-Year UG';
    reason = '3rd-year college student — critical placement, PG & specialisation window';
  } else if (effectiveLevel === 'School' && (currentClass === 11 || currentClass === 10)) {
    academicTier = 'medium';
    score = currentClass === 11 ? 72 : 68;
    badgeLabel = currentClass === 11 ? 'Medium · +1 (11th Std)' : 'Medium · 10th Std';
    reason =
      currentClass === 11
        ? '+1 (11th Standard) — early entrance & stream planning'
        : '10th Standard — upcoming +1/+2 stream selection milestone';
  } else if (effectiveLevel === 'UG' && (currentClass === 4 || currentClass === 2)) {
    academicTier = 'medium';
    score = currentClass === 4 ? 74 : 62;
    badgeLabel = currentClass === 4 ? 'Medium · 4th-Year UG' : 'Medium · 2nd-Year UG';
    reason =
      currentClass === 4
        ? 'Final-year UG student — immediate career & PG transition'
        : '2nd-year UG student — building skill & internship trajectory';
  } else if (currentClass != null) {
    score = 40;
    badgeLabel =
      effectiveLevel === 'UG' ? `Standard · ${currentClass}st-Yr UG` : `Standard · Class ${currentClass}`;
    reason = 'Early academic stage';
  }

  const finalTier = params.priorityOverride ?? academicTier;
  const finalScore =
    finalTier === 'high'
      ? Math.max(score, 90)
      : finalTier === 'medium'
        ? Math.min(Math.max(score, 60), 80)
        : Math.min(score, 45);

  const educationSummary =
    formatEducationSummary({
      educationLevel: isPlusTwo ? 'School' : params.educationLevel,
      currentClass: params.currentClass,
      course: params.course,
      level: params.level,
    }) ||
    (params.level ? `${params.level} Track` : 'Academic level pending');

  return {
    tier: finalTier,
    academicTier,
    isOverridden: Boolean(params.priorityOverride && params.priorityOverride !== academicTier),
    score: finalScore,
    isPlusTwo,
    isThirdYearCollege,
    badgeLabel,
    reason,
    educationSummary,
  };
}

export const setterLeadsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  search: z.string().max(120).optional().default(''),
  priority: z.enum(['all', 'high', 'medium', 'standard']).default('all'),
  stage: z.enum(['all', ...LEAD_STAGES]).default('all'),
  academicFocus: z.enum(['all', 'plus2_and_ug3', 'plus2', 'ug3', 'school', 'ug']).default('all'),
  testStatus: z.enum(['all', 'completed', 'in_progress', 'abandoned', 'not_started']).default('all'),
  sortBy: z.enum(['priority', 'newest', 'scheduled']).default('priority'),
});

export type SetterLeadsQuery = z.infer<typeof setterLeadsQuerySchema>;

export const updateLeadTrackingSchema = z.object({
  studentId: z.string().min(1, 'studentId is required'),
  stage: z.enum(LEAD_STAGES),
  priorityOverride: z.enum(LEAD_PRIORITY_TIERS).nullable().optional(),
  nextFollowUpAt: z.string().trim().nullable().optional(),
  markContacted: z.boolean().optional().default(false),
  notes: z.string().trim().max(1500).nullable().optional(),
});

export const assignConsultantScheduleSchema = z.object({
  studentId: z.string().min(1, 'studentId is required'),
  consultantId: z.string().min(1, 'consultantId is required'),
  scheduledAt: z
    .string()
    .min(1, 'Please select a consultation date and time')
    .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid scheduled date/time'),
  durationMinutes: z.coerce.number().int().min(15).max(120).optional().default(45),
  joinLink: z.string().trim().max(400).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const scheduleAssessmentSchema = z.object({
  scheduleId: z.string().min(1).optional(),
  studentId: z.string().min(1, 'studentId is required'),
  scheduledAt: z
    .string()
    .min(1, 'Please select an assessment date and time')
    .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid assessment date/time'),
  mode: z.enum(ASSESSMENT_MODES).default('guided'),
  meetingOrSupportLink: z.string().trim().max(400).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const updateAssessmentScheduleStatusSchema = z.object({
  scheduleId: z.string().min(1, 'scheduleId is required'),
  status: z.enum(ASSESSMENT_SCHEDULE_STATUSES),
  scheduledAt: z
    .string()
    .optional()
    .refine((val) => !val || !Number.isNaN(new Date(val).getTime()), 'Invalid date/time'),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const createSupportLogSchema = z.object({
  studentId: z.string().min(1, 'studentId is required'),
  sessionId: z.string().min(1).optional().nullable(),
  category: z.enum(SUPPORT_CATEGORIES).default('guidance'),
  status: z.enum(SUPPORT_LOG_STATUSES).default('open'),
  summary: z.string().trim().min(3, 'Please enter a short summary of guidance provided').max(1500),
  actionTaken: z.string().trim().max(1000).optional().nullable(),
  sendGuidanceNotification: z.boolean().optional().default(false),
  guidanceMessageToStudent: z.string().trim().max(500).optional().nullable(),
});

export const updateSupportStatusSchema = z.object({
  supportLogId: z.string().min(1, 'supportLogId is required'),
  status: z.enum(SUPPORT_LOG_STATUSES),
  actionTaken: z.string().trim().max(1000).optional().nullable(),
});

export const ASSESSMENT_SUPPORT_PLAYBOOK: Record<
  string,
  { title: string; timingNote: string; setterTip: string; studentPrompt: string }
> = {
  interests: {
    title: 'Section 1 · Career Interests (RIASEC)',
    timingNote: 'Untimed · Quick intuitive choices',
    setterTip: 'Remind the student there are no right or wrong answers — pick activities they naturally enjoy.',
    studentPrompt:
      'Tip for Career Interests: Answer instinctively based on what excites you rather than marks or salary.',
  },
  aptitude: {
    title: 'Section 2 · Reasoning & Aptitude',
    timingNote: 'Timed section (20 mins) — keep focus uninterrupted',
    setterTip:
      'Ensure they have 20 quiet minutes before resuming Aptitude; suggest skipping long calculation items first and returning.',
    studentPrompt:
      'Tip for Aptitude Section: Keep scratch paper handy and attempt easier logical/verbal items first before timed calculations.',
  },
  personality: {
    title: 'Section 3 · Work Style & Personality',
    timingNote: 'Untimed · Self-reflection statements',
    setterTip: 'Encourage honest responses on how they work in teams vs solo; avoid overthinking.',
    studentPrompt:
      'Tip for Personality Section: Pick the option that best reflects your everyday habits — there is no good or bad profile.',
  },
  values: {
    title: 'Section 4 · Career Values & Motivators',
    timingNote: 'Untimed · Priorities check',
    setterTip: 'Ask whether stability, creativity, impact, or income flexibility matters most to their family goals.',
    studentPrompt:
      'Tip for Career Values: Rate what truly motivates you over the next 5–10 years to sharpen your career matches.',
  },
  domain: {
    title: 'Section 5 · College / PG Domain Fit',
    timingNote: 'UG/College track domain check',
    setterTip: 'Helpful especially for 3rd-year UG students narrowing specialisations, placements, or higher studies.',
    studentPrompt:
      'Tip for Domain Section: Focus on core subjects and real-world problem areas you want to specialise in after graduation.',
  },
};
