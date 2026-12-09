import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { eq, inArray } from 'drizzle-orm';
import { PDFDocument } from 'pdf-lib';
import { db } from '@/server/db/client';
import { users, studentProfiles } from '@/server/db/schema/users';
import { testSessions, testSectionProgress, results } from '@/server/db/schema/tests';
import { careerMatches } from '@/server/db/schema/careers';
import { consultants } from '@/server/db/schema/consultants';
import { roadmaps, roadmapMilestones } from '@/server/db/schema/roadmaps';
import { auditLogs } from '@/server/db/schema/system';
import { generateFinalReportPdf } from '@/server/reports/pdf';
import { getReportDataForUser, hasStudentCompletedTest } from '@/server/scoring/service';
import { ConsultantService } from '@/server/consultants/service';

const mockUserRef: {
  current: {
    id: string;
    phone: string;
    role: 'student' | 'consultant' | 'admin';
    name: string | null;
    level: 'UG' | 'PG' | null;
    plan: 'free' | 'paid';
    dob: string | null;
  } | null;
} = { current: null };

vi.mock('@/server/auth/session', async () => {
  const actual = await vi.importActual<typeof import('@/server/auth/session')>('@/server/auth/session');
  return {
    ...actual,
    getCurrentUser: vi.fn(async () => mockUserRef.current),
  };
});

import { GET as downloadPdfRoute } from '@/app/api/reports/pdf/route';
import { GET as dashboardGetRoute } from '@/app/api/dashboard/route';
import { GET as resultsGetRoute } from '@/app/api/results/route';

