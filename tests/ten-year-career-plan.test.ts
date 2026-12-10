import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import crypto from 'crypto';
import { inArray, or } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { consultants } from '@/server/db/schema/consultants';
import { auditLogs, notifications } from '@/server/db/schema/system';
import { consultantPlanInputs, roadmapMilestones, roadmaps } from '@/server/db/schema/roadmaps';
import { results, testSessions } from '@/server/db/schema/tests';
import { studentProfiles, users } from '@/server/db/schema/users';
import { generateTenYearCareerPlanDrafts } from '@/server/roadmaps/careerPlanGenerator';
import { generateFinalReportPdf } from '@/server/reports/pdf';

const mockUserRef: {
  current: {
    id: string;
    phone: string;
    role: 'student' | 'consultant' | 'admin';
    name: string | null;
    level: 'UG' | 'PG' | null;
    plan: 'free' | 'paid';
    dob: string | null;
    place: string | null;
    registeringAs: 'student' | 'parent' | null;
    educationLevel: 'School' | 'UG' | null;
    currentClass: number | null;
  } | null;
} = { current: null };

vi.mock('@/server/auth/session', async () => {
  const actual = await vi.importActual<typeof import('@/server/auth/session')>('@/server/auth/session');
  return {
    ...actual,
    getCurrentUser: vi.fn(async () => mockUserRef.current),
  };
});

import { POST as careerPlanPostRoute } from '@/app/api/consultant/students/[studentId]/career-plan/route';
import { POST as roadmapPostRoute } from '@/app/api/consultant/students/[studentId]/roadmap/route';
import { GET as dashboardGetRoute } from '@/app/api/dashboard/route';
import { PATCH as milestonePatchRoute } from '@/app/api/dashboard/roadmap-milestone/route';
import { GET as resultsGetRoute } from '@/app/api/results/route';

