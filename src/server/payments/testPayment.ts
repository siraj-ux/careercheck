import { and, eq, gte, sql } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { payments } from '@/server/db/schema/payments';

/**
 * Checks whether direct test-payment bypass mode is enabled via `test_payment`.
 * Supports lowercase `test_payment=true` as well as common uppercase/public aliases.
 */
export function isTestPaymentEnabled(): boolean {
  const raw =
    process.env.test_payment ??
    process.env.TEST_PAYMENT ??
    process.env.NEXT_PUBLIC_test_payment ??
    process.env.NEXT_PUBLIC_TEST_PAYMENT;

  return raw?.trim().toLowerCase() === 'true';
}

const PAYMENT_RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_PAYMENT_ATTEMPTS_PER_MINUTE = 10;

/**
 * Simple DB-backed rate limiter for payment order creation/verification endpoints.
 */
export async function isPaymentRateLimited(userId: string): Promise<boolean> {
  const cutoffIso = new Date(Date.now() - PAYMENT_RATE_LIMIT_WINDOW_MS).toISOString();
  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(payments)
    .where(and(eq(payments.userId, userId), gte(payments.createdAt, cutoffIso)));

  return Number(row?.count ?? 0) >= MAX_PAYMENT_ATTEMPTS_PER_MINUTE;
}
