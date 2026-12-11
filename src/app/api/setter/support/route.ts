import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupportLogSchema, updateSupportStatusSchema } from '@/lib/setter/setterSchema';
import { requireSetterOrAdmin } from '@/server/setter/auth';
import { SetterService } from '@/server/setter/service';

export async function POST(request: Request) {
  try {
    const auth = await requireSetterOrAdmin();
    if (auth.error) return auth.error;

    const json = await request.json();
    const parsed = createSupportLogSchema.parse(json);

    const result = await SetterService.createSupportLog(auth.user.id, parsed);
    return NextResponse.json(result);
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || 'Invalid support log payload' },
        { status: 400 }
      );
    }
    const message = err instanceof Error ? err.message : 'Failed to create support log';
    const isClientErr = message.includes('not found');
    return NextResponse.json({ error: message }, { status: isClientErr ? 404 : 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireSetterOrAdmin();
    if (auth.error) return auth.error;

    const json = await request.json();
    const parsed = updateSupportStatusSchema.parse(json);

    const result = await SetterService.updateSupportLogStatus(auth.user.id, parsed);
    return NextResponse.json(result);
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || 'Invalid support update payload' },
        { status: 400 }
      );
    }
    const message = err instanceof Error ? err.message : 'Failed to update support log';
    const isClientErr = message.includes('not found');
    return NextResponse.json({ error: message }, { status: isClientErr ? 404 : 500 });
  }
}
