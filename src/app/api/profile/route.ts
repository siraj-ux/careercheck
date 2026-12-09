import { NextResponse, connection } from 'next/server';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { users, studentProfiles } from '@/server/db/schema/users';
import { getCurrentUser } from '@/server/auth/session';
import {
  EDUCATION_LEVELS,
  UG_COURSES,
  normalizeOptionalDob,
  normalizeOptionalPlace,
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
    board: z.enum(['CBSE', 'ICSE', 'State', 'Other']).optional(),
    stream: z.enum(['Science PCM', 'Science PCB', 'Commerce', 'Arts/Humanities', 'Other']).optional(),
    marksPercent: z.number().min(0).max(100).optional(),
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

    return NextResponse.json({
      success: true,
      user,
      profile: profile
        ? {
            ...profile,
            interests: profile.interestsJson ? JSON.parse(profile.interestsJson) : [],
            preferredCities: profile.preferredCitiesJson ? JSON.parse(profile.preferredCitiesJson) : [],
            relocate: Boolean(profile.relocate),
            loanOpenness: Boolean(profile.loanOpenness),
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
      await db
        .update(users)
        .set({
          ...(data.name !== undefined ? { name: data.name.trim() } : {}),
          ...(data.level !== undefined ? { level: data.level } : {}),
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
