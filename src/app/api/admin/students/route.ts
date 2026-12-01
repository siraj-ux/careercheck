import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/server/auth/session';
import { AdminService } from '@/server/admin/service';

const studentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().max(100).optional().default(''),
  plan: z.enum(['all', 'free', 'paid']).default('all'),
  level: z.enum(['all', 'UG', 'PG']).default('all'),
  testStatus: z
    .enum(['all', 'completed', 'in_progress', 'abandoned', 'not_started'])
    .default('all'),
  assignment: z.enum(['all', 'assigned', 'unassigned']).default('all'),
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
    const parsed = studentsQuerySchema.safeParse({
      page: sp.get('page') ?? undefined,
      pageSize: sp.get('pageSize') ?? undefined,
      search: sp.get('search') ?? undefined,
      plan: sp.get('plan') ?? undefined,
      level: sp.get('level') ?? undefined,
      testStatus: sp.get('testStatus') ?? undefined,
      assignment: sp.get('assignment') ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid query parameters', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = await AdminService.getStudentsList(parsed.data);
    return NextResponse.json({ success: true, ...data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch students list';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
