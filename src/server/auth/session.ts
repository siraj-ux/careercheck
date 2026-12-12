import { cookies } from 'next/headers';
import crypto from 'crypto';
import { eq, and, gt, isNull, desc } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { users, authSessions, studentProfiles, consentRecords } from '@/server/db/schema/users';
import { otpCodes } from '@/server/db/schema/system';
import { sendAiSensyWhatsAppOtp } from '@/server/whatsapp/aisensy';
import { hasStudentCompletedTest } from '@/server/scoring/service';
import {
  OTP_COOLDOWN_WINDOW_MS,
  formatOtpWaitLabel,
  getOtpCooldownSeconds,
} from '@/lib/auth/otpCooldown';
import {
  EducationLevel,
  RegisteringAs,
  SignupData,
  needsStudentIdentityPrompt,
  normalizeOptionalDob,
  normalizeOptionalPlace,
  resolveAssessmentLevel,
} from '@/lib/auth/signupSchema';

const COOKIE_NAME = 'cc_session';
const SESSION_EXPIRY_DAYS = 30;
const MAX_VERIFY_ATTEMPTS = 5;

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export interface SessionUser {
  id: string;
  phone: string;
  role: 'visitor' | 'student' | 'consultant' | 'setter' | 'admin';
  name: string | null;
  level: 'UG' | 'PG' | null;
  plan: 'free' | 'paid';
  dob: string | null;
  place?: string | null;
  registeringAs?: RegisteringAs | null;
  educationLevel?: EducationLevel | null;
  currentClass?: number | null;
  hasCompletedTest?: boolean;
}

/**
 * Creates an auth session for a user and sets the HTTP-only cookie.
 */
export async function createSession(userId: string, deviceInfo?: string): Promise<string> {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_EXPIRY_DAYS * 24 * 60 * 60 * 1000).toISOString();

  await db.insert(authSessions).values({
    id: crypto.randomUUID(),
    userId,
    tokenHash,
    expiresAt,
    deviceInfo: deviceInfo ?? 'web',
    createdAt: now.toISOString(),
  });

  try {
    const cookieStore = await cookies();
    cookieStore.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_EXPIRY_DAYS * 24 * 60 * 60,
    });
  } catch {
    // In background scripts or unit tests outside request scope, cookies() is not available
  }

  return token;
}

/**
 * Gets the currently authenticated user from the session cookie.
 * Strictly returns null if no valid authenticated session exists.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;

    const tokenHash = hashToken(token);
    const nowIso = new Date().toISOString();

    const [session] = await db
      .select({
        user: users,
        expiresAt: authSessions.expiresAt,
      })
      .from(authSessions)
      .innerJoin(users, eq(authSessions.userId, users.id))
      .where(and(eq(authSessions.tokenHash, tokenHash), gt(authSessions.expiresAt, nowIso)))
      .limit(1);

    if (!session) return null;

    const hasCompletedTest =
      session.user.role === 'student'
        ? await hasStudentCompletedTest(session.user.id)
        : false;

    return {
      id: session.user.id,
      phone: session.user.phone,
      role: session.user.role as 'visitor' | 'student' | 'consultant' | 'setter' | 'admin',
      name: session.user.name,
      level: session.user.level as 'UG' | 'PG' | null,
      plan: session.user.plan as 'free' | 'paid',
      dob: session.user.dob,
      place: session.user.place,
      registeringAs: session.user.registeringAs as RegisteringAs | null,
      educationLevel: session.user.educationLevel as EducationLevel | null,
      currentClass: session.user.currentClass,
      hasCompletedTest,
    };
  } catch {
    return null;
  }
}

/**
 * Logs out the current user: clears session cookie and removes DB auth session.
 */
export async function logoutUser(): Promise<void> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (token) {
      const tokenHash = hashToken(token);
      await db.delete(authSessions).where(eq(authSessions.tokenHash, tokenHash));
    }
    cookieStore.delete(COOKIE_NAME);
  } catch {
    // Ignore cookie errors
  }
}

