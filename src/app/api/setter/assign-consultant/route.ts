import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assignConsultantScheduleSchema } from '@/lib/setter/setterSchema';
import { requireSetterOrAdmin } from '@/server/setter/auth';
import { SetterService } from '@/server/setter/service';

export async function POST(request: Request) {
  try {
    const auth = await requireSetterOrAdmin();
    if (auth.error) return auth.error;

    const json = await request.json();
    const parsed = assignConsultantScheduleSchema.parse(json);

    const result = await SetterService.assignConsultantWithSchedule(auth.user.id, parsed);
    return NextResponse.json(result);
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || 'Invalid consultant assignment payload' },
        { status: 400 }
      );
    }
    const message = err instanceof Error ? err.message : 'Failed to assign consultant and schedule';
    const isClientErr =
      message.includes('already has') ||
      message.includes('not found') ||
      message.includes('unavailable') ||
      message.includes('Invalid');
    return NextResponse.json({ error: message }, { status: isClientErr ? 400 : 500 });
  }
}
