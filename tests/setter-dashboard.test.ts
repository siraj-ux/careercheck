import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { inArray, or } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { consultants, sessions } from '@/server/db/schema/consultants';
import { auditLogs, notifications } from '@/server/db/schema/system';
import { testSessions } from '@/server/db/schema/tests';
import { studentProfiles, users } from '@/server/db/schema/users';
import {
  assessmentSchedules,
  assessmentSupportLogs,
  leadTracking,
} from '@/server/db/schema/setters';
import { computeStudentAcademicPriority } from '@/lib/setter/setterSchema';
import { buildStudentVCard, buildWhatsAppUrl } from '@/lib/setter/contactUtils';

const mockUserRef: {
  current: {
    id: string;
    phone: string;
    role: 'student' | 'consultant' | 'setter' | 'admin';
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

import { GET as setterDashboardGet } from '@/app/api/setter/dashboard/route';
import { GET as setterLeadDetailGet, PATCH as setterLeadPatch } from '@/app/api/setter/leads/[studentId]/route';
import { POST as assignConsultantPost } from '@/app/api/setter/assign-consultant/route';
import { POST as assessmentSchedulePost, PATCH as assessmentSchedulePatch } from '@/app/api/setter/assessments/route';
import { POST as supportPost, PATCH as supportPatch } from '@/app/api/setter/support/route';
import { GET as studentDashboardGet } from '@/app/api/dashboard/route';
import { POST as adminSettersPost } from '@/app/api/admin/setters/route';

describe('Setter Dashboard & Lead Operations Suite', () => {
  const suffix = crypto.randomInt(1000, 9999);
  const setterId = `usr-set-test-${suffix}`;
  const adminId = `usr-adm-set-${suffix}`;
  const consultantUserId = `usr-cns-set-${suffix}`;
  const consultantId = `cns-set-${suffix}`;
  const plusTwoStudentId = `usr-stu-p2-${suffix}`;
  const thirdYearStudentId = `usr-stu-ug3-${suffix}`;
  const standardStudentId = `usr-stu-std-${suffix}`;
  const testSessionId = `ts-set-${suffix}`;
  const createdUserIds = [
    setterId,
    adminId,
    consultantUserId,
    plusTwoStudentId,
    thirdYearStudentId,
    standardStudentId,
  ];
  let createdExtraSetterId: string | null = null;

  beforeAll(async () => {
    const now = new Date().toISOString();
    await db.insert(users).values([
      {
        id: setterId,
        phone: `+9196501${suffix}1`,
        role: 'setter',
        name: 'Setter Test User',
        level: null,
        plan: 'paid',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: adminId,
        phone: `+9196502${suffix}2`,
        role: 'admin',
        name: 'Admin Test User',
        level: null,
        plan: 'paid',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: consultantUserId,
        phone: `+9196503${suffix}3`,
        role: 'consultant',
        name: 'Mentor Test',
        level: null,
        plan: 'paid',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: plusTwoStudentId,
        phone: `+9196504${suffix}4`,
        role: 'student',
        name: 'PlusTwo Candidate',
        level: 'UG',
        plan: 'free',
        educationLevel: 'School',
        currentClass: 12,
        place: 'Kochi',
        registeringAs: 'student',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: thirdYearStudentId,
        phone: `+9196505${suffix}5`,
        role: 'student',
        name: 'ThirdYear College Candidate',
        level: 'PG',
        plan: 'paid',
        educationLevel: 'UG',
        currentClass: 3,
        place: 'Bengaluru',
        registeringAs: 'parent',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: standardStudentId,
        phone: `+9196506${suffix}6`,
        role: 'student',
        name: 'Class8 Standard Candidate',
        level: 'UG',
        plan: 'free',
        educationLevel: 'School',
        currentClass: 8,
        place: 'Mysore',
        registeringAs: 'parent',
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await db.insert(consultants).values({
      id: consultantId,
      userId: consultantUserId,
      title: 'Engineering & Career Mentor',
      credentialsJson: JSON.stringify(['M.Tech']),
      bio: 'Mentor bio',
      languagesJson: JSON.stringify(['English']),
      specialisationsJson: JSON.stringify(['Technology']),
      rating: 4.9,
      studentCount: 0,
      isActive: 1,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    await db.insert(studentProfiles).values([
      {
        id: `prof-p2-${suffix}`,
        userId: plusTwoStudentId,
        stream: 'Science PCM',
        interestsJson: JSON.stringify(['Technology']),
        preferredCitiesJson: JSON.stringify(['Bengaluru']),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: `prof-ug3-${suffix}`,
        userId: thirdYearStudentId,
        pgDegree: 'B.Tech',
        interestsJson: JSON.stringify(['Technology']),
        preferredCitiesJson: JSON.stringify(['Kochi']),
        createdAt: now,
        updatedAt: now,
      },
      {
        id: `prof-std-${suffix}`,
        userId: standardStudentId,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await db.insert(testSessions).values({
      id: testSessionId,
      userId: plusTwoStudentId,
      level: 'UG',
      status: 'in_progress',
      currentSection: 'aptitude',
      currentQuestionIndex: 4,
      startedAt: now,
      updatedAt: now,
    });
  });

  afterAll(async () => {
    const allIds = createdExtraSetterId ? [...createdUserIds, createdExtraSetterId] : createdUserIds;
    await db
      .delete(auditLogs)
      .where(or(inArray(auditLogs.actorId, allIds), inArray(auditLogs.targetUserId, allIds)));
    await db.delete(notifications).where(inArray(notifications.userId, allIds));
    await db.delete(assessmentSupportLogs).where(inArray(assessmentSupportLogs.studentId, allIds));
    await db.delete(assessmentSchedules).where(inArray(assessmentSchedules.studentId, allIds));
    await db.delete(leadTracking).where(inArray(leadTracking.studentId, allIds));
    await db.delete(sessions).where(inArray(sessions.studentId, allIds));
    await db.delete(testSessions).where(inArray(testSessions.userId, allIds));
    await db.delete(studentProfiles).where(inArray(studentProfiles.userId, allIds));
    await db.delete(consultants).where(inArray(consultants.userId, allIds));
    await db.delete(users).where(inArray(users.id, allIds));
  });

  it('1. Prioritizes +2 and 3rd-year college students over lower academic levels', () => {
    const plusTwo = computeStudentAcademicPriority({
      educationLevel: 'School',
      currentClass: 12,
      level: 'UG',
    });
    const thirdYear = computeStudentAcademicPriority({
      educationLevel: 'UG',
      currentClass: 3,
      course: 'B.Tech',
      level: 'PG',
    });
    const class8 = computeStudentAcademicPriority({
      educationLevel: 'School',
      currentClass: 8,
      level: 'UG',
    });

    expect(plusTwo.tier).toBe('high');
    expect(plusTwo.isPlusTwo).toBe(true);
    expect(thirdYear.tier).toBe('high');
    expect(thirdYear.isThirdYearCollege).toBe(true);
    expect(class8.tier).toBe('standard');
    expect(plusTwo.score).toBeGreaterThan(class8.score);
    expect(thirdYear.score).toBeGreaterThan(class8.score);
  });

  it('2. Enforces RBAC: rejects student/consultant with 403 and redirects setter from /api/dashboard', async () => {
    mockUserRef.current = {
      id: plusTwoStudentId,
      phone: `+9196504${suffix}4`,
      role: 'student',
      name: 'PlusTwo Candidate',
      level: 'UG',
      plan: 'free',
      dob: null,
    };
    const stuRes = await setterDashboardGet(
      new NextRequest('http://localhost/api/setter/dashboard')
    );
    expect(stuRes.status).toBe(403);

    mockUserRef.current = {
      id: consultantUserId,
      phone: `+9196503${suffix}3`,
      role: 'consultant',
      name: 'Mentor Test',
      level: null,
      plan: 'paid',
      dob: null,
    };
    const cnsRes = await setterDashboardGet(
      new NextRequest('http://localhost/api/setter/dashboard')
    );
    expect(cnsRes.status).toBe(403);

    mockUserRef.current = {
      id: setterId,
      phone: `+9196501${suffix}1`,
      role: 'setter',
      name: 'Setter Test User',
      level: null,
      plan: 'paid',
      dob: null,
    };
    const dashRedirectRes = await studentDashboardGet();
    const dashRedirectJson = await dashRedirectRes.json();
    expect(dashRedirectJson.redirect).toBe('/setter');
  });

  it('3. Runs full Setter workflow: lead prioritization, stage tracking, assessment scheduling, support, and consultant assignment with date/time', async () => {
    mockUserRef.current = {
      id: setterId,
      phone: `+9196501${suffix}1`,
      role: 'setter',
      name: 'Setter Test User',
      level: null,
      plan: 'paid',
      dob: null,
    };

    // A. Fetch prioritized leads filtered to high priority (+2 & 3rd-year)
    const dashRes = await setterDashboardGet(
      new NextRequest('http://localhost/api/setter/dashboard?priority=high&pageSize=50')
    );
    expect(dashRes.status).toBe(200);
    const dashJson = await dashRes.json();
    expect(dashJson.success).toBe(true);
    const ids = (dashJson.leads as { studentId: string }[]).map((l) => l.studentId);
    expect(ids).toContain(plusTwoStudentId);
    expect(ids).toContain(thirdYearStudentId);
    expect(ids).not.toContain(standardStudentId);

    // B. Update Lead Stage & Notes (+ mark contacted)
    const patchRes = await setterLeadPatch(
      new Request(`http://localhost/api/setter/leads/${plusTwoStudentId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          stage: 'contacted',
          markContacted: true,
          notes: 'Spoke with student; ready for guided test tomorrow.',
        }),
      }),
      { params: Promise.resolve({ studentId: plusTwoStudentId }) }
    );
    expect(patchRes.status).toBe(200);
    const patchJson = await patchRes.json();
    expect(patchJson.stage).toBe('contacted');

    // C. Schedule Assessment with specific Date & Time
    const assessmentIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const schedRes = await assessmentSchedulePost(
      new Request('http://localhost/api/setter/assessments', {
        method: 'POST',
        body: JSON.stringify({
          studentId: thirdYearStudentId,
          scheduledAt: assessmentIso,
          mode: 'guided',
          notes: 'Guided UG 3rd-year career track test',
        }),
      })
    );
    expect(schedRes.status).toBe(200);
    const schedJson = await schedRes.json();
    expect(schedJson.scheduleId).toBeDefined();

    // Update assessment schedule status to in_progress
    const schedPatchRes = await assessmentSchedulePatch(
      new Request('http://localhost/api/setter/assessments', {
        method: 'PATCH',
        body: JSON.stringify({
          scheduleId: schedJson.scheduleId,
          status: 'in_progress',
        }),
      })
    );
    expect(schedPatchRes.status).toBe(200);

    // D. Verify student dashboard sees upcoming assessment
    mockUserRef.current = {
      id: thirdYearStudentId,
      phone: `+9196505${suffix}5`,
      role: 'student',
      name: 'ThirdYear College Candidate',
      level: 'PG',
      plan: 'paid',
      dob: null,
    };
    const stuDashRes = await studentDashboardGet();
    const stuDashJson = await stuDashRes.json();
    expect(stuDashJson.upcomingAssessment?.id).toBe(schedJson.scheduleId);

    // Switch back to Setter
    mockUserRef.current = {
      id: setterId,
      phone: `+9196501${suffix}1`,
      role: 'setter',
      name: 'Setter Test User',
      level: null,
      plan: 'paid',
      dob: null,
    };

    // E. Assessment Support: log assistance + notify student + resolve
    const supRes = await supportPost(
      new Request('http://localhost/api/setter/support', {
        method: 'POST',
        body: JSON.stringify({
          studentId: plusTwoStudentId,
          sessionId: testSessionId,
          category: 'section_guidance',
          status: 'in_progress',
          summary: 'Guided student through timed Aptitude section pacing.',
          actionTaken: 'Sent Aptitude tip',
          sendGuidanceNotification: true,
          guidanceMessageToStudent: 'Keep scratch paper ready before starting Aptitude.',
        }),
      })
    );
    expect(supRes.status).toBe(200);
    const supJson = await supRes.json();
    expect(supJson.id).toBeDefined();

    const supResolveRes = await supportPatch(
      new Request('http://localhost/api/setter/support', {
        method: 'PATCH',
        body: JSON.stringify({
          supportLogId: supJson.id,
          status: 'resolved',
          actionTaken: 'Student resumed Aptitude cleanly',
        }),
      })
    );
    expect(supResolveRes.status).toBe(200);

    // F. Consultant Assignment WITH Scheduled Date & Time + Collision Protection
    const sessionIso = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    const assignRes = await assignConsultantPost(
      new Request('http://localhost/api/setter/assign-consultant', {
        method: 'POST',
        body: JSON.stringify({
          studentId: thirdYearStudentId,
          consultantId,
          scheduledAt: sessionIso,
          durationMinutes: 45,
          joinLink: 'https://meet.google.com/setter-demo',
        }),
      })
    );
    expect(assignRes.status).toBe(200);
    const assignJson = await assignRes.json();
    expect(assignJson.sessionId).toBeDefined();

    // Overlapping slot for same consultant must fail with 400
    const overlapRes = await assignConsultantPost(
      new Request('http://localhost/api/setter/assign-consultant', {
        method: 'POST',
        body: JSON.stringify({
          studentId: plusTwoStudentId,
          consultantId,
          scheduledAt: sessionIso,
          durationMinutes: 45,
        }),
      })
    );
    expect(overlapRes.status).toBe(400);

    // G. Verify Lead Detail reflects sections, schedule, support, and consultant session
    const detailRes = await setterLeadDetailGet(
      new Request(`http://localhost/api/setter/leads/${plusTwoStudentId}`),
      { params: Promise.resolve({ studentId: plusTwoStudentId }) }
    );
    expect(detailRes.status).toBe(200);
    const detailJson = await detailRes.json();
    expect(detailJson.priority.isPlusTwo).toBe(true);
    expect(detailJson.supportLogs.length).toBeGreaterThanOrEqual(1);
    expect(detailJson.testProgress.sections.length).toBeGreaterThanOrEqual(4);
  });

  it('4. Allows Admin to create a new Setter user via /api/admin/setters', async () => {
    mockUserRef.current = {
      id: adminId,
      phone: `+9196502${suffix}2`,
      role: 'admin',
      name: 'Admin Test User',
      level: null,
      plan: 'paid',
      dob: null,
    };

    const res = await adminSettersPost(
      new Request('http://localhost/api/admin/setters', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Created Setter',
          phone: `+9196509${suffix}9`,
        }),
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.setter?.id).toBeDefined();
    createdExtraSetterId = json.setter.id;
  });

  it('5. Builds WhatsApp URL and vCard contact containing student name and class', () => {
    expect(buildWhatsAppUrl('+91 97448-49679')).toBe('https://wa.me/919744849679');
    expect(buildWhatsAppUrl('9744849679')).toBe('https://wa.me/919744849679');

    const vcard = buildStudentVCard({
      studentName: 'Siraj',
      phone: '+919744849679',
      classLabel: 'School · 12th Standard',
    });

    expect(vcard.displayName).toBe('Siraj - School · 12th Standard');
    expect(vcard.filename).toBe('siraj-school-12th-standard.vcf');
    expect(vcard.content).toContain('FN:Siraj - School · 12th Standard');
    expect(vcard.content).toContain('TITLE:School · 12th Standard');
    expect(vcard.content).toContain('TEL;TYPE=CELL:+919744849679');
  });
});
