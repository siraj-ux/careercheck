import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'crypto';
import { eq, inArray } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { seedDatabase } from '@/server/db/seed';
import { users, studentProfiles } from '@/server/db/schema/users';
import { questions, testSessions, testSectionProgress, responses } from '@/server/db/schema/tests';
import { consultants } from '@/server/db/schema/consultants';
import { auditLogs, notifications } from '@/server/db/schema/system';
import { AdminService } from '@/server/admin/service';

describe('Admin Students Directory, Pagination, Filters, View More & Assignment', () => {
  const uniqueTag = crypto.randomUUID().slice(0, 6);
  const stoppedStudentId = `usr-test-stopped-${uniqueTag}`;
  const noProfileStudentId = `usr-test-noprof-${uniqueTag}`;
  const stoppedSessionId = `ses-test-stopped-${uniqueTag}`;
  const createdIds = [stoppedStudentId, noProfileStudentId];

  beforeAll(async () => {
    await seedDatabase();
    const now = new Date().toISOString();

    // 1. Student who stopped mid-test in 'aptitude' section
    await db.insert(users).values({
      id: stoppedStudentId,
      phone: `+9198000${Math.floor(10000 + Math.random() * 89999)}`,
      role: 'student',
      name: `Zoya StoppedTest ${uniqueTag}`,
      level: 'UG',
      plan: 'free',
      createdAt: now,
      updatedAt: now,
    });

    await db.insert(studentProfiles).values({
      id: crypto.randomUUID(),
      userId: stoppedStudentId,
      board: 'CBSE',
      stream: 'Science PCM',
      marksPercent: 86,
      interestsJson: JSON.stringify(['Computer Science']),
      preferredCitiesJson: JSON.stringify(['Bangalore']),
      createdAt: now,
      updatedAt: now,
    });

    await db.insert(testSessions).values({
      id: stoppedSessionId,
      userId: stoppedStudentId,
      level: 'UG',
      status: 'in_progress',
      currentSection: 'aptitude',
      currentQuestionIndex: 4,
      startedAt: now,
      updatedAt: now,
    });

    await db.insert(testSectionProgress).values([
      {
        id: crypto.randomUUID(),
        sessionId: stoppedSessionId,
        section: 'interests',
        startedAt: now,
        submittedAt: now,
        timeTakenSeconds: 320,
      },
      {
        id: crypto.randomUUID(),
        sessionId: stoppedSessionId,
        section: 'aptitude',
        startedAt: now,
        deadline: new Date(Date.now() + 600_000).toISOString(),
        submittedAt: null,
      },
    ]);

    const [sampleAptQ] = await db
      .select({ id: questions.id })
      .from(questions)
      .where(eq(questions.section, 'aptitude'))
      .limit(1);

    if (sampleAptQ) {
      await db.insert(responses).values({
        id: crypto.randomUUID(),
        sessionId: stoppedSessionId,
        questionId: sampleAptQ.id,
        answer: 'A',
        timeTakenSeconds: 15,
        createdAt: now,
      });
    }

    // 2. Student without studentProfiles row yet (to verify assignment handles missing profile)
    await db.insert(users).values({
      id: noProfileStudentId,
      phone: `+9198111${Math.floor(10000 + Math.random() * 89999)}`,
      role: 'student',
      name: 'Aarav NoProfile',
      level: 'PG',
      plan: 'paid',
      createdAt: now,
      updatedAt: now,
    });
  });

  afterAll(async () => {
    await db.delete(auditLogs).where(inArray(auditLogs.targetUserId, createdIds));
    await db.delete(notifications).where(inArray(notifications.userId, createdIds));
    await db.delete(users).where(inArray(users.id, createdIds));
  });

  it('1. fetches students using database pagination (page & pageSize)', async () => {
    const page1 = await AdminService.getStudentsList({ page: 1, pageSize: 2 });
    expect(page1.students.length).toBeLessThanOrEqual(2);
    expect(page1.pagination.page).toBe(1);
    expect(page1.pagination.pageSize).toBe(2);
    expect(page1.pagination.totalCount).toBeGreaterThanOrEqual(4);
    expect(page1.pagination.totalPages).toBe(
      Math.ceil(page1.pagination.totalCount / 2)
    );
    expect(page1.pagination.hasPrev).toBe(false);
    expect(page1.pagination.hasNext).toBe(true);

    const page2 = await AdminService.getStudentsList({ page: 2, pageSize: 2 });
    expect(page2.pagination.page).toBe(2);
    expect(page2.pagination.hasPrev).toBe(true);
    expect(page2.students.length).toBeGreaterThanOrEqual(1);

    const p1Ids = new Set(page1.students.map((s) => s.id));
    for (const s of page2.students) {
      expect(p1Ids.has(s.id)).toBe(false);
    }
  });

  it('2. filters students by search, plan, level, testStatus, and assignment', async () => {
    // Search filter
    const searchRes = await AdminService.getStudentsList({
      page: 1,
      pageSize: 10,
      search: `Zoya StoppedTest ${uniqueTag}`,
    });
    expect(searchRes.students.length).toBe(1);
    expect(searchRes.students[0].id).toBe(stoppedStudentId);
    expect(searchRes.students[0].testStatus.status).toBe('in_progress');
    expect(searchRes.students[0].testStatus.currentSection).toBe('aptitude');
    expect(searchRes.students[0].reportSummary.isReady).toBe(false);

    // Filter by testStatus = in_progress
    const inProgressRes = await AdminService.getStudentsList({
      page: 1,
      pageSize: 20,
      testStatus: 'in_progress',
    });
    expect(inProgressRes.students.some((s) => s.id === stoppedStudentId)).toBe(true);

    // Filter by testStatus = completed
    const completedRes = await AdminService.getStudentsList({
      page: 1,
      pageSize: 20,
      testStatus: 'completed',
    });
    expect(completedRes.students.length).toBeGreaterThanOrEqual(1);
    expect(completedRes.students.every((s) => s.reportSummary.isReady)).toBe(true);

    // Filter by plan = paid & level = PG
    const pgPaidRes = await AdminService.getStudentsList({
      page: 1,
      pageSize: 20,
      plan: 'paid',
      level: 'PG',
    });
    expect(pgPaidRes.students.some((s) => s.id === noProfileStudentId)).toBe(true);
  });

  it('3. View More returns full report when report is ready (e.g. Diya Patel)', async () => {
    const detail = await AdminService.getStudentDetail('usr-admin-demo', 'usr-diya-demo');
    expect(detail).not.toBeNull();
    expect(detail?.student.name).toBe('Diya Patel');
    expect(detail?.planDetails.id).toBe('career_plan');
    expect(detail?.testProgress.status).toBe('completed');
    expect(detail?.report).not.toBeNull();
    expect(detail?.report?.riasecCode).toMatch(/^[RIASEC]{3}$/);
    expect(detail?.report?.careers?.length).toBeGreaterThan(0);
    expect(detail?.report?.personalitySpectrums).not.toBeNull();
  });

  it('4. View More shows stopped test status and section progress when test is incomplete', async () => {
    const detail = await AdminService.getStudentDetail('usr-admin-demo', stoppedStudentId);
    expect(detail).not.toBeNull();
    expect(detail?.report).toBeNull();
    expect(detail?.testProgress.status).toBe('in_progress');
    expect(detail?.testProgress.currentSection).toBe('aptitude');
    expect(detail?.testProgress.currentSectionName).toBe('Aptitude & Reasoning');
    expect(detail?.testProgress.sections.length).toBe(4); // UG has 4 sections

    const interestsSec = detail?.testProgress.sections.find((s) => s.section === 'interests');
    const aptitudeSec = detail?.testProgress.sections.find((s) => s.section === 'aptitude');
    expect(interestsSec?.status).toBe('completed');
    expect(aptitudeSec?.status).toBe('in_progress');
    expect(aptitudeSec?.answeredQuestions).toBeGreaterThanOrEqual(1);
  });

  it('5. supports paginated & filtered Student Mentor Assignment Queue', async () => {
    // Before assigning noProfileStudentId (paid PG), it should appear in paginated queue
    const unfiltered = await AdminService.getAssignmentQueue({ page: 1, pageSize: 1 });
    expect(unfiltered.pagination.pageSize).toBe(1);
    expect(unfiltered.queue.length).toBeLessThanOrEqual(1);
    expect(unfiltered.totalQueueCount).toBeGreaterThanOrEqual(1);

    const pgSearch = await AdminService.getAssignmentQueue({
      page: 1,
      pageSize: 10,
      search: 'Aarav NoProfile',
      level: 'PG',
      reportStatus: 'pending',
    });
    expect(pgSearch.queue.some((q) => q.studentId === noProfileStudentId)).toBe(true);
    expect(pgSearch.queue[0].reportReady).toBe(false);

    // Backward-compatible zero-arg call still returns queue + activeConsultants
    const legacyCall = await AdminService.getAssignmentQueue();
    expect(legacyCall.queue.some((q) => q.studentId === noProfileStudentId)).toBe(true);
    expect(legacyCall.activeConsultants.length).toBeGreaterThanOrEqual(1);
  });

  it('6. assigns a student from Students tab even if studentProfiles row was missing', async () => {
    const [priyaBefore] = await db
      .select({ studentCount: consultants.studentCount })
      .from(consultants)
      .where(eq(consultants.id, 'cns-priya'))
      .limit(1);

    const assignRes = await AdminService.assignConsultant(
      'usr-admin-demo',
      noProfileStudentId,
      'cns-priya'
    );
    expect(assignRes.success).toBe(true);

    const detail = await AdminService.getStudentDetail('usr-admin-demo', noProfileStudentId);
    expect(detail?.assignedConsultant?.consultantId).toBe('cns-priya');

    // Restore consultant count after test cleanup
    if (priyaBefore) {
      await db
        .update(consultants)
        .set({ studentCount: priyaBefore.studentCount })
        .where(eq(consultants.id, 'cns-priya'));
    }
  });
});
