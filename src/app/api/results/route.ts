import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { studentProfiles } from '@/server/db/schema/users';
import { roadmaps, roadmapMilestones, consultantPlanInputs } from '@/server/db/schema/roadmaps';
import { getCurrentUser } from '@/server/auth/session';
import { getReportDataForUser, hasCompletedAllTestStages } from '@/server/scoring/service';
import { getStudentMarklistsMeta } from '@/server/profile/marklists';
import { formatEducationSummary, parseTermMarksJson } from '@/lib/auth/signupSchema';
import { parseJsonStringList } from '@/lib/roadmaps/careerPlanSchema';
import { and, asc, desc } from 'drizzle-orm';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = (req.nextUrl ?? new URL(req.url)).searchParams;
    const sessionId = searchParams.get('sessionId');

    const report = await getReportDataForUser(user.id, sessionId);
    if (!report) {
      return NextResponse.json(
        { error: 'No assessment results found. Please complete the test first.' },
        { status: 404 }
      );
    }

    const hasCompletedAllStages = await hasCompletedAllTestStages(report.sessionId);

    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, user.id))
      .limit(1);

    const marklists = await getStudentMarklistsMeta(user.id);
    const termMarks = parseTermMarksJson(profile?.termMarksJson);
    const educationSummary = formatEducationSummary({
      educationLevel: user.educationLevel,
      currentClass: user.currentClass,
      course: profile?.pgDegree ?? null,
      level: user.level,
    });

    // Gate published 10-year career plan strictly on unlocked paid report
    let careerPlan: {
      targetCareer: string | null;
      backupCareer: string | null;
      studyGeography: string | null;
      postDegreeTrack: string | null;
      targetExams: string[];
      skillGaps: string[];
      consultantSummary: string | null;
      primary: {
        title: string | null;
        visionSummary: string | null;
        horizonYears: number;
        milestones: (typeof roadmapMilestones.$inferSelect)[];
      } | null;
      backup: {
        title: string | null;
        visionSummary: string | null;
        horizonYears: number;
        milestones: (typeof roadmapMilestones.$inferSelect)[];
      } | null;
    } | null = null;

    if (!report.isLocked) {
      const publishedRoadmaps = await db
        .select()
        .from(roadmaps)
        .where(and(eq(roadmaps.studentId, user.id), eq(roadmaps.isPublished, 1)));

      if (publishedRoadmaps.length > 0) {
        const primaryRow = publishedRoadmaps.find((r) => r.planType === 'primary');
        const backupRow = publishedRoadmaps.find((r) => r.planType === 'backup');

        const [primaryMilestones, backupMilestones, [planInputRow]] = await Promise.all([
          primaryRow
            ? db
                .select()
                .from(roadmapMilestones)
                .where(eq(roadmapMilestones.roadmapId, primaryRow.id))
                .orderBy(asc(roadmapMilestones.yearNumber), asc(roadmapMilestones.orderIndex))
            : Promise.resolve([]),
          backupRow
            ? db
                .select()
                .from(roadmapMilestones)
                .where(eq(roadmapMilestones.roadmapId, backupRow.id))
                .orderBy(asc(roadmapMilestones.yearNumber), asc(roadmapMilestones.orderIndex))
            : Promise.resolve([]),
          db
            .select()
            .from(consultantPlanInputs)
            .where(eq(consultantPlanInputs.studentId, user.id))
            .orderBy(desc(consultantPlanInputs.updatedAt))
            .limit(1),
        ]);

        careerPlan = {
          targetCareer: planInputRow?.targetCareer ?? null,
          backupCareer: planInputRow?.backupCareer ?? null,
          studyGeography: planInputRow?.studyGeography ?? null,
          postDegreeTrack: planInputRow?.postDegreeTrack ?? null,
          targetExams: parseJsonStringList(planInputRow?.targetExamsJson),
          skillGaps: parseJsonStringList(planInputRow?.skillGapsJson),
          consultantSummary: planInputRow?.consultantSummary ?? null,
          primary: primaryRow
            ? {
                title: primaryRow.title,
                visionSummary: primaryRow.visionSummary,
                horizonYears: primaryRow.horizonYears,
                milestones: primaryMilestones,
              }
            : null,
          backup: backupRow
            ? {
                title: backupRow.title,
                visionSummary: backupRow.visionSummary,
                horizonYears: backupRow.horizonYears,
                milestones: backupMilestones,
              }
            : null,
        };
      }
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        plan: user.plan,
        level: user.level,
      },
      report,
      hasCompletedAllStages,
      academic: {
        educationSummary,
        board: profile?.board ?? null,
        stream: profile?.stream ?? null,
        marksPercent: profile?.marksPercent ?? null,
        pgDegree: profile?.pgDegree ?? null,
        pgSpecialisation: profile?.pgSpecialisation ?? null,
        pgGradYear: profile?.pgGradYear ?? null,
        pgCgpaOrPercent: profile?.pgCgpaOrPercent ?? null,
        termMarksType: profile?.termMarksType ?? null,
        termMarks,
        marklists,
      },
      careerPlan,
    });
  } catch (error) {
    console.error('Error fetching results report:', error);
    return NextResponse.json({ error: 'Failed to retrieve assessment report' }, { status: 500 });
  }
}
