import { describe, it, expect, afterAll } from 'vitest';
import crypto from 'crypto';
import { eq, inArray } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { users, studentProfiles, authSessions } from '@/server/db/schema/users';
import { otpCodes } from '@/server/db/schema/system';
import { sendOtp } from '@/server/auth/session';
import { POST as otpPostRoute } from '@/app/api/auth/otp/route';
import {
  SCHOOL_STANDARDS,
  UG_COURSES,
  UG_YEARS,
  needsStudentIdentityPrompt,
  signupDataSchema,
} from '@/lib/auth/signupSchema';

describe('Signup Form & OTP Verification Flow', () => {
  const testPhones: string[] = [];

  afterAll(async () => {
    if (testPhones.length > 0) {
      const createdUsers = await db
        .select({ id: users.id })
        .from(users)
        .where(inArray(users.phone, testPhones));
      const userIds = createdUsers.map((u) => u.id);

      if (userIds.length > 0) {
        await db.delete(authSessions).where(inArray(authSessions.userId, userIds));
        await db.delete(studentProfiles).where(inArray(studentProfiles.userId, userIds));
        await db.delete(users).where(inArray(users.id, userIds));
      }
      await db.delete(otpCodes).where(inArray(otpCodes.phone, testPhones));
    }
  });

  it('exposes exact School standards (1-12), UG courses (9), and UG years (1-4)', () => {
    expect(SCHOOL_STANDARDS).toHaveLength(12);
    expect(SCHOOL_STANDARDS[0]).toEqual({ value: 1, label: '1st Standard' });
    expect(SCHOOL_STANDARDS[11]).toEqual({ value: 12, label: '12th Standard' });

    expect(UG_COURSES).toEqual([
      'B.Tech',
      'B.Sc',
      'B.Com',
      'BBA',
      'BCA',
      'BA',
      'MBBS',
      'B.Pharm',
      'Other',
    ]);

    expect(UG_YEARS).toHaveLength(4);
    expect(UG_YEARS[0]).toEqual({ value: 1, label: '1st Year' });
    expect(UG_YEARS[3]).toEqual({ value: 4, label: '4th Year' });

    expect(
      signupDataSchema.safeParse({
        name: 'Aarav',
        dob: '2009-05-12',
        registeringAs: 'student',
        educationLevel: 'School',
        currentClass: 13,
      }).success
    ).toBe(false);

    expect(
      signupDataSchema.safeParse({
        name: 'Aarav',
        dob: '2005-05-12',
        registeringAs: 'student',
        educationLevel: 'UG',
        currentClass: 2,
      }).success
    ).toBe(false);
  });

  it('rejects /api/auth/otp send with invalid signupData before sending OTP', async () => {
    const phone = `+9198711${crypto.randomInt(10000, 99999)}`;
    const req = new Request('http://localhost/api/auth/otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'send',
        phone,
        signupData: {
          name: 'A',
          dob: '2008-01-15',
          registeringAs: 'student',
          educationLevel: 'School',
          currentClass: 10,
        },
      }),
    });

    const res = await otpPostRoute(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.success).toBe(false);
  });

  it('completes School signup with OTP verification, persists new user columns, and skips post-login name/DOB consent', async () => {
    const schoolPhone = `+9198722${crypto.randomInt(10000, 99999)}`;
    testPhones.push(schoolPhone);

    const signupData = {
      name: 'Meera Nair',
      dob: '2009-07-14',
      registeringAs: 'parent' as const,
      educationLevel: 'School' as const,
      currentClass: 11,
      place: 'Kochi',
    };

    const sendReq = new Request('http://localhost/api/auth/otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'send', phone: schoolPhone, signupData }),
    });
    const sendRes = await otpPostRoute(sendReq);
    expect(sendRes.status).toBe(200);
    const sendJson = await sendRes.json();
    expect(sendJson.success).toBe(true);
    const code = sendJson.mockCode || '123456';

    const verifyReq = new Request('http://localhost/api/auth/otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify', phone: schoolPhone, code, signupData }),
    });
    const verifyRes = await otpPostRoute(verifyReq);
    expect(verifyRes.status).toBe(200);
    const verifyJson = await verifyRes.json();

    expect(verifyJson.success).toBe(true);
    expect(verifyJson.requiresConsent).toBe(false);
    expect(verifyJson.redirectUrl).toBe('/onboarding/profile');
    expect(verifyJson.user.name).toBe('Meera Nair');
    expect(verifyJson.user.dob).toBe('2009-07-14');
    expect(verifyJson.user.place).toBe('Kochi');
    expect(verifyJson.user.registeringAs).toBe('parent');
    expect(verifyJson.user.educationLevel).toBe('School');
    expect(verifyJson.user.currentClass).toBe(11);

    const [dbUser] = await db.select().from(users).where(eq(users.phone, schoolPhone)).limit(1);
    expect(dbUser.name).toBe('Meera Nair');
    expect(dbUser.dob).toBe('2009-07-14');
    expect(dbUser.place).toBe('Kochi');
    expect(dbUser.registeringAs).toBe('parent');
    expect(dbUser.educationLevel).toBe('School');
    expect(dbUser.currentClass).toBe(11);

    // Subsequent login does NOT require DOB or name prompt
    const reloginSend = await sendOtp(schoolPhone);
    expect(reloginSend.success).toBe(true);
    const reloginVerifyReq = new Request('http://localhost/api/auth/otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'verify',
        phone: schoolPhone,
        code: reloginSend.mockCode || '123456',
      }),
    });
    const reloginRes = await otpPostRoute(reloginVerifyReq);
    const reloginJson = await reloginRes.json();
    expect(reloginJson.success).toBe(true);
    expect(reloginJson.requiresConsent).toBe(false);
    expect(reloginJson.redirectUrl).toBe('/dashboard');
  });

  it('completes UG signup without optional dob or place, leaving both null and skipping post-login consent', async () => {
    const ugPhone = `+9198733${crypto.randomInt(10000, 99999)}`;
    testPhones.push(ugPhone);

    const signupData = {
      name: 'Karthik Rao',
      registeringAs: 'student' as const,
      educationLevel: 'UG' as const,
      course: 'B.Tech' as const,
      currentClass: 3,
    };

    const sendReq = new Request('http://localhost/api/auth/otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'send', phone: ugPhone, signupData }),
    });
    const sendJson = await (await otpPostRoute(sendReq)).json();
    expect(sendJson.success).toBe(true);

    const verifyReq = new Request('http://localhost/api/auth/otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'verify',
        phone: ugPhone,
        code: sendJson.mockCode || '123456',
        signupData,
      }),
    });
    const verifyJson = await (await otpPostRoute(verifyReq)).json();
    expect(verifyJson.success).toBe(true);
    expect(verifyJson.requiresConsent).toBe(false);
    expect(needsStudentIdentityPrompt(verifyJson.user)).toBe(false);

    const [dbUser] = await db.select().from(users).where(eq(users.phone, ugPhone)).limit(1);
    expect(dbUser.dob).toBeNull();
    expect(dbUser.place).toBeNull();
    expect(dbUser.registeringAs).toBe('student');
    expect(dbUser.educationLevel).toBe('UG');
    expect(dbUser.currentClass).toBe(3);

    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, dbUser.id))
      .limit(1);
    expect(profile.pgDegree).toBe('B.Tech');

    // Re-login later without optional dob must still NOT ask for DOB or name
    const reloginSend = await sendOtp(ugPhone);
    expect(reloginSend.success).toBe(true);
    const reloginVerifyReq = new Request('http://localhost/api/auth/otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'verify',
        phone: ugPhone,
        code: reloginSend.mockCode || '123456',
      }),
    });
    const reloginJson = await (await otpPostRoute(reloginVerifyReq)).json();
    expect(reloginJson.success).toBe(true);
    expect(reloginJson.requiresConsent).toBe(false);
    expect(reloginJson.redirectUrl).toBe('/dashboard');
  });
});
