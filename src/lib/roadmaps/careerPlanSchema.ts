import { z } from 'zod';

export const MILESTONE_TYPE_VALUES = [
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

export type MilestoneTypeValue = (typeof MILESTONE_TYPE_VALUES)[number];

export const MILESTONE_TYPE_OPTIONS: Array<{ value: MilestoneTypeValue; label: string }> = [
  { value: 'exam', label: 'Entrance / Exam' },
  { value: 'apply', label: 'Apply / Admissions' },
  { value: 'prep', label: 'Prep & Foundation' },
  { value: 'documents', label: 'Documents & Marklists' },
  { value: 'decide', label: 'Key Decision' },
  { value: 'degree', label: 'Degree / Coursework' },
  { value: 'skill', label: 'Skill Building' },
  { value: 'internship', label: 'Internship / Project' },
  { value: 'job', label: 'Job / Career Role' },
  { value: 'pg_prep', label: 'PG / Higher Study' },
];

export const STUDY_GEOGRAPHIES = ['india', 'abroad', 'hybrid'] as const;
export type StudyGeography = (typeof STUDY_GEOGRAPHIES)[number];

export const STUDY_GEOGRAPHY_LABELS: Record<StudyGeography, string> = {
  india: 'India Only',
  abroad: 'Abroad Track',
  hybrid: 'India UG + Abroad / Global Options',
};

export const POST_DEGREE_TRACKS = [
  'job',
  'pg',
  'govt',
  'research',
  'entrepreneurship',
] as const;
export type PostDegreeTrack = (typeof POST_DEGREE_TRACKS)[number];

export const POST_DEGREE_TRACK_LABELS: Record<PostDegreeTrack, string> = {
  job: 'Corporate / Industry Employment',
  pg: 'Postgraduate Specialization (M.Tech / MBA / MS)',
  govt: 'Government & Civil Services / PSU',
  research: 'Research, PhD & Academia',
  entrepreneurship: 'Startup / Entrepreneurship',
};

export const consultantPlanInputSchema = z.object({
  targetCareer: z
    .string()
    .trim()
    .min(2, 'Please specify the primary target career')
    .max(120),
  backupCareer: z.string().trim().max(120).optional().nullable(),
  studyGeography: z.enum(STUDY_GEOGRAPHIES).default('india'),
  postDegreeTrack: z.enum(POST_DEGREE_TRACKS).default('job'),
  targetExams: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  skillGaps: z.array(z.string().trim().min(1).max(120)).max(12).default([]),
  familyConstraints: z.string().trim().max(600).optional().nullable(),
  consultantSummary: z.string().trim().max(1000).optional().nullable(),
});

export type ConsultantPlanInputData = z.infer<typeof consultantPlanInputSchema>;

export interface RoadmapMilestoneInput {
  id?: string;
  yearNumber?: number;
  stageLabel?: string | null;
  type: MilestoneTypeValue;
  title: string;
  description?: string | null;
  expectedOutcome?: string | null;
  estimatedCostBand?: string | null;
  deadline: string;
  status?: 'pending' | 'in_progress' | 'completed';
}

export interface SaveRoadmapPayload {
  planType?: 'primary' | 'backup';
  publish?: boolean;
  horizonYears?: number;
  title?: string | null;
  visionSummary?: string | null;
  milestones: RoadmapMilestoneInput[];
}

export const roadmapMilestoneInputSchema = z.object({
  id: z.string().optional(),
  yearNumber: z.coerce.number().int().min(1).max(10).default(1),
  stageLabel: z.string().trim().max(80).optional().nullable(),
  type: z.enum(MILESTONE_TYPE_VALUES),
  title: z.string().trim().min(1, 'Milestone title is required').max(160),
  description: z.string().trim().max(600).optional().nullable(),
  expectedOutcome: z.string().trim().max(300).optional().nullable(),
  estimatedCostBand: z.string().trim().max(60).optional().nullable(),
  deadline: z.string().trim().min(1, 'Target deadline is required').max(30),
  status: z.enum(['pending', 'in_progress', 'completed']).default('pending'),
});

export const saveRoadmapSchema = z.object({
  planType: z.enum(['primary', 'backup']).default('primary'),
  publish: z.boolean().default(false),
  horizonYears: z.coerce.number().int().min(1).max(10).default(10),
  title: z.string().trim().max(160).optional().nullable(),
  visionSummary: z.string().trim().max(800).optional().nullable(),
  milestones: z.array(roadmapMilestoneInputSchema).max(40),
});

export function getPhaseLabelForYear(yearNumber: number): string {
  if (yearNumber <= 2) return 'Years 1–2: Foundation & Readiness';
  if (yearNumber <= 5) return 'Years 3–5: Degree & Applied Skills';
  if (yearNumber <= 7) return 'Years 6–7: Early Career / Specialization';
  return 'Years 8–10: Leadership & Long-Term Impact';
}

export function splitCommaTags(raw: string): string[] {
  return raw
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);
}

export function parseJsonStringList(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((v) => String(v).trim()).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}
