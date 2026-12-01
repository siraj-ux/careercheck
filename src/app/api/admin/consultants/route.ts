import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/server/auth/session';
import { AdminService } from '@/server/admin/service';

const saveConsultantSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().trim().min(1, 'Consultant name is required'),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[1-9]\d{7,14}$/, 'Enter a valid phone number with country code (e.g. +919888888882)'),
  title: z.string().trim().min(1, 'Title is required'),
  bio: z.string().trim().optional().default(''),
  credentials: z.array(z.string()).optional().default([]),
  languages: z.array(z.string()).optional().default(['English']),
  specialisations: z.array(z.string()).optional().default([]),
  rating: z.number().min(1).max(5).optional().default(5.0),
  isActive: z.boolean().optional().default(true),
});

const patchConsultantSchema = z.union([
  z.object({
    consultantId: z.string().min(1, 'consultantId required'),
    action: z.literal('restore'),
  }),
  z.object({
    consultantId: z.string().min(1, 'consultantId required'),
    isActive: z.boolean(),
  }),
]);

const deleteConsultantSchema = z.object({
  consultantId: z.string().min(1, 'consultantId required'),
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

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    const includeDeleted = request.nextUrl.searchParams.get('includeDeleted') === 'true';
    const consultants = await AdminService.getConsultants(includeDeleted);
    return NextResponse.json({ success: true, consultants });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch consultants';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    const json = await request.json();
    const data = saveConsultantSchema.parse(json);

    const result = await AdminService.saveConsultant(auth.user.id, data);
    return NextResponse.json(result);
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || 'Invalid consultant data' },
        { status: 400 }
      );
    }
    const message = err instanceof Error ? err.message : 'Failed to save consultant';
    const isClientError =
      message.includes('already exists') || message.includes('not found');
    return NextResponse.json({ error: message }, { status: isClientError ? 400 : 500 });
  }
}

export async function PUT(request: NextRequest) {
  return POST(request);
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    const json = await request.json();
    const parsed = patchConsultantSchema.parse(json);

    if ('action' in parsed && parsed.action === 'restore') {
      const result = await AdminService.restoreConsultant(auth.user.id, parsed.consultantId);
      return NextResponse.json(result);
    }

    const result = await AdminService.toggleConsultantActive(
      auth.user.id,
      parsed.consultantId,
      (parsed as { isActive: boolean }).isActive
    );
    return NextResponse.json(result);
  } catch (err: unknown) {
    const status = err instanceof z.ZodError ? 400 : 500;
    const message = err instanceof Error ? err.message : 'Failed to update consultant';
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    const json = await request.json();
    const { consultantId } = deleteConsultantSchema.parse(json);

    const result = await AdminService.softDeleteConsultant(auth.user.id, consultantId);
    return NextResponse.json(result);
  } catch (err: unknown) {
    const status = err instanceof z.ZodError ? 400 : 500;
    const message = err instanceof Error ? err.message : 'Failed to delete consultant';
    return NextResponse.json({ error: message }, { status });
  }
}