/**
 * Helper to check whether OTP mocking is active.
 * When OTP_MOCK_ENABLED=true, returns mock code '123456'.
 * When OTP_MOCK_ENABLED=false (or in production without mock flag), AiSensy WhatsApp OTP API is used for live delivery.
 */
export function isOtpMockEnabled(): boolean {
  if (process.env.OTP_MOCK_ENABLED === 'true') return true;
  if (process.env.OTP_MOCK_ENABLED === 'false') return false;
  return process.env.NODE_ENV !== 'production';
}

/**
 * Handles WhatsApp Number + OTP send request with progressive cooldown limits:
 * 1st -> 30s, 2nd -> 1m, 3rd -> 5m, 4th+ -> 10m.
 * Uses AiSensy WhatsApp OTP API when OTP_MOCK_ENABLED is false.
 */
export async function sendOtp(
  phone: string,
  userName?: string | null
): Promise<{
  success: boolean;
  error?: string;
  mockCode?: string;
  rateLimited?: boolean;
  retryAfterSeconds?: number;
  cooldownSeconds?: number;
  attemptCount?: number;
}> {
  const isMock = isOtpMockEnabled();
  const now = new Date();
  const windowStart = new Date(now.getTime() - OTP_COOLDOWN_WINDOW_MS).toISOString();

  try {
    // Progressive cooldown check: look at unconsumed OTP streak in current 30m window
    const recentRows = await db
      .select({
        id: otpCodes.id,
        createdAt: otpCodes.createdAt,
        consumedAt: otpCodes.consumedAt,
      })
      .from(otpCodes)
      .where(and(eq(otpCodes.phone, phone), gt(otpCodes.createdAt, windowStart)))
      .orderBy(desc(otpCodes.createdAt));

    const activeStreak: typeof recentRows = [];
    for (const row of recentRows) {
      if (row.consumedAt !== null) break;
      activeStreak.push(row);
    }

    if (activeStreak.length > 0) {
      const latestSentMs = new Date(activeStreak[0].createdAt).getTime();
      const requiredCooldown = getOtpCooldownSeconds(activeStreak.length);
      const elapsedSeconds = Math.max(0, Math.floor((now.getTime() - latestSentMs) / 1000));
      const remainingSeconds = requiredCooldown - elapsedSeconds;

      if (remainingSeconds > 0) {
        return {
          success: false,
          rateLimited: true,
          retryAfterSeconds: remainingSeconds,
          cooldownSeconds: remainingSeconds,
          attemptCount: activeStreak.length,
          error: `Please wait ${formatOtpWaitLabel(remainingSeconds)} before requesting another OTP.`,
        };
      }
    }

    const code = isMock ? '123456' : `${crypto.randomInt(100000, 999999)}`;
    const codeHash = hashToken(code);
    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString(); // 10 minutes

    // When mock is false, dispatch the 6-digit OTP via AiSensy WhatsApp API
    if (!isMock) {
      const waResult = await sendAiSensyWhatsAppOtp({ phone, code, userName });
      if (!waResult.success) {
        return {
          success: false,
          error: waResult.error || 'Failed to dispatch WhatsApp verification code via AiSensy.',
        };
      }
    }

    await db.insert(otpCodes).values({
      id: crypto.randomUUID(),
      phone,
      codeHash,
      expiresAt,
      attempts: 0,
      createdAt: now.toISOString(),
    });

    const newAttemptCount = activeStreak.length + 1;
    const nextCooldownSeconds = getOtpCooldownSeconds(newAttemptCount);

    return {
      success: true,
      mockCode: isMock ? '123456' : undefined,
      cooldownSeconds: nextCooldownSeconds,
      retryAfterSeconds: nextCooldownSeconds,
      attemptCount: newAttemptCount,
    };
  } catch (err: unknown) {
    if (isMock) {
      console.warn('[sendOtp] Transient database connection error in dev; falling back to mock OTP:', err);
      return {
        success: true,
        mockCode: '123456',
      };
    }
    const msg = err instanceof Error ? err.message : 'Database error storing OTP';
    console.error('[sendOtp] Error sending OTP:', msg);
    return {
      success: false,
      error: 'Failed to process OTP request. Please try again.',
    };
  }
}

