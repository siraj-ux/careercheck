import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/server/auth/session';

export async function requireSetterOrAdmin() {
  const user = await getCurrentUser();
  if (!user) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  if (user.role !== 'setter' && user.role !== 'admin') {
    return {
      error: NextResponse.json(
        { error: 'Forbidden: Setter or Admin access only' },
        { status: 403 }
      ),
    };
  }
  return { user };
}
