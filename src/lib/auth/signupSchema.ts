import { z } from 'zod';

export const REGISTERING_AS_OPTIONS = [
  { value: 'student', label: 'Student' },
  { value: 'parent', label: 'Parent' },
] as const;

export const EDUCATION_LEVELS = ['School', 'UG'] as const;

export const UG_COURSES = [
  'B.Tech',
  'B.Sc',
  'B.Com',
  'BBA',
  'BCA',
  'BA',
  'MBBS',
  'B.Pharm',
  'Other',
] as const;

function formatOrdinal(num: number): string {
  const mod100 = num % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${num}th`;
  switch (num % 10) {
    case 1:
      return `${num}st`;
    case 2:
      return `${num}nd`;
    case 3:
      return `${num}rd`;
    default:
      return `${num}th`;
  }
}

export const SCHOOL_STANDARDS = Array.from({ length: 12 }, (_, idx) => {
  const num = idx + 1;
  return { value: num, label: `${formatOrdinal(num)} Standard` };
});

export const UG_YEARS = Array.from({ length: 4 }, (_, idx) => {
  const num = idx + 1;
  return { value: num, label: `${formatOrdinal(num)} Year` };
});

export type RegisteringAs = (typeof REGISTERING_AS_OPTIONS)[number]['value'];
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];
export type UgCourse = (typeof UG_COURSES)[number];

export const signupDataSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Please enter your full name (at least 2 characters)')
      .max(100, 'Name must be 100 characters or fewer'),
    dob: z
      .string()
      .trim()
      .optional()
      .nullable()
      .refine((val) => {
        if (!val) return true;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
        const parsed = new Date(val);
        if (Number.isNaN(parsed.getTime())) return false;
        const today = new Date();
        return parsed <= today && parsed.getFullYear() >= 1950;
      }, 'Please enter a valid date of birth'),
    registeringAs: z.enum(['student', 'parent']),
    educationLevel: z.enum(EDUCATION_LEVELS),
    currentClass: z.coerce.number().int(),
    course: z.enum(UG_COURSES).optional(),
    place: z.string().trim().max(120, 'Place must be 120 characters or fewer').optional(),
  })
  .superRefine((data, ctx) => {
    if (data.educationLevel === 'School') {
      if (data.currentClass < 1 || data.currentClass > 12) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['currentClass'],
          message: 'Please select a valid Standard / Class (1st to 12th Standard)',
        });
      }
    } else if (data.educationLevel === 'UG') {
      if (!data.course) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['course'],
          message: 'Please select your UG course',
        });
      }
      if (data.currentClass < 1 || data.currentClass > 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['currentClass'],
          message: 'Please select a valid Current Year (1st to 4th Year)',
        });
      }
    }
  });

export type SignupData = z.infer<typeof signupDataSchema>;

/** Normalizes an optional text field to trimmed non-empty string or null. */
export function normalizeOptionalPlace(place?: string | null): string | null {
  const trimmed = place?.trim();
  return trimmed ? trimmed : null;
}

/** Normalizes an optional DOB field to YYYY-MM-DD string or null. */
export function normalizeOptionalDob(dob?: string | null): string | null {
  const trimmed = dob?.trim();
  return trimmed ? trimmed : null;
}

/**
 * Infers `'School' | 'UG'` when `educationLevel` is omitted on older rows that still carry `level` + `currentClass`.
 */
export function inferEffectiveEducationLevel(params: {
  educationLevel?: string | null;
  level?: string | null;
  currentClass?: number | null;
}): EducationLevel | null {
  if (params.educationLevel === 'School' || params.educationLevel === 'UG') {
    return params.educationLevel;
  }
  if (params.currentClass != null) {
    if (params.level === 'UG' || params.currentClass > 4) return 'School';
    if (params.level === 'PG') return 'UG';
  }
  return null;
}

/**
 * Formats education level, standard/year count, and UG course for display.
 */
export function formatEducationSummary(params: {
  educationLevel?: string | null;
  currentClass?: number | null;
  course?: string | null;
  level?: string | null;
}): string | null {
  const { currentClass, course, level } = params;
  const effectiveLevel = inferEffectiveEducationLevel({
    educationLevel: params.educationLevel,
    level,
    currentClass,
  });
  const educationLevel = params.educationLevel || effectiveLevel;
  if (!educationLevel) return null;

  if (educationLevel === 'School') {
    const std = SCHOOL_STANDARDS.find((s) => s.value === currentClass)?.label;
    return std ? `School · ${std}` : 'School';
  }

  if (educationLevel === 'UG') {
    const yr = UG_YEARS.find((y) => y.value === currentClass)?.label;
    return ['UG', course || null, yr || null].filter(Boolean).join(' · ');
  }

  return educationLevel;
}

/**
 * Checks whether a student user still needs the fallback Name/DOB prompt.
 * Users who registered via `/signup` (with `name` and `educationLevel`) are never prompted,
 * even when optional Date of Birth was left blank.
 */
export function needsStudentIdentityPrompt(user: {
  role?: string | null;
  name?: string | null;
  dob?: string | null;
  educationLevel?: string | null;
}): boolean {
  if (user.role && user.role !== 'student') return false;
  if (user.name && user.educationLevel) return false;
  return !user.dob || !user.name;
}

/** Extracts the trailing 10 digits from a phone string (stripping +91 / separators). */
export function extractTenDigitPhone(rawPhone?: string | null): string {
  if (!rawPhone) return '';
  return rawPhone.replace(/^\+?91/, '').replace(/\D/g, '').slice(-10);
}

export const TERM_MARKS_TYPES = ['class', 'semester', 'year'] as const;
export type TermMarksType = (typeof TERM_MARKS_TYPES)[number];

export const termMarkEntrySchema = z.object({
  label: z.string().trim().min(1, 'Please enter a class, semester, or year label').max(40),
  percent: z.coerce
    .number()
    .min(0, 'Percentage must be at least 0%')
    .max(100, 'Percentage cannot exceed 100%'),
});

export type TermMarkEntry = z.infer<typeof termMarkEntrySchema>;
export const termMarksSchema = z.array(termMarkEntrySchema).max(16);

/**
 * Resolves the student's CareerChecks assessment track ('UG' | 'PG') from their `users` record.
 * - Signup `School` (Standards 1-12) -> `'UG'` track (4 test sections, UG admissions)
 * - Signup `UG` (College Years 1-4) -> `'PG'` track (5 test sections, PG / career domain)
 * - Fallback for legacy/seeded records -> `user.level` or `'UG'`
 */
export function resolveAssessmentLevel(user: {
  educationLevel?: string | null;
  level?: string | null;
}): 'UG' | 'PG' {
  if (user.educationLevel === 'School') return 'UG';
  if (user.educationLevel === 'UG') return 'PG';
  return user.level === 'PG' ? 'PG' : 'UG';
}

/** Computes rounded average percentage (1 decimal) across non-empty term entries. */
export function computeTermMarksAverage(entries?: TermMarkEntry[] | null): number | null {
  if (!entries || entries.length === 0) return null;
  const valid = entries.filter((e) => Number.isFinite(e.percent) && e.percent >= 0 && e.percent <= 100);
  if (valid.length === 0) return null;
  const sum = valid.reduce((acc, item) => acc + item.percent, 0);
  return Math.round((sum / valid.length) * 10) / 10;
}

/** Safely parses `term_marks_json` into validated entries. */
export function parseTermMarksJson(raw?: string | null): TermMarkEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    const validated = termMarksSchema.safeParse(parsed);
    return validated.success ? validated.data : [];
  } catch {
    return [];
  }
}

/** Formats class/semester/year marks concisely for profile & admin/consultant views. */
export function formatTermMarksSummary(entries?: TermMarkEntry[] | null): string | null {
  if (!entries || entries.length === 0) return null;
  return entries.map((e) => `${e.label}: ${e.percent}%`).join(', ');
}

/**
 * Builds sensible starter rows when a student has not yet completed Class 12 (class-wise)
 * or UG (semester-wise / year-wise) based on `users.current_class`.
 */
export function buildDefaultTermMarks(params: {
  educationLevel?: string | null;
  currentClass?: number | null;
  level: 'UG' | 'PG';
  termType: TermMarksType;
}): TermMarkEntry[] {
  const { currentClass, level, termType } = params;

  if (level === 'UG' || termType === 'class') {
    const cls = currentClass && currentClass >= 1 && currentClass <= 12 ? currentClass : 10;
    const start = cls === 12 ? 10 : Math.max(1, cls - 1);
    const entries: TermMarkEntry[] = [];
    for (let c = start; c <= cls; c++) {
      entries.push({ label: `Class ${c}`, percent: 80 });
    }
    return entries;
  }

  const yr = currentClass && currentClass >= 1 && currentClass <= 4 ? currentClass : 1;
  if (termType === 'year') {
    return Array.from({ length: yr }, (_, idx) => ({
      label: `Year ${idx + 1}`,
      percent: 75,
    }));
  }

  // Semester-wise for UG (2 semesters per academic year, capped at completed/active year*2)
  const semCount = Math.min(8, Math.max(1, yr * 2));
  return Array.from({ length: semCount }, (_, idx) => ({
    label: `Semester ${idx + 1}`,
    percent: 75,
  }));
}

export const MARKLIST_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const MARKLIST_MAX_COUNT = 20;
export const MARKLIST_ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export interface MarklistMeta {
  id: string;
  marklistName: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}
