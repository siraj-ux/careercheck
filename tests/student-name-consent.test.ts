import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { consentRecords, users } from '@/server/db/schema/users';
import { recordDobAndConsent } from '@/server/auth/session';

const mockUserRef: {
  current: {
    id: string;
    phone: string;
    role: 'student';
    name: string | null;
    level: 'UG' | 'PG' | null;
    plan: 'free' | 'paid';
    dob: string | null;
  } | null;
} = { current: null };

vi.mock('@/server/auth/session', async () => {
  const actual = await vi.importActual<typeof import('@/server/auth/session')>('@/server/auth/session');
  return {
    ...actual,
    getCurrentUser: vi.fn(async () => mockUserRef.current),
  };
});

import { POST as consentPostRoute } from '@/app/api/auth/consent/route';

describe('Student Name + DOB Consent Flow', () => {
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    const adultId = `usr-consent-adult-${crypto.randomUUID().slice(0, 8)}`;
    const minorId = `usr-consent-minor-${crypto.randomUUID().slice(0, 8)}`;
    createdUserIds.push(adultId, minorId);
    const now = new Date().toISOString();

    await db.insert(users).values([
      {
        id: adultId,
        phone: `+9199100${crypto.randomInt(10000, 99999)}`,
        role: 'student',
        plan: 'free',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: minorId,
        phone: `+9199200${crypto.randomInt(10000, 99999)}`,
        role: 'student',
        plan: 'free',
        createdAt: now,
        updatedAt: now,
      },
    ]);
  });

  afterAll(async () => {
    for (const id of createdUserIds) {
      await db.delete(consentRecords).where(eq(consentRecords.userId, id));
      await db.delete(users).where(eq(users.id, id));
    }
  });

  it('rejects /api/auth/consent when student name is missing or too short', async () => {
    const [adult] = await db.select().from(users).where(eq(users.id, createdUserIds[0])).limit(1);
    mockUserRef.current = {
      id: adult.id,
      phone: adult.phone,
      role: 'student',
      name: null,
      level: null,
      plan: 'free',
      dob: null,
    };

    const req = new Request('http://localhost/api/auth/consent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: ' ', dob: '2003-04-10', consentGiven: true }),
    });

    const res = await consentPostRoute(req);
    expect(res.status).toBe(400);
  });

  it('saves trimmed student name and dob onto users table for 18+ student', async () => {
    const [adult] = await db.select().from(users).where(eq(users.id, createdUserIds[0])).limit(1);
    mockUserRef.current = {
      id: adult.id,
      phone: adult.phone,
      role: 'student',
      name: null,
      level: null,
      plan: 'free',
      dob: null,
    };

    const req = new Request('http://localhost/api/auth/consent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '  Ananya Nair  ',
        dob: '2003-04-10',
        consentGiven: true,
      }),
    });

    const res = await consentPostRoute(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.isMinor).toBe(false);

    const [updated] = await db.select().from(users).where(eq(users.id, adult.id)).limit(1);
    expect(updated.name).toBe('Ananya Nair');
    expect(updated.dob).toBe('2003-04-10');
  });

  it('saves student name, dob, and guardian consent record for under-18 student', async () => {
    const [minor] = await db.select().from(users).where(eq(users.id, createdUserIds[1])).limit(1);
    mockUserRef.current = {
      id: minor.id,
      phone: minor.phone,
      role: 'student',
      name: null,
      level: null,
      plan: 'free',
      dob: null,
    };

    const req = new Request('http://localhost/api/auth/consent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Rohan Menon',
        dob: '2011-08-20',
        parentPhone: '+919876543210',
        consentGiven: true,
      }),
    });

    const res = await consentPostRoute(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.isMinor).toBe(true);

    const [updated] = await db.select().from(users).where(eq(users.id, minor.id)).limit(1);
    expect(updated.name).toBe('Rohan Menon');
    expect(updated.dob).toBe('2011-08-20');

    const [consent] = await db
      .select()
      .from(consentRecords)
      .where(eq(consentRecords.userId, minor.id))
      .limit(1);
    expect(consent).toBeDefined();
    expect(consent.parentPhone).toBe('+919876543210');

    // Also verify direct helper call preserves name when omitted
    const helperRes = await recordDobAndConsent({
      userId: minor.id,
      dob: '2011-08-21',
      parentPhone: '+919876543210',
    });
    expect(helperRes.success).toBe(true);
    const [afterHelper] = await db.select().from(users).where(eq(users.id, minor.id)).limit(1);
    expect(afterHelper.name).toBe('Rohan Menon');
    expect(afterHelper.dob).toBe('2011-08-21');
  });
});