describe('10-Year Student Career Plan Engine, Consultant Workflow & Gating', () => {
  const paidStudentId = `usr-10yr-paid-${crypto.randomInt(1000, 9999)}`;
  const freeStudentId = `usr-10yr-free-${crypto.randomInt(1000, 9999)}`;
  const assignedCnsUserId = `usr-10yr-cns1-${crypto.randomInt(1000, 9999)}`;
  const otherCnsUserId = `usr-10yr-cns2-${crypto.randomInt(1000, 9999)}`;
  const assignedCnsId = `cns-10yr-1-${crypto.randomInt(1000, 9999)}`;
  const otherCnsId = `cns-10yr-2-${crypto.randomInt(1000, 9999)}`;
  const paidSessionId = `sess-10yr-${crypto.randomInt(1000, 9999)}`;
  const freeSessionId = `sess-10yr-free-${crypto.randomInt(1000, 9999)}`;
  const createdUserIds = [paidStudentId, freeStudentId, assignedCnsUserId, otherCnsUserId];

  beforeAll(async () => {
    const now = new Date().toISOString();
    await db.insert(users).values([
      {
        id: paidStudentId,
        phone: `+9198501${crypto.randomInt(10000, 99999)}`,
        role: 'student',
        plan: 'paid',
        level: 'UG',
        name: 'Riya Sharma',
        educationLevel: 'School',
        currentClass: 11,
        registeringAs: 'student',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: freeStudentId,
        phone: `+9198502${crypto.randomInt(10000, 99999)}`,
        role: 'student',
        plan: 'free',
        level: 'UG',
        name: 'Free Plan Student',
        educationLevel: 'School',
        currentClass: 10,
        registeringAs: 'student',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: assignedCnsUserId,
        phone: `+9198503${crypto.randomInt(10000, 99999)}`,
        role: 'consultant',
        plan: 'free',
        name: 'Assigned Counselor',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: otherCnsUserId,
        phone: `+9198504${crypto.randomInt(10000, 99999)}`,
        role: 'consultant',
        plan: 'free',
        name: 'Unassigned Counselor',
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await db.insert(consultants).values([
      {
        id: assignedCnsId,
        userId: assignedCnsUserId,
        title: 'Senior Career Strategist',
        credentialsJson: JSON.stringify(['M.Sc Counseling']),
        bio: 'Helps students build 10-year roadmaps.',
        languagesJson: JSON.stringify(['English']),
        specialisationsJson: JSON.stringify(['Technology']),
        rating: 4.9,
        studentCount: 2,
        isActive: 1,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: otherCnsId,
        userId: otherCnsUserId,
        title: 'Other Strategist',
        credentialsJson: JSON.stringify(['MBA']),
        bio: 'Unassigned mentor',
        languagesJson: JSON.stringify(['English']),
        specialisationsJson: JSON.stringify(['Business']),
        rating: 4.5,
        studentCount: 0,
        isActive: 1,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await db.insert(studentProfiles).values([
      {
        id: crypto.randomUUID(),
        userId: paidStudentId,
        board: 'CBSE',
        stream: 'Science PCM',
        marksPercent: 89,
        interestsJson: JSON.stringify(['Software & AI', 'Engineering & Hardware']),
        preferredCitiesJson: JSON.stringify(['Bangalore', 'Kochi']),
        relocate: 1,
        budgetBand: '5-10L',
        budgetAmount: 750000,
        loanOpenness: 1,
        assignedConsultantId: assignedCnsId,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        userId: freeStudentId,
        board: 'CBSE',
        stream: 'Commerce',
        marksPercent: 82,
        assignedConsultantId: assignedCnsId,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await db.insert(testSessions).values([
      {
        id: paidSessionId,
        userId: paidStudentId,
        level: 'UG',
        status: 'completed',
        currentSection: 'values',
        currentQuestionIndex: 0,
        startedAt: now,
        completedAt: now,
        updatedAt: now,
      },
      {
        id: freeSessionId,
        userId: freeStudentId,
        level: 'UG',
        status: 'completed',
        currentSection: 'values',
        currentQuestionIndex: 0,
        startedAt: now,
        completedAt: now,
        updatedAt: now,
      },
    ]);

    await db.insert(results).values([
      {
        id: crypto.randomUUID(),
        sessionId: paidSessionId,
        userId: paidStudentId,
        riasecCode: 'IRA',
        radarScoresJson: JSON.stringify({ R: 74, I: 88, A: 68, S: 52, E: 50, C: 55 }),
        aptitudeScoresJson: JSON.stringify({ logical: 86, verbal: 72, spatial: 80, overall: 79 }),
        personalitySpectrumsJson: JSON.stringify({
          reserved_outgoing: 50,
          spontaneous_organised: 66,
          practical_imaginative: 72,
          competitive_collaborative: 60,
          calm_sensitive: 55,
        }),
        topValuesJson: JSON.stringify(['Innovation', 'Growth']),
        createdAt: now,
      },
      {
        id: crypto.randomUUID(),
        sessionId: freeSessionId,
        userId: freeStudentId,
        riasecCode: 'ECS',
        radarScoresJson: JSON.stringify({ R: 45, I: 52, A: 50, S: 68, E: 84, C: 75 }),
        aptitudeScoresJson: JSON.stringify({ logical: 74, verbal: 82, spatial: 60, overall: 72 }),
        personalitySpectrumsJson: JSON.stringify({
          reserved_outgoing: 68,
          spontaneous_organised: 62,
          practical_imaginative: 52,
          competitive_collaborative: 64,
          calm_sensitive: 58,
        }),
        topValuesJson: JSON.stringify(['Leadership']),
        createdAt: now,
      },
    ]);
  });

  afterAll(async () => {
    const rms = await db
      .select({ id: roadmaps.id })
      .from(roadmaps)
      .where(inArray(roadmaps.studentId, createdUserIds));
    const rmIds = rms.map((r) => r.id);
    if (rmIds.length > 0) {
      await db.delete(roadmapMilestones).where(inArray(roadmapMilestones.roadmapId, rmIds));
    }
    await db.delete(roadmaps).where(inArray(roadmaps.studentId, createdUserIds));
    await db
      .delete(consultantPlanInputs)
      .where(inArray(consultantPlanInputs.studentId, createdUserIds));
    await db.delete(notifications).where(inArray(notifications.userId, createdUserIds));
    await db
      .delete(auditLogs)
      .where(
        or(
          inArray(auditLogs.actorId, createdUserIds),
          inArray(auditLogs.targetUserId, createdUserIds)
        )
      );
    await db.delete(results).where(inArray(results.userId, createdUserIds));
    await db.delete(testSessions).where(inArray(testSessions.userId, createdUserIds));
    await db.delete(studentProfiles).where(inArray(studentProfiles.userId, createdUserIds));
    await db
      .delete(consultants)
      .where(inArray(consultants.id, [assignedCnsId, otherCnsId]));
    await db.delete(users).where(inArray(users.id, createdUserIds));
  });

  it('generates distinct 10-year drafts adapted to School Class 11 and UG Year 2 contexts', () => {
    const schoolDrafts = generateTenYearCareerPlanDrafts({
      student: { name: 'Riya', educationLevel: 'School', currentClass: 11, level: 'UG' },
      profile: {
        board: 'CBSE',
        stream: 'Science PCM',
        marksPercent: 89,
        preferredCities: ['Bangalore'],
        budgetBand: '5-10L',
        loanOpenness: true,
      },
      report: null,
      consultantInput: {
        targetCareer: 'Software & AI Engineer',
        backupCareer: 'Data Analytics Specialist',
        studyGeography: 'hybrid',
        postDegreeTrack: 'pg',
        targetExams: ['JEE Main', 'KCET'],
        skillGaps: ['DSA', 'Verbal Presentation'],
        familyConstraints: 'Prefer South India for UG',
        consultantSummary: 'Strong PCM & Investigative fit.',
      },
      baseYear: 2026,
    });

    expect(schoolDrafts.primary.horizonYears).toBe(10);
    expect(schoolDrafts.primary.title).toContain('Software & AI Engineer');
    expect(schoolDrafts.primary.milestones[0].yearNumber).toBe(1);
    expect(schoolDrafts.primary.milestones[schoolDrafts.primary.milestones.length - 1].yearNumber).toBe(9);
    expect(schoolDrafts.backup.title).toContain('Data Analytics Specialist');

    const ugDrafts = generateTenYearCareerPlanDrafts({
      student: { name: 'Karthik', educationLevel: 'UG', currentClass: 2, level: 'PG' },
      profile: {
        pgDegree: 'B.Tech',
        pgSpecialisation: 'Computer Science',
        marksPercent: 78,
        preferredCities: ['Hyderabad'],
        budgetBand: '5-10L',
        loanOpenness: false,
      },
      report: null,
      consultantInput: {
        targetCareer: 'ML Systems Architect',
        backupCareer: 'Backend Engineering Lead',
        studyGeography: 'india',
        postDegreeTrack: 'pg',
        targetExams: ['GATE'],
        skillGaps: ['Distributed Systems'],
        familyConstraints: null,
        consultantSummary: null,
      },
      baseYear: 2026,
    });

    expect(ugDrafts.primary.milestones[0].title).toContain('B.Tech');
    expect(ugDrafts.primary.milestones.some((m) => m.yearNumber === 10)).toBe(true);
  });

  it('allows assigned consultant to generate, publish, and export 10-year plan while blocking unassigned consultants and free students', async () => {
    const payload = {
      targetCareer: 'AI Systems Engineer',
      backupCareer: 'Product Engineer',
      studyGeography: 'india' as const,
      postDegreeTrack: 'job' as const,
      targetExams: ['JEE Main', 'CUET'],
      skillGaps: ['DSA', 'Portfolio'],
      familyConstraints: 'Prefer Bangalore or Kochi',
      consultantSummary: 'Focus on B.Tech CSE followed by high-impact engineering internships.',
      publish: false,
    };

    // Unassigned consultant blocked (403)
    mockUserRef.current = {
      id: otherCnsUserId,
      phone: '+919850400001',
      role: 'consultant',
      name: 'Unassigned Counselor',
      level: null,
      plan: 'free',
      dob: null,
      place: null,
      registeringAs: null,
      educationLevel: null,
      currentClass: null,
    };
    const forbiddenRes = await careerPlanPostRoute(
      new Request(`http://localhost/api/consultant/students/${paidStudentId}/career-plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
      { params: Promise.resolve({ studentId: paidStudentId }) }
    );
    expect(forbiddenRes.status).toBe(403);

    // Assigned consultant generates Primary + Backup drafts
    mockUserRef.current.id = assignedCnsUserId;
    const draftRes = await careerPlanPostRoute(
      new Request(`http://localhost/api/consultant/students/${paidStudentId}/career-plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
      { params: Promise.resolve({ studentId: paidStudentId }) }
    );
    expect(draftRes.status).toBe(200);
    const draftJson = await draftRes.json();
    expect(draftJson.success).toBe(true);
    expect(draftJson.primary.isPublished).toBe(false);
    expect(draftJson.primary.milestones.length).toBeGreaterThanOrEqual(5);

    // Consultant publishes Primary 10-year plan
    const publishRes = await roadmapPostRoute(
      new Request(`http://localhost/api/consultant/students/${paidStudentId}/roadmap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planType: 'primary',
          publish: true,
          horizonYears: 10,
          title: draftJson.primary.title,
          visionSummary: draftJson.primary.visionSummary,
          milestones: draftJson.primary.milestones,
        }),
      }),
      { params: Promise.resolve({ studentId: paidStudentId }) }
    );
    expect(publishRes.status).toBe(200);

    // Paid student sees 10-year plan on /api/dashboard & /api/results and can update milestone status
    mockUserRef.current = {
      id: paidStudentId,
      phone: '+919850100001',
      role: 'student',
      name: 'Riya Sharma',
      level: 'UG',
      plan: 'paid',
      dob: null,
      place: null,
      registeringAs: 'student',
      educationLevel: 'School',
      currentClass: 11,
    };

    const paidDashJson = await (await dashboardGetRoute()).json();
    expect(paidDashJson.roadmap.hasRoadmap).toBe(true);
    expect(paidDashJson.roadmap.consultantPlanSummary.targetCareer).toBe('AI Systems Engineer');
    expect(paidDashJson.roadmap.primary.length).toBeGreaterThanOrEqual(5);

    const firstMilestoneId = paidDashJson.roadmap.primary[0].id as string;
    const statusPatchRes = await milestonePatchRoute(
      new Request('http://localhost/api/dashboard/roadmap-milestone', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ milestoneId: firstMilestoneId, status: 'completed' }),
      })
    );
    expect(statusPatchRes.status).toBe(200);

    const paidResultsJson = await (
      await resultsGetRoute(new Request('http://localhost/api/results') as never)
    ).json();
    expect(paidResultsJson.careerPlan.targetCareer).toBe('AI Systems Engineer');
    expect(paidResultsJson.careerPlan.primary.milestones[0].status).toBe('completed');

    // Verify PDF generation includes 10-year plan strategy & milestones cleanly
    const pdfBytes = await generateFinalReportPdf({
      student: {
        name: 'Riya Sharma',
        phone: '+919850100001',
        plan: 'paid',
        level: 'UG',
        dob: null,
        place: null,
        registeringAs: 'student',
        educationLevel: 'School',
        currentClass: 11,
        board: 'CBSE',
        stream: 'Science PCM',
        marksPercent: 89,
      },
      report: paidResultsJson.report,
      primaryRoadmap: paidResultsJson.careerPlan.primary.milestones,
      backupRoadmap: [],
      careerPlanStrategy: paidResultsJson.careerPlan,
    });
    expect(Buffer.from(pdfBytes).subarray(0, 5).toString('ascii')).toBe('%PDF-');

    // Free student NEVER receives unlocked careerPlan or roadmap even if rows exist
    await db.insert(consultantPlanInputs).values({
      id: crypto.randomUUID(),
      studentId: freeStudentId,
      consultantId: assignedCnsId,
      targetCareer: 'Secret Paid Plan',
      studyGeography: 'india',
      postDegreeTrack: 'job',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    const freeRmId = crypto.randomUUID();
    await db.insert(roadmaps).values({
      id: freeRmId,
      studentId: freeStudentId,
      consultantId: assignedCnsId,
      planType: 'primary',
      horizonYears: 10,
      title: '10-Year Locked Plan',
      isPublished: 1,
      publishedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    await db.insert(roadmapMilestones).values({
      id: crypto.randomUUID(),
      roadmapId: freeRmId,
      orderIndex: 1,
      yearNumber: 1,
      type: 'prep',
      title: 'Hidden Paid Milestone',
      deadline: '2026-10-01',
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    mockUserRef.current = {
      id: freeStudentId,
      phone: '+919850200002',
      role: 'student',
      name: 'Free Plan Student',
      level: 'UG',
      plan: 'free',
      dob: null,
      place: null,
      registeringAs: 'student',
      educationLevel: 'School',
      currentClass: 10,
    };

    const freeDashJson = await (await dashboardGetRoute()).json();
    expect(freeDashJson.roadmap.hasRoadmap).toBe(false);
    expect(freeDashJson.roadmap.primary).toEqual([]);
    expect(freeDashJson.roadmap.consultantPlanSummary).toBeNull();

    const freeResultsJson = await (
      await resultsGetRoute(new Request('http://localhost/api/results') as never)
    ).json();
    expect(freeResultsJson.careerPlan).toBeNull();
  });
});
