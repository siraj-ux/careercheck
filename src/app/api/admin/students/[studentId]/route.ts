import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/server/auth/session';
import { AdminService } from '@/server/admin/service';

const paramsSchema = z.object({
  studentId: z.string().min(1, 'studentId is required'),
});

export async function GET(
  _request: Request,
  props: { params: Promise<{ studentId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (user.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Admin access only' }, { status: 403 });
    }

    const rawParams = await props.params;
    const parsed = paramsSchema.safeParse(rawParams);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid student ID' }, { status: 400 });
    }

    const detail = await AdminService.getStudentDetail(user.id, parsed.data.studentId);
    if (!detail) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, ...detail });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load student details';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
