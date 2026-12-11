import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  scheduleAssessmentSchema,
  updateAssessmentScheduleStatusSchema,
} from '@/lib/setter/setterSchema';
import { requireSetterOrAdmin } from '@/server/setter/auth';
import { SetterService } from '@/server/setter/service';

export async function POST(request: Request) {
  try {
    const auth = await requireSetterOrAdmin();
    if (auth.error) return auth.error;

    const json = await request.json();
    const parsed = scheduleAssessmentSchema.parse(json);

    const result = await SetterService.scheduleAssessment(auth.user.id, parsed);
    return NextResponse.json(result);
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || 'Invalid assessment schedule payload' },
        { status: 400 }
      );
    }
    const message = err instanceof Error ? err.message : 'Failed to schedule assessment';
    const isClientErr = message.includes('not found') || message.includes('Invalid');
    return NextResponse.json({ error: message }, { status: isClientErr ? 400 : 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireSetterOrAdmin();
    if (auth.error) return auth.error;

    const json = await request.json();
    const parsed = updateAssessmentScheduleStatusSchema.parse(json);

    const result = await SetterService.updateAssessmentScheduleStatus(auth.user.id, parsed);
    return NextResponse.json(result);
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || 'Invalid schedule update payload' },
        { status: 400 }
      );
    }
    const message = err instanceof Error ? err.message : 'Failed to update schedule';
    const isClientErr = message.includes('not found') || message.includes('Invalid');
    return NextResponse.json({ error: message }, { status: isClientErr ? 400 : 500 });
  }
}