describe('Student & Consultant Final Report PDF Download', () => {
  const tag = crypto.randomUUID().slice(0, 8);
  const freeStudentId = `usr-pdf-free-${tag}`;
  const paidStudentId = `usr-pdf-paid-${tag}`;
  const pendingStudentId = `usr-pdf-pend-${tag}`;
  const incompleteStudentId = `usr-pdf-incomp-${tag}`;
  const unassignedStudentId = `usr-pdf-unass-${tag}`;
  const consultantUserId = `usr-pdf-cns-${tag}`;
  const consultantId = `cns-pdf-${tag}`;
  const allUserIds = [
    freeStudentId,
    paidStudentId,
    pendingStudentId,
    incompleteStudentId,
    unassignedStudentId,
    consultantUserId,
  ];

  const freeSessionId = `ses-pdf-free-${tag}`;
  const paidSessionId = `ses-pdf-paid-${tag}`;
  const incompleteSessionId = `ses-pdf-incomp-${tag}`;
  const paidRoadmapId = `rm-pdf-paid-${tag}`;

  beforeAll(async () => {
    const now = new Date().toISOString();

    await db.insert(users).values([
      {
        id: consultantUserId,
        phone: `+9198901${crypto.randomInt(10000, 99999)}`,
        role: 'consultant',
        plan: 'paid',
        name: 'PDF Test Mentor',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: freeStudentId,
        phone: `+9198902${crypto.randomInt(10000, 99999)}`,
        role: 'student',
        plan: 'free',
        level: 'UG',
        name: 'Free PDF Student',
        educationLevel: 'School',
        currentClass: 12,
        registeringAs: 'student',
        place: 'Kochi',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: paidStudentId,
        phone: `+9198903${crypto.randomInt(10000, 99999)}`,
        role: 'student',
        plan: 'paid',
        level: 'UG',
        name: 'Paid PDF Student',
        educationLevel: 'UG',
        currentClass: 3,
        registeringAs: 'parent',
        place: 'Bangalore',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: pendingStudentId,
        phone: `+9198904${crypto.randomInt(10000, 99999)}`,
        role: 'student',
        plan: 'paid',
        level: 'UG',
        name: 'Pending Test Student',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: incompleteStudentId,
        phone: `+9198906${crypto.randomInt(10000, 99999)}`,
        role: 'student',
        plan: 'paid',
        level: 'UG',
        name: 'Incomplete Stopped Student',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: unassignedStudentId,
        phone: `+9198905${crypto.randomInt(10000, 99999)}`,
        role: 'student',
        plan: 'paid',
        level: 'UG',
        name: 'Other Student',
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await db.insert(consultants).values({
      id: consultantId,
      userId: consultantUserId,
      title: 'Senior Counselor',
      credentialsJson: JSON.stringify(['M.Sc Psychology']),
      bio: 'Career mentor',
      languagesJson: JSON.stringify(['English']),
      specialisationsJson: JSON.stringify(['STEM']),
      createdAt: now,
      updatedAt: now,
    });

    await db.insert(studentProfiles).values([
      {
        id: crypto.randomUUID(),
        userId: freeStudentId,
        board: 'CBSE',
        stream: 'Science PCM',
        marksPercent: 85,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        userId: paidStudentId,
        assignedConsultantId: consultantId,
        pgDegree: 'B.Tech',
        interestsJson: JSON.stringify(['Software & AI']),
        preferredCitiesJson: JSON.stringify(['Bangalore', 'Kochi']),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        userId: unassignedStudentId,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        userId: incompleteStudentId,
        assignedConsultantId: consultantId,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await db.insert(testSessions).values([
      {
        id: freeSessionId,
        userId: freeStudentId,
        level: 'UG',
        status: 'completed',
        completedAt: now,
        updatedAt: now,
      },
      {
        id: paidSessionId,
        userId: paidStudentId,
        level: 'UG',
        status: 'completed',
        completedAt: now,
        updatedAt: now,
      },
      {
        id: incompleteSessionId,
        userId: incompleteStudentId,
        level: 'UG',
        status: 'in_progress',
        currentSection: 'aptitude',
        updatedAt: now,
      },
    ]);

    const radarJson = JSON.stringify({ R: 65, I: 88, A: 72, S: 54, E: 60, C: 48 });
    const aptJson = JSON.stringify({ logical: 85, verbal: 75, spatial: 70, overall: 77 });
    const persJson = JSON.stringify({
      reserved_outgoing: 45,
      spontaneous_organised: 62,
      practical_imaginative: 38,
      competitive_collaborative: 55,
      calm_sensitive: 48,
    });
    const valuesJson = JSON.stringify(['Learning', 'Impact', 'Autonomy']);

    const freeResultId = `res-pdf-free-${tag}`;
    const paidResultId = `res-pdf-paid-${tag}`;

    await db.insert(results).values([
      {
        id: freeResultId,
        sessionId: freeSessionId,
        userId: freeStudentId,
        riasecCode: 'IAR',
        radarScoresJson: radarJson,
        aptitudeScoresJson: aptJson,
        personalitySpectrumsJson: persJson,
        topValuesJson: valuesJson,
        createdAt: now,
      },
      {
        id: paidResultId,
        sessionId: paidSessionId,
        userId: paidStudentId,
        riasecCode: 'IAR',
        radarScoresJson: radarJson,
        aptitudeScoresJson: aptJson,
        personalitySpectrumsJson: persJson,
        topValuesJson: valuesJson,
        createdAt: now,
      },
      {
        id: `res-pdf-incomp-${tag}`,
        sessionId: incompleteSessionId,
        userId: incompleteStudentId,
        riasecCode: 'IAR',
        radarScoresJson: radarJson,
        aptitudeScoresJson: aptJson,
        personalitySpectrumsJson: persJson,
        topValuesJson: valuesJson,
        createdAt: now,
      },
    ]);

    await db.insert(careerMatches).values({
      id: crypto.randomUUID(),
      resultId: paidResultId,
      userId: paidStudentId,
      cluster: 'Engineering & AI',
      title: 'Machine Learning Engineer',
      fitPercent: 92,
      reasonsJson: JSON.stringify(['Strong Investigative & logical profile.']),
      consultantStatus: 'accepted',
      createdAt: now,
      updatedAt: now,
    });

    await db.insert(roadmaps).values({
      id: paidRoadmapId,
      studentId: paidStudentId,
      consultantId,
      planType: 'primary',
      isPublished: 1,
      publishedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    await db.insert(roadmapMilestones).values({
      id: crypto.randomUUID(),
      roadmapId: paidRoadmapId,
      orderIndex: 1,
      type: 'prep',
      title: 'Complete JEE & Data Portfolio Prep',
      description: 'Focus on calculus and Python mini-project.',
      deadline: '2027-02-15',
      status: 'in_progress',
      createdAt: now,
      updatedAt: now,
    });
  });

  afterAll(async () => {
    await db.delete(auditLogs).where(inArray(auditLogs.actorId, allUserIds));
    await db.delete(roadmapMilestones).where(eq(roadmapMilestones.roadmapId, paidRoadmapId));
    await db.delete(roadmaps).where(eq(roadmaps.id, paidRoadmapId));
    await db.delete(careerMatches).where(inArray(careerMatches.userId, allUserIds));
    await db.delete(results).where(inArray(results.userId, allUserIds));
    await db
      .delete(testSectionProgress)
      .where(inArray(testSectionProgress.sessionId, [freeSessionId, paidSessionId, incompleteSessionId]));
    await db.delete(testSessions).where(inArray(testSessions.userId, allUserIds));
    await db.delete(studentProfiles).where(inArray(studentProfiles.userId, allUserIds));
    await db.delete(consultants).where(eq(consultants.id, consultantId));
    await db.delete(users).where(inArray(users.id, allUserIds));
  });

  it('rejects unauthenticated requests with 401 and pending tests with 404', async () => {
    mockUserRef.current = null;
    const unauthRes = await downloadPdfRoute(new NextRequest('http://localhost/api/reports/pdf'));
    expect(unauthRes.status).toBe(401);

    mockUserRef.current = {
      id: pendingStudentId,
      phone: '+919890400000',
      role: 'student',
      name: 'Pending Test Student',
      level: 'UG',
      plan: 'paid',
      dob: null,
    };
    const pendingRes = await downloadPdfRoute(new NextRequest('http://localhost/api/reports/pdf'));
    expect(pendingRes.status).toBe(404);
  });

  it('prevents students from downloading another student PDF (403) and generates valid PDF for free & paid students', async () => {
    // Free student cannot pass foreign studentId
    mockUserRef.current = {
      id: freeStudentId,
      phone: '+919890200000',
      role: 'student',
      name: 'Free PDF Student',
      level: 'UG',
      plan: 'free',
      dob: null,
    };
    const forbiddenRes = await downloadPdfRoute(
      new NextRequest(`http://localhost/api/reports/pdf?studentId=${paidStudentId}`)
    );
    expect(forbiddenRes.status).toBe(403);

    // Free student gets valid PDF containing only gated summary
    const freeReport = await getReportDataForUser(freeStudentId);
    expect(freeReport?.isLocked).toBe(true);
    const freeRes = await downloadPdfRoute(new NextRequest('http://localhost/api/reports/pdf'));
    expect(freeRes.status).toBe(200);
    expect(freeRes.headers.get('Content-Type')).toBe('application/pdf');
    expect(freeRes.headers.get('Content-Disposition')).toContain('Free-PDF-Student.pdf');

    const freeBytes = new Uint8Array(await freeRes.arrayBuffer());
    const freeDoc = await PDFDocument.load(freeBytes);
    expect(freeDoc.getPageCount()).toBeGreaterThanOrEqual(1);

    // Paid student with all 4 UG stages completed gets hasCompletedAllStages=true and full PDF
    const now = new Date().toISOString();
    await db.insert(testSectionProgress).values([
      { id: crypto.randomUUID(), sessionId: paidSessionId, section: 'interests', startedAt: now, submittedAt: now },
      { id: crypto.randomUUID(), sessionId: paidSessionId, section: 'aptitude', startedAt: now, submittedAt: now },
      { id: crypto.randomUUID(), sessionId: paidSessionId, section: 'personality', startedAt: now, submittedAt: now },
      { id: crypto.randomUUID(), sessionId: paidSessionId, section: 'values', startedAt: now, submittedAt: now },
    ]);

    mockUserRef.current = {
      id: paidStudentId,
      phone: '+919890300000',
      role: 'student',
      name: 'Paid PDF Student',
      level: 'UG',
      plan: 'paid',
      dob: null,
    };
    const resultsRes = await resultsGetRoute(new NextRequest('http://localhost/api/results'));
    const resultsJson = await resultsRes.json();
    expect(resultsRes.status).toBe(200);
    expect(resultsJson.hasCompletedAllStages).toBe(true);
    expect(await hasStudentCompletedTest(paidStudentId)).toBe(true);
    expect(await hasStudentCompletedTest(freeStudentId)).toBe(true);
    expect(await hasStudentCompletedTest(pendingStudentId)).toBe(false);

    const paidRes = await downloadPdfRoute(new NextRequest('http://localhost/api/reports/pdf'));
    expect(paidRes.status).toBe(200);
    expect(paidRes.headers.get('Content-Type')).toBe('application/pdf');
    const paidBytes = new Uint8Array(await paidRes.arrayBuffer());
    const paidDoc = await PDFDocument.load(paidBytes);
    expect(paidDoc.getPageCount()).toBeGreaterThanOrEqual(1);
    expect(paidBytes.length).toBeGreaterThan(freeBytes.length);
  });

  it('allows consultant to download assigned student PDF and blocks unassigned students with 403', async () => {
    mockUserRef.current = {
      id: consultantUserId,
      phone: '+919890100000',
      role: 'consultant',
      name: 'PDF Test Mentor',
      level: null,
      plan: 'paid',
      dob: null,
    };

    const missingIdRes = await downloadPdfRoute(new NextRequest('http://localhost/api/reports/pdf'));
    expect(missingIdRes.status).toBe(400);

    const unassignedRes = await downloadPdfRoute(
      new NextRequest(`http://localhost/api/reports/pdf?studentId=${unassignedStudentId}`)
    );
    expect(unassignedRes.status).toBe(403);

    const assignedRes = await downloadPdfRoute(
      new NextRequest(`http://localhost/api/reports/pdf?studentId=${paidStudentId}`)
    );
    expect(assignedRes.status).toBe(200);
    expect(assignedRes.headers.get('Content-Type')).toBe('application/pdf');
    expect(assignedRes.headers.get('Content-Disposition')).toContain('Paid-PDF-Student.pdf');

    const bytes = new Uint8Array(await assignedRes.arrayBuffer());
    const pdfDoc = await PDFDocument.load(bytes);
    expect(pdfDoc.getPageCount()).toBeGreaterThanOrEqual(1);
  });

  it('sanitizes special Unicode characters such as ₹ cleanly when generating PDFs', async () => {
    const report = await getReportDataForUser(paidStudentId);
    expect(report).not.toBeNull();
    const bytes = await generateFinalReportPdf({
      student: {
        name: 'Sana — Test ₹1,499',
        phone: '+919999999999',
        plan: 'paid',
        level: 'UG',
        dob: '2006-01-15',
        place: 'Kochi • Kerala',
        registeringAs: 'student',
        educationLevel: 'UG',
        currentClass: 2,
        course: 'B.Tech',
      },
      report: report!,
    });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(1);
  });

  it('hides report download option and returns 404 when student has NOT completed all stages of the test', async () => {
    // Student with only partial stages completed gets hasCompletedAllStages = false on /api/results
    const now = new Date().toISOString();
    await db.insert(testSectionProgress).values([
      { id: crypto.randomUUID(), sessionId: incompleteSessionId, section: 'interests', startedAt: now, submittedAt: now },
      { id: crypto.randomUUID(), sessionId: incompleteSessionId, section: 'aptitude', startedAt: now, submittedAt: null },
    ]);

    mockUserRef.current = {
      id: incompleteStudentId,
      phone: '+919890600000',
      role: 'student',
      name: 'Incomplete Stopped Student',
      level: 'UG',
      plan: 'paid',
      dob: null,
    };
    const resultsJson = await (
      await resultsGetRoute(new NextRequest('http://localhost/api/results'))
    ).json();
    expect(resultsJson.hasCompletedAllStages).toBe(false);

    const dashJson = await (await dashboardGetRoute()).json();
    expect(dashJson.hasCompletedTest).toBe(false);
    expect(await hasStudentCompletedTest(incompleteStudentId)).toBe(false);

    const studentPdfRes = await downloadPdfRoute(new NextRequest('http://localhost/api/reports/pdf'));
    expect(studentPdfRes.status).toBe(404);

    // Consultant dashboard & 360 also mark incomplete test as not completed and block PDF download
    const cnsDash = await ConsultantService.getDashboard(consultantUserId);
    const incompRow = cnsDash.studentTable.find((s) => s.studentId === incompleteStudentId);
    expect(incompRow).toBeDefined();
    expect(incompRow!.isTestCompleted).toBe(false);

    const cns360 = await ConsultantService.getStudent360(consultantUserId, incompleteStudentId);
    expect(cns360.result).toBeNull();

    mockUserRef.current = {
      id: consultantUserId,
      phone: '+919890100000',
      role: 'consultant',
      name: 'PDF Test Mentor',
      level: null,
      plan: 'paid',
      dob: null,
    };
    const cnsPdfRes = await downloadPdfRoute(
      new NextRequest(`http://localhost/api/reports/pdf?studentId=${incompleteStudentId}`)
    );
    expect(cnsPdfRes.status).toBe(404);
  });
});
