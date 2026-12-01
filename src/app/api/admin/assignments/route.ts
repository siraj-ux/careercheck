import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/server/auth/session';
import { AdminService } from '@/server/admin/service';

const queueQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().max(100).optional().default(''),
  level: z.enum(['all', 'UG', 'PG']).default('all'),
  stream: z.string().max(60).optional().default('all'),
  reportStatus: z.enum(['all', 'ready', 'pending']).default('all'),
});

const assignSchema = z.object({
  studentId: z.string().min(1, 'studentId required'),
  consultantId: z.string().min(1, 'consultantId required'),
});

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (user.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Admin access only' }, { status: 403 });
    }

    const sp = req.nextUrl.searchParams;
    const parsed = queueQuerySchema.safeParse({
      page: sp.get('page') ?? undefined,
      pageSize: sp.get('pageSize') ?? undefined,
      search: sp.get('search') ?? undefined,
      level: sp.get('level') ?? undefined,
      stream: sp.get('stream') ?? undefined,
      reportStatus: sp.get('reportStatus') ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid query parameters', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = await AdminService.getAssignmentQueue(parsed.data);
    return NextResponse.json({ success: true, ...data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch assignment queue';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (user.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Admin access only' }, { status: 403 });
    }

    const json = await request.json();
    const { studentId, consultantId } = assignSchema.parse(json);

    const result = await AdminService.assignConsultant(user.id, studentId, consultantId);
    return NextResponse.json(result);
  } catch (err: unknown) {
    const status = err instanceof z.ZodError ? 400 : 500;
    const message = err instanceof Error ? err.message : 'Failed to assign consultant';
    return NextResponse.json({ error: message }, { status });
  }
}