/**
 * Verifies OTP code, handles rate-limited attempt limits, and logs in or creates student.
 */
export async function verifyOtpAndLogin(
  phone: string,
  code: string,
  signupData?: SignupData
): Promise<{
  success: boolean;
  error?: string;
  user?: SessionUser;
  isNewUser?: boolean;
  requiresConsent?: boolean;
  redirectUrl?: string;
}> {
  const nowIso = new Date().toISOString();
  const inputHash = hashToken(code);

  const matchingCodes = await db
    .select()
    .from(otpCodes)
    .where(and(eq(otpCodes.phone, phone), isNull(otpCodes.consumedAt), gt(otpCodes.expiresAt, nowIso)))
    .orderBy(otpCodes.createdAt);

  const otpRecord = matchingCodes.pop();

  const isMock = isOtpMockEnabled();

  if (!otpRecord) {
    // In mock mode (local testing or OTP_MOCK_ENABLED=true on Vercel), allow standard mock code '123456'
    if (isMock && code === '123456') {
      // Proceed with development login without hard failure
    } else {
      return { success: false, error: 'OTP expired or not found. Please request a new code.' };
    }
  } else {
    // Attempt rate-limiting check: max 5 attempts per code
    if (otpRecord.attempts >= MAX_VERIFY_ATTEMPTS) {
      return {
        success: false,
        error: 'Maximum verification attempts exceeded. Please request a new OTP.',
      };
    }

    if (otpRecord.codeHash !== inputHash && !(isMock && code === '123456')) {
      await db.update(otpCodes)
        .set({ attempts: otpRecord.attempts + 1 })
        .where(eq(otpCodes.id, otpRecord.id));
      const remaining = MAX_VERIFY_ATTEMPTS - (otpRecord.attempts + 1);
      return {
        success: false,
        error: `Incorrect 6-digit code. ${remaining > 0 ? `${remaining} attempts remaining.` : 'Code locked. Request a new OTP.'}`,
      };
    }

    // Mark consumed
    await db.update(otpCodes)
      .set({ consumedAt: nowIso })
      .where(eq(otpCodes.id, otpRecord.id));
  }

  // Find or create user
  const [existingFound] = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
  let existingUser = existingFound;
  const isNewUser = !existingUser;

  if (!existingUser) {
    const userId = crypto.randomUUID();
    const now = new Date().toISOString();
    const normalizedPlace = signupData ? normalizeOptionalPlace(signupData.place) : null;
    const normalizedDob = signupData ? normalizeOptionalDob(signupData.dob) : null;
    const ugCourse = signupData?.educationLevel === 'UG' ? signupData.course ?? null : null;

    await db.transaction(async (tx) => {
      await tx.insert(users).values({
        id: userId,
        phone,
        role: 'student',
        plan: 'free',
        name: signupData ? signupData.name.trim() : null,
        level: signupData ? resolveAssessmentLevel({ educationLevel: signupData.educationLevel }) : null,
        dob: normalizedDob,
        place: normalizedPlace,
        registeringAs: signupData ? signupData.registeringAs : null,
        educationLevel: signupData ? signupData.educationLevel : null,
        currentClass: signupData ? signupData.currentClass : null,
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(studentProfiles).values({
        id: crypto.randomUUID(),
        userId,
        ...(ugCourse ? { pgDegree: ugCourse } : {}),
        createdAt: now,
        updatedAt: now,
      });
    });

    const [createdUser] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    existingUser = createdUser!;
  } else if (signupData && existingUser.role === 'student') {
    // Allow completing or updating student signup fields once OTP ownership is verified
    const now = new Date().toISOString();
    const normalizedPlace = normalizeOptionalPlace(signupData.place);
    const normalizedDob = normalizeOptionalDob(signupData.dob);
    const ugCourse = signupData.educationLevel === 'UG' ? signupData.course ?? null : null;

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          name: signupData.name.trim(),
          ...(normalizedDob !== null ? { dob: normalizedDob } : {}),
          place: normalizedPlace,
          registeringAs: signupData.registeringAs,
          educationLevel: signupData.educationLevel,
          currentClass: signupData.currentClass,
          level: resolveAssessmentLevel({
            educationLevel: signupData.educationLevel,
            level: existingUser!.level,
          }),
          updatedAt: now,
        })
        .where(eq(users.id, existingUser!.id));

      if (ugCourse) {
        const [profile] = await tx
          .select({ id: studentProfiles.id })
          .from(studentProfiles)
          .where(eq(studentProfiles.userId, existingUser!.id))
          .limit(1);
        if (profile) {
          await tx
            .update(studentProfiles)
            .set({ pgDegree: ugCourse, updatedAt: now })
            .where(eq(studentProfiles.id, profile.id));
        } else {
          await tx.insert(studentProfiles).values({
            id: crypto.randomUUID(),
            userId: existingUser!.id,
            pgDegree: ugCourse,
            createdAt: now,
            updatedAt: now,
          });
        }
      }
    });

    const [refetchedUser] = await db.select().from(users).where(eq(users.id, existingUser.id)).limit(1);
    existingUser = refetchedUser!;
  }

  await createSession(existingUser.id, 'mobile-web');

  // Only students without completed signup identity require the fallback Name/DOB consent step
  const requiresConsent = needsStudentIdentityPrompt(existingUser);
  const hasCompletedTest =
    existingUser.role === 'student' ? await hasStudentCompletedTest(existingUser.id) : false;

  let redirectUrl = '/dashboard';
  if (existingUser.role === 'admin') {
    redirectUrl = '/admin';
  } else if (existingUser.role === 'consultant') {
    redirectUrl = '/consultant';
  } else if (existingUser.role === 'setter') {
    redirectUrl = '/setter';
  } else if (requiresConsent) {
    redirectUrl = '/auth/consent';
  } else if (isNewUser || signupData) {
    redirectUrl = '/onboarding/profile';
  }

  return {
    success: true,
    isNewUser,
    requiresConsent,
    redirectUrl,
    user: {
      id: existingUser.id,
      phone: existingUser.phone,
      role: existingUser.role as SessionUser['role'],
      name: existingUser.name,
      level: existingUser.level as 'UG' | 'PG' | null,
      plan: existingUser.plan as 'free' | 'paid',
      dob: existingUser.dob,
      place: existingUser.place,
      registeringAs: existingUser.registeringAs as RegisteringAs | null,
      educationLevel: existingUser.educationLevel as EducationLevel | null,
      currentClass: existingUser.currentClass,
      hasCompletedTest,
    },
  };
}

