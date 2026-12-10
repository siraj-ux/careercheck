import { NextResponse } from 'next/server';
import { z } from 'zod';
import { and, eq } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { getCurrentUser } from '@/server/auth/session';
import { roadmaps, roadmapMilestones } from '@/server/db/schema/roadmaps';

const milestoneStatusSchema = z.object({
  milestoneId: z.string().min(1),
  status: z.enum(['pending', 'in_progress', 'completed']),
});

export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (user.role !== 'student') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    if (user.plan !== 'paid') {
      return NextResponse.json(
        { error: 'Career Plan subscription is required to update milestones.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = milestoneStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid milestone status update' }, { status: 400 });
    }

    const [ownedMilestone] = await db
      .select({
        id: roadmapMilestones.id,
        roadmapId: roadmapMilestones.roadmapId,
      })
      .from(roadmapMilestones)
      .innerJoin(roadmaps, eq(roadmapMilestones.roadmapId, roadmaps.id))
      .where(
        and(
          eq(roadmapMilestones.id, parsed.data.milestoneId),
          eq(roadmaps.studentId, user.id),
          eq(roadmaps.isPublished, 1)
        )
      )
      .limit(1);

    if (!ownedMilestone) {
      return NextResponse.json({ error: 'Milestone not found' }, { status: 404 });
    }

    const now = new Date().toISOString();
    await db
      .update(roadmapMilestones)
      .set({ status: parsed.data.status, updatedAt: now })
      .where(eq(roadmapMilestones.id, ownedMilestone.id));

    return NextResponse.json({
      success: true,
      milestoneId: ownedMilestone.id,
      status: parsed.data.status,
    });
  } catch (error) {
    console.error('Error updating milestone status:', error);
    return NextResponse.json({ error: 'Failed to update milestone status' }, { status: 500 });
  }
}
