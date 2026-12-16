import { NextResponse, connection } from 'next/server';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { users, studentProfiles } from '@/server/db/schema/users';
import { getCurrentUser } from '@/server/auth/session';
import { getStudentMarklistsMeta } from '@/server/profile/marklists';
import {
  EDUCATION_LEVELS,
  TERM_MARKS_TYPES,
  UG_COURSES,
  computeTermMarksAverage,
  normalizeOptionalDob,
  normalizeOptionalPlace,
  parseTermMarksJson,
  resolveAssessmentLevel,
  termMarksSchema,
} from '@/lib/auth/signupSchema';

const profileUpdateSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100).optional(),
    level: z.enum(['UG', 'PG']).optional(),
    dob: z
      .string()
      .trim()
      .nullable()
      .optional()
      .refine((val) => {
        if (!val) return true;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
        const parsed = new Date(val);
        return !Number.isNaN(parsed.getTime()) && parsed <= new Date() && parsed.getFullYear() >= 1950;
      }, 'Please enter a valid date of birth'),
    place: z.string().trim().max(120).nullable().optional(),
    registeringAs: z.enum(['student', 'parent']).optional(),
    educationLevel: z.enum(EDUCATION_LEVELS).optional(),
    currentClass: z.coerce.number().int().min(1).max(12).nullable().optional(),
    course: z.enum(UG_COURSES).nullable().optional(),
    board: z.enum(['CBSE', 'ICSE', 'State', 'Other']).nullable().optional(),
    stream: z
      .enum([
        'Science PCM',
        'Science PCB',
        'PCM + CS',
        'PCB + CS',
        'Commerce',
        'Arts/Humanities',
        'Other',
        'Undecided',
      ])
      .nullable()
      .optional(),
    marksPercent: z.number().min(0).max(100).nullable().optional(),
    academicCompleted: z.boolean().nullable().optional(),
    termMarksType: z.enum(TERM_MARKS_TYPES).nullable().optional(),
    termMarks: termMarksSchema.nullable().optional(),
    pgDegree: z.string().optional(),
    pgSpecialisation: z.string().optional(),
    pgGradYear: z.number().optional(),
    pgCgpaOrPercent: z.string().optional(),
    interests: z.array(z.string()).max(3).optional(),
    preferredCities: z.array(z.string()).max(5).optional(),
    relocate: z.boolean().optional(),
    budgetBand: z.string().optional(),
    budgetAmount: z.number().optional(),
    loanOpenness: z.boolean().optional(),
    knowledgeLevel: z.number().min(1).max(5).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.educationLevel === 'School' && data.currentClass != null) {
      if (data.currentClass < 1 || data.currentClass > 12) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['currentClass'],
          message: 'Standard must be between 1st and 12th Standard',
        });
      }
    }
    if (data.educationLevel === 'UG') {
      if (data.currentClass != null && (data.currentClass < 1 || data.currentClass > 4)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['currentClass'],
          message: 'Current Year must be between 1st Year and 4th Year',
        });
      }
      if (data.course === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['course'],
          message: 'Please select a UG course',
        });
      }
    }
  });

