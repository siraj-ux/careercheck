import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/server/auth/session';
import { ConsultantService } from '@/server/consultants/service';
import { consultantPlanInputSchema } from '@/lib/roadmaps/careerPlanSchema';

const requestSchema = consultantPlanInputSchema.extend({
  publish: z.boolean().optional().default(false),
});

export async function POST(
  request: Request,
  props: { params: Promise<{ studentId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (user.role !== 'consultant' && user.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Consultant access only' }, { status: 403 });
    }

    const { studentId } = await props.params;
    const body = await request.json();
    const { publish, ...planInput } = requestSchema.parse(body);

    const result = await ConsultantService.saveDiscoveryAndGenerateTenYearPlan(
      user.id,
      studentId,
      planInput,
      publish
    );

    return NextResponse.json(result);
  } catch (err: unknown) {
    const status =
      typeof err === 'object' &&
      err !== null &&
      'status' in err &&
      typeof (err as { status: unknown }).status === 'number'
        ? (err as { status: number }).status
        : err instanceof z.ZodError
          ? 400
          : 500;
    const message =
      err instanceof z.ZodError
        ? err.issues[0]?.message || 'Invalid 10-year plan input'
        : err instanceof Error
          ? err.message
          : 'Failed to generate 10-year career plan';
    return NextResponse.json({ error: message }, { status });
  }
}
