import { NextRequest, NextResponse } from 'next/server';
import { setterLeadsQuerySchema } from '@/lib/setter/setterSchema';
import { requireSetterOrAdmin } from '@/server/setter/auth';
import { SetterService } from '@/server/setter/service';

export async function GET(req: NextRequest) {
  try {
    const auth = await requireSetterOrAdmin();
    if (auth.error) return auth.error;

    const sp = (req.nextUrl ?? new URL(req.url)).searchParams;
    const parsed = setterLeadsQuerySchema.safeParse({
      page: sp.get('page') ?? undefined,
      pageSize: sp.get('pageSize') ?? undefined,
      search: sp.get('search') ?? undefined,
      priority: sp.get('priority') ?? undefined,
      stage: sp.get('stage') ?? undefined,
      academicFocus: sp.get('academicFocus') ?? undefined,
      testStatus: sp.get('testStatus') ?? undefined,
      sortBy: sp.get('sortBy') ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid query parameters', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = await SetterService.getDashboardData(parsed.data);
    return NextResponse.json({
      success: true,
      setterUser: {
        id: auth.user.id,
        name: auth.user.name,
        phone: auth.user.phone,
        role: auth.user.role,
      },
      ...data,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load setter dashboard';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
