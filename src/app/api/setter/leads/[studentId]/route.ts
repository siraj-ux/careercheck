import { NextResponse } from 'next/server';
import { z } from 'zod';
import { updateLeadTrackingSchema } from '@/lib/setter/setterSchema';
import { requireSetterOrAdmin } from '@/server/setter/auth';
import { SetterService } from '@/server/setter/service';

const paramsSchema = z.object({
  studentId: z.string().min(1, 'studentId is required'),
});

export async function GET(
  _req: Request,
  props: { params: Promise<{ studentId: string }> }
) {
  try {
    const auth = await requireSetterOrAdmin();
    if (auth.error) return auth.error;

    const rawParams = await props.params;
    const parsedParams = paramsSchema.safeParse(rawParams);
    if (!parsedParams.success) {
      return NextResponse.json({ error: 'Invalid studentId' }, { status: 400 });
    }

    const detail = await SetterService.getLeadDetail(parsedParams.data.studentId);
    if (!detail) {
      return NextResponse.json({ error: 'Student lead not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, ...detail });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load lead details';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  props: { params: Promise<{ studentId: string }> }
) {
  try {
    const auth = await requireSetterOrAdmin();
    if (auth.error) return auth.error;

    const rawParams = await props.params;
    const parsedParams = paramsSchema.safeParse(rawParams);
    if (!parsedParams.success) {
      return NextResponse.json({ error: 'Invalid studentId' }, { status: 400 });
    }

    const json = await request.json();
    const parsed = updateLeadTrackingSchema.parse({
      ...json,
      studentId: parsedParams.data.studentId,
    });

    const result = await SetterService.updateLeadTracking(auth.user.id, parsed);
    return NextResponse.json(result);
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || 'Invalid lead update payload' },
        { status: 400 }
      );
    }
    const message = err instanceof Error ? err.message : 'Failed to update lead';
    const status = message.includes('not found') ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
