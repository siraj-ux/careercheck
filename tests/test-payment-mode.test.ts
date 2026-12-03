import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { users } from '@/server/db/schema/users';
import { payments } from '@/server/db/schema/payments';
import { notifications } from '@/server/db/schema/system';
import { isTestPaymentEnabled } from '@/server/payments/testPayment';

const mockUserRef: {
  current: {
    id: string;
    phone: string;
    role: 'student';
    name: string | null;
    level: 'UG' | 'PG' | null;
    plan: 'free' | 'paid';
  } | null;
} = { current: null };

vi.mock('@/server/auth/session', () => ({
  getCurrentUser: vi.fn(async () => mockUserRef.current),
}));

import { GET as getPaymentConfig } from '@/app/api/payments/config/route';
import { POST as createOrder } from '@/app/api/payments/create-order/route';
import { POST as verifyPayment } from '@/app/api/payments/verify/route';

describe('test_payment Environment Flag Workflow', () => {
  const originalTestPayment = process.env.test_payment;
  const originalTestPaymentUpper = process.env.TEST_PAYMENT;
  const originalRzpKey = process.env.RAZORPAY_KEY_ID;
  const originalRzpSecret = process.env.RAZORPAY_KEY_SECRET;

  const testUserId = `usr-testpay-${crypto.randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    const now = new Date().toISOString();
    const phone = `+9199000${crypto.randomInt(10000, 99999)}`;
    await db.insert(users).values({
      id: testUserId,
      phone,
      role: 'student',
      plan: 'free',
      level: 'UG',
      name: 'Test Payment Student',
      createdAt: now,
      updatedAt: now,
    });

    mockUserRef.current = {
      id: testUserId,
      phone,
      role: 'student',
      name: 'Test Payment Student',
      level: 'UG',
      plan: 'free',
    };
  });

  afterEach(() => {
    if (originalTestPayment === undefined) delete process.env.test_payment;
    else process.env.test_payment = originalTestPayment;

    if (originalTestPaymentUpper === undefined) delete process.env.TEST_PAYMENT;
    else process.env.TEST_PAYMENT = originalTestPaymentUpper;

    if (originalRzpKey === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = originalRzpKey;

    if (originalRzpSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = originalRzpSecret;

    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await db.delete(notifications).where(eq(notifications.userId, testUserId));
    await db.delete(payments).where(eq(payments.userId, testUserId));
    await db.delete(users).where(eq(users.id, testUserId));
  });

  it('detects test_payment env flag accurately and exposes it via /api/payments/config', async () => {
    delete process.env.test_payment;
    delete process.env.TEST_PAYMENT;
    expect(isTestPaymentEnabled()).toBe(false);

    let res = await getPaymentConfig();
    let json = await res.json();
    expect(json.testPayment).toBe(false);

    process.env.test_payment = 'true';
    expect(isTestPaymentEnabled()).toBe(true);

    res = await getPaymentConfig();
    json = await res.json();
    expect(json.testPayment).toBe(true);

    process.env.test_payment = 'false';
    expect(isTestPaymentEnabled()).toBe(false);
  });

  it('when test_payment=true: creates order locally without calling Razorpay and marks order captured + user paid', async () => {
    process.env.test_payment = 'true';
    process.env.RAZORPAY_KEY_ID = 'rzp_test_dummy';
    process.env.RAZORPAY_KEY_SECRET = 'rzp_secret_dummy';

    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const orderRes = await createOrder();
    expect(orderRes.status).toBe(200);
    const orderData = await orderRes.json();

    expect(orderData.success).toBe(true);
    expect(orderData.testPayment).toBe(true);
    expect(orderData.orderId).toMatch(/^order_test_/);
    // Must not call external Razorpay API when test_payment=true
    expect(fetchSpy).not.toHaveBeenCalled();

    const paymentId = `pay_test_${crypto.randomBytes(6).toString('hex')}`;
    const verifyReq = new NextRequest('http://localhost:3000/api/payments/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        razorpay_order_id: orderData.orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: 'test_payment_bypass',
        testPayment: true,
      }),
    });

    const verifyRes = await verifyPayment(verifyReq);
    expect(verifyRes.status).toBe(200);
    const verifyData = await verifyRes.json();
    expect(verifyData.success).toBe(true);
    expect(verifyData.plan).toBe('paid');
    expect(fetchSpy).not.toHaveBeenCalled();

    const [savedOrder] = await db
      .select()
      .from(payments)
      .where(eq(payments.razorpayOrderId, orderData.orderId))
      .limit(1);
    expect(savedOrder).toBeDefined();
    expect(savedOrder.status).toBe('captured');
    expect(savedOrder.razorpayPaymentId).toBe(paymentId);

    const [updatedUser] = await db.select().from(users).where(eq(users.id, testUserId)).limit(1);
    expect(updatedUser.plan).toBe('paid');
  });

  it('when test_payment=false: rejects testPayment bypass attempts with 403', async () => {
    process.env.test_payment = 'false';

    const verifyReq = new NextRequest('http://localhost:3000/api/payments/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        razorpay_order_id: 'order_test_forbidden',
        razorpay_payment_id: 'pay_test_forbidden',
        testPayment: true,
      }),
    });

    const verifyRes = await verifyPayment(verifyReq);
    expect(verifyRes.status).toBe(403);
  });
});
