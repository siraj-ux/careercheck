import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { eq, asc } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/server/db/client';
import { users } from '@/server/db/schema/users';
import { auditLogs } from '@/server/db/schema/system';
import { getCurrentUser } from '@/server/auth/session';

const createSetterSchema = z.object({
  name: z.string().trim().min(2, 'Setter name is required (at least 2 characters)').max(100),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[1-9]\d{7,14}$/, 'Enter a valid phone number with country code (e.g. +919666666661)'),
});

async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  if (user.role !== 'admin') {
    return { error: NextResponse.json({ error: 'Forbidden: Admin access only' }, { status: 403 }) };
  }
  return { user };
}

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    const setters = await db
      .select({
        id: users.id,
        name: users.name,
        phone: users.phone,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.role, 'setter'))
      .orderBy(asc(users.name));

    return NextResponse.json({ success: true, setters });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to list setters';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    const json = await request.json();
    const data = createSetterSchema.parse(json);

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.phone, data.phone))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: 'A user with this phone number already exists.' },
        { status: 400 }
      );
    }

    const setterId = `usr-set-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      await tx.insert(users).values({
        id: setterId,
        phone: data.phone,
        role: 'setter',
        name: data.name,
        level: null,
        plan: 'paid',
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(auditLogs).values({
        id: crypto.randomUUID(),
        actorId: auth.user.id,
        action: 'create_setter_user',
        targetUserId: setterId,
        detailsJson: JSON.stringify({ name: data.name, phone: data.phone }),
        createdAt: now,
      });
    });

    return NextResponse.json({
      success: true,
      setter: { id: setterId, name: data.name, phone: data.phone, createdAt: now },
    });
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || 'Invalid setter user data' },
        { status: 400 }
      );
    }
    const message = err instanceof Error ? err.message : 'Failed to create setter user';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
