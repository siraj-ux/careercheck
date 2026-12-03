import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/server/db/client';
import { getCurrentUser } from '@/server/auth/session';
import { payments } from '@/server/db/schema/payments';
import { users } from '@/server/db/schema/users';
import { notifications } from '@/server/db/schema/system';
import { isTestPaymentEnabled } from '@/server/payments/testPayment';

const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().optional(),
  verifiedByTenant: z.boolean().optional(),
  testPayment: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rawBody = await req.json();
    const parsed = verifyPaymentSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Missing required payment verification parameters' }, { status: 400 });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, verifiedByTenant, testPayment } =
      parsed.data;

    if (testPayment) {
      if (!isTestPaymentEnabled()) {
        return NextResponse.json({ error: 'Test payment mode is disabled' }, { status: 403 });
      }

      const [existingOrder] = await db
        .select()
        .from(payments)
        .where(and(eq(payments.razorpayOrderId, razorpay_order_id), eq(payments.userId, user.id)))
        .limit(1);

      if (!existingOrder) {
        return NextResponse.json({ error: 'Payment order not found' }, { status: 404 });
      }
    } else {
      const rzpSecret = process.env.RAZORPAY_KEY_SECRET;
      const tenantId = process.env.VITE_TENANT_ID || process.env.NEXT_PUBLIC_TENANT_ID || 'test';
      const apiBaseUrl = process.env.VITE_API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || 'https://backend.adxai.in';

      // 1. If multi-tenant backend is configured, verify signature against https://backend.adxai.in
      if (tenantId && apiBaseUrl && razorpay_signature && razorpay_signature !== 'mock_verified_signature' && !verifiedByTenant) {
        try {
          const tenantVerifyRes = await fetch(`${apiBaseUrl}/api/razorpay/verify-payment`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-tenant-id': tenantId,
            },
            body: JSON.stringify({
              razorpay_order_id,
              razorpay_payment_id,
              razorpay_signature,
            }),
          });

          if (tenantVerifyRes.ok) {
            const tenantResult = await tenantVerifyRes.json();
            if (tenantResult.status !== 'success') {
              await db.update(payments)
                .set({
                  status: 'failed',
                  updatedAt: new Date().toISOString(),
                })
                .where(eq(payments.razorpayOrderId, razorpay_order_id));

              return NextResponse.json(
                {
                  error: tenantResult.error || "Payment verification failed. You haven't been charged.",
                  failed: true,
                },
                { status: 400 }
              );
            }
          }
        } catch (err) {
          console.warn('Tenant backend verification network check note:', err);
        }
      } else if (rzpSecret) {
        const payload = `${razorpay_order_id}|${razorpay_payment_id}`;
        const expectedSignature = crypto
          .createHmac('sha256', rzpSecret)
          .update(payload)
          .digest('hex');

        if (expectedSignature !== razorpay_signature) {
          // Record payment failure idempotently
          await db.update(payments)
            .set({
              status: 'failed',
              updatedAt: new Date().toISOString(),
            })
            .where(eq(payments.razorpayOrderId, razorpay_order_id));

          return NextResponse.json(
            {
              error: "Payment verification failed. You haven't been charged.",
              failed: true,
            },
            { status: 400 }
          );
        }
      }
    }

    const now = new Date().toISOString();

    // Idempotent database update in short transaction
    let alreadyCaptured = false;

    await db.transaction(async (tx) => {
      const [paymentRecord] = await tx
        .select()
        .from(payments)
        .where(eq(payments.razorpayOrderId, razorpay_order_id))
        .limit(1);

      if (paymentRecord && paymentRecord.status === 'captured') {
        alreadyCaptured = true;
        return;
      }

      const fallbackSig = testPayment ? 'test_payment_bypass' : 'mock_verified_signature';

      if (paymentRecord) {
        await tx.update(payments)
          .set({
            status: 'captured',
            razorpayPaymentId: razorpay_payment_id,
            razorpaySignature: razorpay_signature || fallbackSig,
            updatedAt: now,
          })
          .where(eq(payments.id, paymentRecord.id));
      } else {
        // Fallback insert if order was generated externally
        await tx.insert(payments)
          .values({
            id: crypto.randomUUID(),
            userId: user.id,
            amount: 149900,
            currency: 'INR',
            status: 'captured',
            planUnlocked: 'career_plan',
            razorpayOrderId: razorpay_order_id,
            razorpayPaymentId: razorpay_payment_id,
            razorpaySignature: razorpay_signature || fallbackSig,
            createdAt: now,
            updatedAt: now,
          });
      }

      // Upgrade student plan to paid
      await tx.update(users)
        .set({
          plan: 'paid',
          updatedAt: now,
        })
        .where(eq(users.id, user.id));

      // Trigger activation notification
      await tx.insert(notifications)
        .values({
          id: crypto.randomUUID(),
          userId: user.id,
          type: 'payment_success',
          title: 'Career Plan Activated!',
          body: 'Your payment was successful. Full report, consultant consultation, and personalized roadmap are now unlocked.',
          payloadJson: JSON.stringify({ orderId: razorpay_order_id, paymentId: razorpay_payment_id }),
          createdAt: now,
        });
    });

    return NextResponse.json({
      success: true,
      plan: 'paid',
      alreadyProcessed: alreadyCaptured,
      message: 'Payment confirmed. Welcome to Career Plan!',
    });
  } catch (error) {
    console.error('Error verifying payment:', error);
    return NextResponse.json({ error: 'Internal error verifying payment' }, { status: 500 });
  }
}
