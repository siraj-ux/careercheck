import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from '../src/server/db/client';
import { users, studentProfiles } from '../src/server/db/schema/users';
import { testSessions, responses, questions } from '../src/server/db/schema/tests';
import { courses } from '../src/server/db/schema/courses';
import { AdminService } from '../src/server/admin/service';
import {
  calculateAndStoreSessionResults,
  getReportDataForUser,
} from '../src/server/scoring/service';
import { matchCourses } from '../src/server/scoring/courseMatching';

describe('Strict Database Course Suggestion & Real-Time Admin CRUD Reflection', () => {
  let testUserId: string;
  let testSessionId: string;
  let adminUserId: string;
  let createdCourseId: string;

  beforeAll(async () => {
    const now = new Date().toISOString();

    // 1. Create a paid student
    testUserId = crypto.randomUUID();
    await db.insert(users).values({
      id: testUserId,
      phone: `+9199990${crypto.randomInt(10000, 99999)}`,
      role: 'student',
      plan: 'paid',
      name: 'Dynamic Course Test Student',
      level: 'UG',
      createdAt: now,
      updatedAt: now,
    });

    await db.insert(studentProfiles).values({
      id: crypto.randomUUID(),
      userId: testUserId,
      marksPercent: 92,
      budgetAmount: 500000,
      stream: 'Science PCM',
      loanOpenness: 1,
      relocate: 1,
      preferredCitiesJson: JSON.stringify(['Bengaluru']),
      interestsJson: JSON.stringify(['Robotics', 'Artificial Intelligence', 'Software']),
      createdAt: now,
      updatedAt: now,
    });

    // 2. Create an admin user for audit logs
    adminUserId = crypto.randomUUID();
    await db.insert(users).values({
      id: adminUserId,
      phone: `+9199991${crypto.randomInt(10000, 99999)}`,
      role: 'admin',
      plan: 'paid',
      name: 'Test Admin',
      level: 'UG',
      createdAt: now,
      updatedAt: now,
    });

    // 3. Create a test session with responses
    testSessionId = crypto.randomUUID();
    await db.insert(testSessions).values({
      id: testSessionId,
      userId: testUserId,
      level: 'UG',
      status: 'completed',
      currentSection: 'values',
      currentQuestionIndex: 20,
      startedAt: now,
      updatedAt: now,
    });

    const liveQuestions = await db.select().from(questions).where(eq(questions.status, 'live'));
    const responseBatch = liveQuestions.map((q) => ({
      id: crypto.randomUUID(),
      sessionId: testSessionId,
      questionId: q.id,
      answer: q.type === 'mcq' ? (q.correctKey || 'A') : '5',
      timeTakenSeconds: 3,
      createdAt: now,
    }));

    if (responseBatch.length > 0) {
      await db.insert(responses).values(responseBatch);
    }

    // Compute & store session results
    await calculateAndStoreSessionResults(testSessionId, testUserId);
  });

  afterAll(async () => {
    if (createdCourseId) {
      await db.delete(courses).where(eq(courses.id, createdCourseId));
    }
  });

  it('1. should only suggest matching courses that fit the student and NOT dump all courses in the table', async () => {
    const report = await getReportDataForUser(testUserId, testSessionId);
    expect(report).toBeDefined();
    expect(report?.plan).toBe('paid');
    expect(report?.courses).toBeDefined();

    const allSuggested = [
      ...(report?.courses?.primary || []),
      ...(report?.courses?.alternative || []),
      ...(report?.courses?.backup || []),
    ];

    // Must NOT suggest all 78 courses from the table: only curated top matching courses (<= 10)
    const allDbCourses = await db.select().from(courses);
    expect(allDbCourses.length).toBeGreaterThan(50);
    expect(allSuggested.length).toBeLessThanOrEqual(10);
    expect(allSuggested.length).toBeGreaterThan(0);

    // Every suggested course must have a high fit score (>= 75%)
    for (const suggested of allSuggested) {
      expect(suggested.fitPercent).toBeGreaterThanOrEqual(75);
    }

    // Verify every single suggested course exists in the database 'courses' table
    const dbCourseIds = new Set(allDbCourses.map((c) => c.id));
    for (const suggested of allSuggested) {
      expect(dbCourseIds.has(suggested.id)).toBe(true);
    }
  });

  it('2. when admin adds a new course, it immediately reflects in the database and suggestions', async () => {
    const customCourseName = `B.Tech Neural Robotics & Autonomous Systems ${Date.now()}`;
    const saveRes = await AdminService.saveCourse({
      name: customCourseName,
      category: 'ENGINEERING',
      level: 'UG',
    });

    expect(saveRes.success).toBe(true);
    createdCourseId = saveRes.id;

    // Verify it is in database
    const [dbCourse] = await db.select().from(courses).where(eq(courses.id, createdCourseId)).limit(1);
    expect(dbCourse).toBeDefined();
    expect(dbCourse.name).toBe(customCourseName);

    // Fetch report: since student has interest in 'Robotics' and stream 'Science PCM', it gets top rank
    const report = await getReportDataForUser(testUserId, testSessionId);
    const allSuggested = [
      ...(report?.courses?.primary || []),
      ...(report?.courses?.alternative || []),
      ...(report?.courses?.backup || []),
    ];

    const found = allSuggested.find((c) => c.id === createdCourseId);
    expect(found).toBeDefined();
    expect(found?.name).toBe(customCourseName);
    expect(found?.category).toBe('ENGINEERING');
  });

  it('3. when admin edits the course, the updated details immediately reflect in student report', async () => {
    const updatedCourseName = `B.Tech Advanced Space Robotics & AI Systems ${Date.now()}`;

    const updateRes = await AdminService.saveCourse({
      id: createdCourseId,
      name: updatedCourseName,
      category: 'ENGINEERING',
      level: 'UG',
    });

    expect(updateRes.success).toBe(true);

    // Fetch student report immediately
    const report = await getReportDataForUser(testUserId, testSessionId);
    const allSuggested = [
      ...(report?.courses?.primary || []),
      ...(report?.courses?.alternative || []),
      ...(report?.courses?.backup || []),
    ];

    const foundUpdated = allSuggested.find((c) => c.id === createdCourseId);
    expect(foundUpdated).toBeDefined();
    expect(foundUpdated?.name).toBe(updatedCourseName);
  });

  it('4. when admin deletes the course, it is immediately removed from student report', async () => {
    const deleteRes = await AdminService.deleteCourse(adminUserId, createdCourseId);
    expect(deleteRes.success).toBe(true);

    // Verify deleted from database
    const [dbCourse] = await db.select().from(courses).where(eq(courses.id, createdCourseId)).limit(1);
    expect(dbCourse).toBeUndefined();

    // Fetch student report immediately
    const report = await getReportDataForUser(testUserId, testSessionId);
    const allSuggested = [
      ...(report?.courses?.primary || []),
      ...(report?.courses?.alternative || []),
      ...(report?.courses?.backup || []),
    ];

    const foundDeleted = allSuggested.find((c) => c.id === createdCourseId);
    expect(foundDeleted).toBeUndefined();
  });

  it('5. approximate matching guarantees non-empty tracks for any student profile (Arts, Commerce, PG, flat scores)', async () => {
    const allDbCourses = await db.select().from(courses);
    expect(allDbCourses.length).toBeGreaterThan(0);

    const testProfiles = [
      { stream: 'Arts / Humanities', level: 'UG' },
      { stream: 'Commerce', level: 'UG' },
      { stream: 'Science PCB', level: 'UG' },
      { stream: 'Science PCM', level: 'UG' },
      { stream: 'PCM + CS', level: 'UG' },
      { stream: 'PCB + CS', level: 'UG' },
      { stream: 'Science PCMB', level: 'UG' },
      { stream: 'Other / Vocational', level: 'PG' },
    ];

    for (const p of testProfiles) {
      const result = matchCourses(allDbCourses, {
        level: p.level,
        stream: p.stream,
        riasecScores: { R: 40, I: 40, A: 40, S: 40, E: 40, C: 40 },
        aptitudeScores: { logical: 40, verbal: 40, spatial: 40, overall: 40 },
        interests: [],
      });

      // Verify every track has courses: NEVER empty!
      expect(result.primary.length).toBeGreaterThan(0);
      expect(result.alternative.length).toBeGreaterThan(0);
      expect(result.backup.length).toBeGreaterThan(0);
      expect(result.totalMatched).toBe(8);

      // Verify all courses come strictly from the database table
      const dbIds = new Set(allDbCourses.map((c) => c.id));
      for (const c of [...result.primary, ...result.alternative, ...result.backup]) {
        expect(dbIds.has(c.id)).toBe(true);
      }
    }
  });
});

