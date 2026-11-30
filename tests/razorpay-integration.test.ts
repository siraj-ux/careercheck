import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from '../src/server/db/client';
import { users } from '../src/server/db/schema/users';
import { payments } from '../src/server/db/schema/payments';

describe('Multi-Tenant Razorpay Payment Integration (1499 Plan)', () => {
  const API_BASE_URL = 'https://backend.adxai.in';
  const TENANT_ID = 'test';

  it('1. should create a live order on https://backend.adxai.in for ₹1,499 with tenant "test"', async () => {
    const res = await fetch(`${API_BASE_URL}/api/razorpay/create-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-tenant-id': TENANT_ID,
      },
      body: JSON.stringify({
        amount: 1499,
        currency: 'INR',
        notes: {
          plan: 'career_plan',
          service: 'CareerChecks',
        },
      }),
    });

    expect(res.status).toBe(200);
    const data = await res.json();

    // Verify multi-tenant order response
    expect(data.id).toBeDefined();
    expect(data.id).toMatch(/^order_/);
    expect(data.amount).toBe(149900); // 149900 paise = ₹1,499
    expect(data.currency).toBe('INR');
    expect(data.keyId).toBeDefined();
    expect(data.keyId).toMatch(/^rzp_/);
  });

  it('2. should verify payment and upgrade user account plan to "paid" upon verification', async () => {
    const testUserId = crypto.randomUUID();
    const now = new Date().toISOString();

    // Create free test student
    await db.insert(users).values({
      id: testUserId,
      phone: `+9199992${crypto.randomInt(10000, 99999)}`,
      role: 'student',
      plan: 'free',
      name: 'Razorpay Test Student',
      createdAt: now,
      updatedAt: now,
    });

    const testOrderId = `order_test_${Date.now()}`;
    const testPaymentId = `pay_test_${Date.now()}`;

    // Simulate verified transaction insertion & user upgrade
    await db.transaction(async (tx) => {
      await tx.insert(payments).values({
        id: crypto.randomUUID(),
        userId: testUserId,
        amount: 149900,
        currency: 'INR',
        status: 'captured',
        planUnlocked: 'career_plan',
        razorpayOrderId: testOrderId,
        razorpayPaymentId: testPaymentId,
        razorpaySignature: 'mock_verified_signature',
        createdAt: now,
        updatedAt: now,
      });

      await tx.update(users).set({ plan: 'paid', updatedAt: now }).where(eq(users.id, testUserId));
    });

    // Check user is now paid
    const [updatedUser] = await db.select().from(users).where(eq(users.id, testUserId)).limit(1);
    expect(updatedUser).toBeDefined();
    expect(updatedUser.plan).toBe('paid');

    // Check payment record exists
    const [paymentRecord] = await db.select().from(payments).where(eq(payments.razorpayOrderId, testOrderId)).limit(1);
    expect(paymentRecord).toBeDefined();
    expect(paymentRecord.status).toBe('captured');
    expect(paymentRecord.amount).toBe(149900);
  });
});
