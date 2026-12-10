import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { getCurrentUser } from '@/server/auth/session';
import { users, studentProfiles } from '@/server/db/schema/users';
import { testSessions } from '@/server/db/schema/tests';
import { roadmaps, roadmapMilestones, consultantPlanInputs } from '@/server/db/schema/roadmaps';
import { notes } from '@/server/db/schema/consultants';
import {
  assertConsultantAccessToStudent,
  ConsultantForbiddenError,
} from '@/server/consultants/service';
import {
  getCompletedResultRecord,
  getFullReportForAdmin,
  getReportDataForUser,
  hasCompletedAllTestStages,
  ReportPayload,
} from '@/server/scoring/service';
import {
  generateFinalReportPdf,
  PdfCareerPlanStrategy,
  PdfNote,
  PdfRoadmapMilestone,
} from '@/server/reports/pdf';
import { getStudentMarklistsMeta } from '@/server/profile/marklists';
import { parseTermMarksJson } from '@/lib/auth/signupSchema';
import { parseJsonStringList } from '@/lib/roadmaps/careerPlanSchema';

const pdfQuerySchema = z.object({
  studentId: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
});

function parseStringArray(jsonStr: string | null | undefined): string[] {
  if (!jsonStr) return [];
  try {
    const parsed = JSON.parse(jsonStr);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = req.nextUrl.searchParams;
    const parsed = pdfQuerySchema.safeParse({
      studentId: searchParams.get('studentId') || undefined,
      sessionId: searchParams.get('sessionId') || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid query parameters' }, { status: 400 });
    }

    const { studentId: requestedStudentId, sessionId } = parsed.data;
    let targetStudentId: string;
    let report: ReportPayload | null = null;
    let includeUnpublishedRoadmap = false;

    if (user.role === 'student') {
      if (requestedStudentId && requestedStudentId !== user.id) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      targetStudentId = user.id;

      // Require full completed test session before allowing PDF download
      const [completedSession] = sessionId
        ? await db
            .select({ id: testSessions.id })
            .from(testSessions)
            .where(
              and(
                eq(testSessions.id, sessionId),
                eq(testSessions.userId, targetStudentId),
                eq(testSessions.status, 'completed')
              )
            )
            .limit(1)
        : await db
            .select({ id: testSessions.id })
            .from(testSessions)
            .where(and(eq(testSessions.userId, targetStudentId), eq(testSessions.status, 'completed')))
            .orderBy(desc(testSessions.updatedAt))
            .limit(1);

      if (!completedSession) {
        return NextResponse.json(
          { error: 'Final report download is only available after completing the full test.' },
          { status: 404 }
        );
      }

      if (!(await hasCompletedAllTestStages(completedSession.id))) {
        return NextResponse.json(
          { error: 'Final report download is only available after completing all stages of the test.' },
          { status: 404 }
        );
      }

      const completedResult = await getCompletedResultRecord(targetStudentId, completedSession.id);
      if (!completedResult) {
        // Calculate only for the verified completed session
        report = await getReportDataForUser(targetStudentId, completedSession.id);
      } else {
        report = await getReportDataForUser(targetStudentId, completedResult.sessionId);
      }
    } else if (user.role === 'consultant') {
      if (!requestedStudentId) {
        return NextResponse.json({ error: 'studentId is required for consultant download' }, { status: 400 });
      }
      await assertConsultantAccessToStudent(user.id, requestedStudentId, 'download_report_pdf');
      targetStudentId = requestedStudentId;
      includeUnpublishedRoadmap = true;
      report = await getFullReportForAdmin(targetStudentId);
    } else if (user.role === 'admin') {
      if (!requestedStudentId) {
        return NextResponse.json({ error: 'studentId is required for admin download' }, { status: 400 });
      }
      targetStudentId = requestedStudentId;
      includeUnpublishedRoadmap = true;
      report = await getFullReportForAdmin(targetStudentId);
    } else {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (!report || !(await hasCompletedAllTestStages(report.sessionId))) {
      return NextResponse.json(
        { error: 'Final report download is only available after completing all stages of the test.' },
        { status: 404 }
      );
    }

    const [studentUser] = await db
      .select()
      .from(users)
      .where(eq(users.id, targetStudentId))
      .limit(1);

    if (!studentUser) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 });
    }

    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, targetStudentId))
      .limit(1);

    const marklists = await getStudentMarklistsMeta(targetStudentId);

    let primaryRoadmap: PdfRoadmapMilestone[] = [];
    let backupRoadmap: PdfRoadmapMilestone[] = [];
    let sharedNotes: PdfNote[] = [];
    let careerPlanStrategy: PdfCareerPlanStrategy | null = null;

    // Gate roadmaps, 10-year career plan & counselor notes on paid plan (or consultant/admin preview)
    if (!report.isLocked) {
      const roadmapRows = await db
        .select()
        .from(roadmaps)
        .where(
          includeUnpublishedRoadmap
            ? eq(roadmaps.studentId, targetStudentId)
            : and(eq(roadmaps.studentId, targetStudentId), eq(roadmaps.isPublished, 1))
        );

      const primaryRow = roadmapRows.find((r) => r.planType === 'primary');
      const backupRow = roadmapRows.find((r) => r.planType === 'backup');

      if (primaryRow) {
        primaryRoadmap = await db
          .select({
            title: roadmapMilestones.title,
            type: roadmapMilestones.type,
            deadline: roadmapMilestones.deadline,
            status: roadmapMilestones.status,
            description: roadmapMilestones.description,
            yearNumber: roadmapMilestones.yearNumber,
            stageLabel: roadmapMilestones.stageLabel,
            expectedOutcome: roadmapMilestones.expectedOutcome,
            estimatedCostBand: roadmapMilestones.estimatedCostBand,
          })
          .from(roadmapMilestones)
          .where(eq(roadmapMilestones.roadmapId, primaryRow.id))
          .orderBy(asc(roadmapMilestones.yearNumber), asc(roadmapMilestones.orderIndex));
      }

      if (backupRow) {
        backupRoadmap = await db
          .select({
            title: roadmapMilestones.title,
            type: roadmapMilestones.type,
            deadline: roadmapMilestones.deadline,
            status: roadmapMilestones.status,
            description: roadmapMilestones.description,
            yearNumber: roadmapMilestones.yearNumber,
            stageLabel: roadmapMilestones.stageLabel,
            expectedOutcome: roadmapMilestones.expectedOutcome,
            estimatedCostBand: roadmapMilestones.estimatedCostBand,
          })
          .from(roadmapMilestones)
          .where(eq(roadmapMilestones.roadmapId, backupRow.id))
          .orderBy(asc(roadmapMilestones.yearNumber), asc(roadmapMilestones.orderIndex));
      }

      const [planInputRow] = await db
        .select()
        .from(consultantPlanInputs)
        .where(eq(consultantPlanInputs.studentId, targetStudentId))
        .orderBy(desc(consultantPlanInputs.updatedAt))
        .limit(1);

      if (planInputRow || primaryRow || backupRow) {
        careerPlanStrategy = {
          primaryTitle: primaryRow?.title ?? null,
          primaryVision: primaryRow?.visionSummary ?? null,
          backupTitle: backupRow?.title ?? null,
          backupVision: backupRow?.visionSummary ?? null,
          targetCareer: planInputRow?.targetCareer ?? null,
          backupCareer: planInputRow?.backupCareer ?? null,
          studyGeography: planInputRow?.studyGeography ?? null,
          postDegreeTrack: planInputRow?.postDegreeTrack ?? null,
          targetExams: parseJsonStringList(planInputRow?.targetExamsJson),
          skillGaps: parseJsonStringList(planInputRow?.skillGapsJson),
          consultantSummary: planInputRow?.consultantSummary ?? null,
        };
      }

      sharedNotes = await db
        .select({
          body: notes.body,
          createdAt: notes.createdAt,
          visibility: notes.visibility,
        })
        .from(notes)
        .where(and(eq(notes.studentId, targetStudentId), eq(notes.visibility, 'shared')))
        .orderBy(desc(notes.createdAt));
    }

    const pdfBytes = await generateFinalReportPdf({
      student: {
        name: studentUser.name,
        phone: studentUser.phone,
        plan: studentUser.plan,
        level: studentUser.level,
        dob: studentUser.dob,
        place: studentUser.place,
        registeringAs: studentUser.registeringAs,
        educationLevel: studentUser.educationLevel,
        currentClass: studentUser.currentClass,
        course: profile?.pgDegree ?? null,
        board: profile?.board ?? null,
        stream: profile?.stream ?? null,
        marksPercent: profile?.marksPercent ?? null,
        pgSpecialisation: profile?.pgSpecialisation ?? null,
        pgGradYear: profile?.pgGradYear ?? null,
        pgCgpaOrPercent: profile?.pgCgpaOrPercent ?? null,
        termMarksType: profile?.termMarksType ?? null,
        termMarks: parseTermMarksJson(profile?.termMarksJson),
        marklists,
        interests: parseStringArray(profile?.interestsJson),
        preferredCities: parseStringArray(profile?.preferredCitiesJson),
      },
      report,
      primaryRoadmap,
      backupRoadmap,
      sharedNotes,
      careerPlanStrategy,
    });

    const safeBaseName = (studentUser.name || 'Student')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'Student';
    const filename = `CareerChecks-Report-${safeBaseName}.pdf`;

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    if (error instanceof ConsultantForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    console.error('Error generating PDF report:', error);
    return NextResponse.json({ error: 'Failed to generate PDF report' }, { status: 500 });
  }
}