/**
 * Calculates whether a user is under 18 from an ISO DOB string (YYYY-MM-DD).
 */
export function isUserUnder18(dobString: string): boolean {
  const birthDate = new Date(dobString);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age < 18;
}

/**
 * Records DOB and minor parent/guardian consent per Section 9.7.
 */
export async function recordDobAndConsent(params: {
  userId: string;
  dob: string;
  name?: string;
  parentPhone?: string;
  policyVersion?: string;
}): Promise<{ success: boolean; isMinor: boolean }> {
  const { userId, dob, name, parentPhone, policyVersion = 'v1.0' } = params;
  const trimmedName = name?.trim();
  const isMinor = isUserUnder18(dob);
  const now = new Date().toISOString();
  const userUpdate = {
    dob,
    ...(trimmedName ? { name: trimmedName } : {}),
    updatedAt: now,
  };

  if (isMinor) {
    if (!parentPhone || parentPhone.trim().length < 8) {
      throw new Error('Parent/guardian phone number is mandatory for students under 18.');
    }

    await db.transaction(async (tx) => {
      await tx.insert(consentRecords).values({
        id: crypto.randomUUID(),
        userId,
        parentPhone: parentPhone.trim(),
        policyVersion,
        acceptedAt: now,
      });

      await tx.update(users)
        .set(userUpdate)
        .where(eq(users.id, userId));
    });
  } else {
    await db.update(users)
      .set(userUpdate)
      .where(eq(users.id, userId));
  }

  return { success: true, isMinor };
}
