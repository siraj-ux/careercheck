import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import crypto from 'crypto';
import { eq, inArray } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { users, studentProfiles } from '@/server/db/schema/users';
import { otpCodes } from '@/server/db/schema/system';
import { extractTenDigitPhone, formatEducationSummary } from '@/lib/auth/signupSchema';

const mockUserRef: {
  current: {
    id: string;
    phone: string;
    role: 'student';
    name: string | null;
    level: 'UG' | 'PG' | null;
    plan: 'free' | 'paid';
    dob: string | null;
    place: string | null;
    registeringAs: 'student' | 'parent' | null;
    educationLevel: 'School' | 'UG' | null;
    currentClass: number | null;
  } | null;
} = { current: null };

vi.mock('@/server/auth/session', async () => {
  const actual = await vi.importActual<typeof import('@/server/auth/session')>('@/server/auth/session');
  return {
    ...actual,
    getCurrentUser: vi.fn(async () => mockUserRef.current),
  };
});

import { POST as otpPostRoute } from '@/app/api/auth/otp/route';
import { GET as dashboardGetRoute } from '@/app/api/dashboard/route';
import { GET as profileGetRoute, POST as profilePostRoute } from '@/app/api/profile/route';

describe('Signup Existing Phone Redirect + Student Dashboard & Profile Edit', () => {
  const userId = `usr-prof-${crypto.randomUUID().slice(0, 8)}`;
  const phone = `+9198744${crypto.randomInt(10000, 99999)}`;

  beforeAll(async () => {
    const now = new Date().toISOString();
    await db.insert(users).values({
      id: userId,
      phone,
      role: 'student',
      plan: 'free',
      level: 'UG',
      name: 'Diya Thomas',
      dob: '2008-09-12',
      place: 'Kochi',
      registeringAs: 'student',
      educationLevel: 'School',
      currentClass: 11,
      createdAt: now,
      updatedAt: now,
    });

    await db.insert(studentProfiles).values({
      id: crypto.randomUUID(),
      userId,
      createdAt: now,
      updatedAt: now,
    });

    mockUserRef.current = {
      id: userId,
      phone,
      role: 'student',
      name: 'Diya Thomas',
      level: 'UG',
      plan: 'free',
      dob: '2008-09-12',
      place: 'Kochi',
      registeringAs: 'student',
      educationLevel: 'School',
      currentClass: 11,
    };
  });

  afterAll(async () => {
    await db.delete(studentProfiles).where(eq(studentProfiles.userId, userId));
    await db.delete(users).where(eq(users.id, userId));
    await db.delete(otpCodes).where(inArray(otpCodes.phone, [phone]));
  });

  it('rejects signup OTP send with 409 alreadyExists when phone already has an account, while allowing sign-in OTP send', async () => {
    const signupSendReq = new Request('http://localhost/api/auth/otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'send',
        phone,
        signupData: {
          name: 'Another Name',
          registeringAs: 'student',
          educationLevel: 'School',
          currentClass: 12,
        },
      }),
    });

    const signupRes = await otpPostRoute(signupSendReq);
    expect(signupRes.status).toBe(409);
    const signupJson = await signupRes.json();
    expect(signupJson.success).toBe(false);
    expect(signupJson.alreadyExists).toBe(true);

    // Regular sign-in OTP send still succeeds for the same existing phone
    const loginSendReq = new Request('http://localhost/api/auth/otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'send', phone }),
    });
    const loginRes = await otpPostRoute(loginSendReq);
    expect(loginRes.status).toBe(200);
    const loginJson = await loginRes.json();
    expect(loginJson.success).toBe(true);
  });

  it('rejects sign-in OTP send with 404 notRegistered when phone does not exist so UI redirects to /signup with phone autofill', async () => {
    const unregisteredPhone = `+9198799${crypto.randomInt(10000, 99999)}`;
    expect(extractTenDigitPhone(unregisteredPhone)).toHaveLength(10);

    const loginSendReq = new Request('http://localhost/api/auth/otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'send', phone: unregisteredPhone }),
    });

    const res = await otpPostRoute(loginSendReq);
    expect(res.status).toBe(404);
    const json = await res.json();
    expect(json.success).toBe(false);
    expect(json.notRegistered).toBe(true);
  });

  it('returns signup details on student dashboard and profile APIs, and supports editing on profile', async () => {
    expect(
      formatEducationSummary({ educationLevel: 'School', currentClass: 11 })
    ).toBe('School · 11th Standard');
    expect(
      formatEducationSummary({ educationLevel: 'UG', currentClass: 2, course: 'B.Sc' })
    ).toBe('UG · B.Sc · 2nd Year');

    const dashRes = await dashboardGetRoute();
    expect(dashRes.status).toBe(200);
    const dashJson = await dashRes.json();
    expect(dashJson.user.name).toBe('Diya Thomas');
    expect(dashJson.user.phone).toBe(phone);
    expect(dashJson.user.place).toBe('Kochi');
    expect(dashJson.user.registeringAs).toBe('student');
    expect(dashJson.user.educationLevel).toBe('School');
    expect(dashJson.user.currentClass).toBe(11);

    const profRes = await profileGetRoute();
    expect(profRes.status).toBe(200);
    const profJson = await profRes.json();
    expect(profJson.user.educationLevel).toBe('School');
    expect(profJson.user.currentClass).toBe(11);

    // Reject invalid UG year > 4
    const invalidEditReq = new Request('http://localhost/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        educationLevel: 'UG',
        currentClass: 10,
        course: 'B.Sc',
      }),
    });
    expect((await profilePostRoute(invalidEditReq)).status).toBe(400);

    // Valid edit updating signup details to UG + Parent + Calicut
    const editReq = new Request('http://localhost/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Diya T',
        registeringAs: 'parent',
        educationLevel: 'UG',
        course: 'B.Sc',
        currentClass: 2,
        place: 'Calicut',
        dob: null,
      }),
    });
    const editRes = await profilePostRoute(editReq);
    expect(editRes.status).toBe(200);
    const editJson = await editRes.json();
    expect(editJson.success).toBe(true);
    expect(editJson.user.name).toBe('Diya T');
    expect(editJson.user.registeringAs).toBe('parent');
    expect(editJson.user.educationLevel).toBe('UG');
    expect(editJson.user.currentClass).toBe(2);
    expect(editJson.user.place).toBe('Calicut');
    expect(editJson.user.dob).toBeNull();

    const [updatedProfile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, userId))
      .limit(1);
    expect(updatedProfile.pgDegree).toBe('B.Sc');
  });
});
