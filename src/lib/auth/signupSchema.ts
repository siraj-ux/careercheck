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
 * Formats education level, standard/year count, and UG course for display.
 */
export function formatEducationSummary(params: {
  educationLevel?: string | null;
  currentClass?: number | null;
  course?: string | null;
}): string | null {
  const { educationLevel, currentClass, course } = params;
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