export async function GET() {
  try {
    await connection();
  } catch {
    // In unit test runner without RequestAsyncStorage
  }
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized. Please log in.' }, { status: 401 });
    }
    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, user.id))
      .limit(1);

    const marklists = await getStudentMarklistsMeta(user.id);

    return NextResponse.json({
      success: true,
      user,
      profile: profile
        ? {
            ...profile,
            academicCompleted:
              profile.academicCompleted === null || profile.academicCompleted === undefined
                ? null
                : Boolean(profile.academicCompleted),
            termMarksType: profile.termMarksType ?? null,
            termMarks: parseTermMarksJson(profile.termMarksJson),
            marklists,
            marklist: marklists[marklists.length - 1] ?? null,
            interests: profile.interestsJson ? JSON.parse(profile.interestsJson) : [],
            preferredCities: profile.preferredCitiesJson ? JSON.parse(profile.preferredCitiesJson) : [],
            relocate: Boolean(profile.relocate),
            loanOpenness: Boolean(profile.loanOpenness),
          }
        : marklists.length > 0
          ? {
              marklists,
              marklist: marklists[marklists.length - 1],
              interests: [],
              preferredCities: [],
              relocate: false,
              loanOpenness: false,
            }
          : null,
    });
  } catch (error) {
    console.error('Profile fetch error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch profile' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized. Please log in.' }, { status: 401 });
    }
    const body = await req.json();
    const parsed = profileUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.flatten().fieldErrors }, { status: 400 });
    }

    const data = parsed.data;
    const now = new Date().toISOString();

    // Update users table fields
    const hasUserUpdates =
      data.name !== undefined ||
      data.level !== undefined ||
      data.dob !== undefined ||
      data.place !== undefined ||
      data.registeringAs !== undefined ||
      data.educationLevel !== undefined ||
      data.currentClass !== undefined;

    if (hasUserUpdates) {
      const nextLevel =
        data.educationLevel !== undefined
          ? resolveAssessmentLevel({ educationLevel: data.educationLevel, level: data.level ?? user.level })
          : data.level;

      await db
        .update(users)
        .set({
          ...(data.name !== undefined ? { name: data.name.trim() } : {}),
          ...(nextLevel !== undefined ? { level: nextLevel } : {}),
          ...(data.dob !== undefined ? { dob: normalizeOptionalDob(data.dob) } : {}),
          ...(data.place !== undefined ? { place: normalizeOptionalPlace(data.place) } : {}),
          ...(data.registeringAs !== undefined ? { registeringAs: data.registeringAs } : {}),
          ...(data.educationLevel !== undefined ? { educationLevel: data.educationLevel } : {}),
          ...(data.currentClass !== undefined ? { currentClass: data.currentClass } : {}),
          updatedAt: now,
        })
        .where(eq(users.id, user.id));
    }

    // Update or insert studentProfiles table
    const profileUpdates: Partial<typeof studentProfiles.$inferInsert> = {
      updatedAt: now,
    };

    if (data.board !== undefined) profileUpdates.board = data.board;
    if (data.stream !== undefined) profileUpdates.stream = data.stream;
    if (data.marksPercent !== undefined) profileUpdates.marksPercent = data.marksPercent;
    if (data.academicCompleted !== undefined) {
      profileUpdates.academicCompleted =
        data.academicCompleted === null ? null : data.academicCompleted ? 1 : 0;
    }
    if (data.termMarksType !== undefined) profileUpdates.termMarksType = data.termMarksType;
    if (data.termMarks !== undefined) {
      profileUpdates.termMarksJson = data.termMarks ? JSON.stringify(data.termMarks) : null;
      const avgPercent = computeTermMarksAverage(data.termMarks);
      if (avgPercent !== null) {
        if (data.marksPercent === undefined) {
          profileUpdates.marksPercent = avgPercent;
        }
        const effectiveTrack =
          data.educationLevel !== undefined
            ? resolveAssessmentLevel({ educationLevel: data.educationLevel, level: data.level ?? user.level })
            : resolveAssessmentLevel({ educationLevel: user.educationLevel, level: data.level ?? user.level });
        if (
          effectiveTrack === 'PG' &&
          data.pgCgpaOrPercent === undefined &&
          data.termMarks &&
          data.termMarks.length > 0
        ) {
          const unitLabel = data.termMarksType === 'year' ? 'year(s)' : 'sem(s)';
          profileUpdates.pgCgpaOrPercent = `${avgPercent}% avg (${data.termMarks.length} ${unitLabel})`;
        }
      }
    }
    if (data.course !== undefined) {
      profileUpdates.pgDegree = data.course;
    } else if (data.educationLevel === 'School') {
      profileUpdates.pgDegree = null;
    }
    if (data.pgDegree !== undefined) profileUpdates.pgDegree = data.pgDegree;
    if (data.pgSpecialisation !== undefined) profileUpdates.pgSpecialisation = data.pgSpecialisation;
    if (data.pgGradYear !== undefined) profileUpdates.pgGradYear = data.pgGradYear;
    if (data.pgCgpaOrPercent !== undefined) profileUpdates.pgCgpaOrPercent = data.pgCgpaOrPercent;
    if (data.interests !== undefined) profileUpdates.interestsJson = JSON.stringify(data.interests);
    if (data.preferredCities !== undefined) profileUpdates.preferredCitiesJson = JSON.stringify(data.preferredCities);
    if (data.relocate !== undefined) profileUpdates.relocate = data.relocate ? 1 : 0;
    if (data.budgetBand !== undefined) profileUpdates.budgetBand = data.budgetBand;
    if (data.budgetAmount !== undefined) profileUpdates.budgetAmount = data.budgetAmount;
    if (data.loanOpenness !== undefined) profileUpdates.loanOpenness = data.loanOpenness ? 1 : 0;
    if (data.knowledgeLevel !== undefined) profileUpdates.knowledgeLevel = data.knowledgeLevel;

    const [existingProfile] = await db
      .select({ id: studentProfiles.id })
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, user.id))
      .limit(1);

    if (existingProfile) {
      await db.update(studentProfiles)
        .set(profileUpdates)
        .where(eq(studentProfiles.id, existingProfile.id));
    } else {
      await db.insert(studentProfiles)
        .values({
          id: crypto.randomUUID(),
          userId: user.id,
          createdAt: now,
          updatedAt: now,
          ...profileUpdates,
        });
    }

    const [updatedUser] = await db
      .select({
        id: users.id,
        phone: users.phone,
        role: users.role,
        name: users.name,
        level: users.level,
        plan: users.plan,
        dob: users.dob,
        place: users.place,
        registeringAs: users.registeringAs,
        educationLevel: users.educationLevel,
        currentClass: users.currentClass,
      })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);

    return NextResponse.json({ success: true, savedAt: now, user: updatedUser });
  } catch (error) {
    console.error('Profile update error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update profile' }, { status: 500 });
  }
}
