import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'crypto';
import { eq, or } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { seedDatabase } from '@/server/db/seed';
import { users } from '@/server/db/schema/users';
import { consultants } from '@/server/db/schema/consultants';
import { auditLogs } from '@/server/db/schema/system';
import { AdminService } from '@/server/admin/service';
import { ConsultantService, ConsultantForbiddenError } from '@/server/consultants/service';

describe('Admin Consultants CRUD & Soft Delete', () => {
  const testPhone = `+9198999${crypto.randomInt(10000, 99999)}`;
  let createdConsultantId: string | null = null;
  let createdUserId: string | null = null;

  beforeAll(async () => {
    await seedDatabase();
  });

  afterAll(async () => {
    if (createdUserId) {
      await db
        .delete(auditLogs)
        .where(or(eq(auditLogs.actorId, createdUserId), eq(auditLogs.targetUserId, createdUserId)));
      await db.delete(users).where(eq(users.id, createdUserId));
    }
  });

  it('1. creates a new consultant via saveConsultant', async () => {
    const res = await AdminService.saveConsultant('usr-admin-demo', {
      name: 'Dr. Kavita Nair',
      phone: testPhone,
      title: 'Engineering & AI Mentor',
      bio: '12 years mentoring STEM undergraduates.',
      credentials: ['IIT Madras Alum'],
      specialisations: ['Engineering', 'Technology'],
      languages: ['English', 'Malayalam'],
      rating: 4.8,
      isActive: true,
    });

    expect(res.success).toBe(true);
    expect(res.id).toBeDefined();
    createdConsultantId = res.id;
    createdUserId = res.userId;

    const list = await AdminService.getConsultants();
    const found = list.find((c) => c.id === createdConsultantId);
    expect(found).toBeDefined();
    expect(found?.name).toBe('Dr. Kavita Nair');
    expect(found?.phone).toBe(testPhone);
    expect(found?.specialisations).toContain('Engineering');
  });

  it('2. edits an existing consultant via saveConsultant', async () => {
    expect(createdConsultantId).not.toBeNull();
    const updatedRes = await AdminService.saveConsultant('usr-admin-demo', {
      id: createdConsultantId!,
      name: 'Dr. Kavita Nair Updated',
      phone: testPhone,
      title: 'Principal STEM Career Strategist',
      bio: 'Updated bio',
      credentials: ['IIT Madras Alum', 'PhD'],
      specialisations: ['Engineering', 'Data Science'],
      languages: ['English', 'Hindi'],
      rating: 4.9,
      isActive: true,
    });

    expect(updatedRes.success).toBe(true);
    const list = await AdminService.getConsultants();
    const found = list.find((c) => c.id === createdConsultantId);
    expect(found?.name).toBe('Dr. Kavita Nair Updated');
    expect(found?.title).toBe('Principal STEM Career Strategist');
    expect(found?.specialisations).toContain('Data Science');
  });

  it('3. soft-deletes a consultant while preserving DB row and blocking consultant access', async () => {
    expect(createdConsultantId).not.toBeNull();
    expect(createdUserId).not.toBeNull();

    const delRes = await AdminService.softDeleteConsultant('usr-admin-demo', createdConsultantId!);
    expect(delRes.success).toBe(true);
    expect(delRes.deletedAt).toBeTruthy();

    // Excluded from default getConsultants()
    const defaultList = await AdminService.getConsultants();
    expect(defaultList.some((c) => c.id === createdConsultantId)).toBe(false);

    // Still exists in DB with deletedAt set
    const [dbRow] = await db
      .select()
      .from(consultants)
      .where(eq(consultants.id, createdConsultantId!))
      .limit(1);
    expect(dbRow).toBeDefined();
    expect(dbRow.deletedAt).not.toBeNull();
    expect(dbRow.isActive).toBe(0);

    // Included when includeDeleted=true
    const allList = await AdminService.getConsultants(true);
    const archived = allList.find((c) => c.id === createdConsultantId);
    expect(archived?.isDeleted).toBe(true);

    // Soft-deleted consultant cannot access consultant dashboard or be assigned
    await expect(ConsultantService.getDashboard(createdUserId!)).rejects.toThrow(
      ConsultantForbiddenError
    );
    await expect(
      AdminService.assignConsultant('usr-admin-demo', 'usr-diya-demo', createdConsultantId!)
    ).rejects.toThrow('Consultant not found');
  });

  it('4. restores a soft-deleted consultant cleanly', async () => {
    expect(createdConsultantId).not.toBeNull();
    const restoreRes = await AdminService.restoreConsultant('usr-admin-demo', createdConsultantId!);
    expect(restoreRes.success).toBe(true);

    const list = await AdminService.getConsultants();
    const restored = list.find((c) => c.id === createdConsultantId);
    expect(restored).toBeDefined();
    expect(restored?.isActive).toBe(true);
    expect(restored?.isDeleted).toBe(false);
  });
});
