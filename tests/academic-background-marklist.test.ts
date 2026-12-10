import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import crypto from 'crypto';
import { eq, inArray, or } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { consultants } from '@/server/db/schema/consultants';
import { auditLogs } from '@/server/db/schema/system';
import { studentMarklists, studentProfiles, users } from '@/server/db/schema/users';
import {
  buildDefaultTermMarks,
  computeTermMarksAverage,
  formatEducationSummary,
  inferEffectiveEducationLevel,
  resolveAssessmentLevel,
} from '@/lib/auth/signupSchema';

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

import { GET as profileGetRoute, POST as profilePostRoute } from '@/app/api/profile/route';
import {
  GET as marklistGetRoute,
  POST as marklistPostRoute,
  PATCH as marklistPatchRoute,
  DELETE as marklistDeleteRoute,
} from '@/app/api/profile/marklist/route';
import { AdminService } from '@/server/admin/service';
import { ConsultantService } from '@/server/consultants/service';
import { generateFinalReportPdf } from '@/server/reports/pdf';

describe('Academic Background (Class/Semester/Year Marks) & Optional Marklist Upload', () => {
  const schoolStudentId = `usr-sch-${crypto.randomUUID().slice(0, 8)}`;
  const ugStudentId = `usr-ug-${crypto.randomUUID().slice(0, 8)}`;
  const adminUserId = `usr-adm-${crypto.randomUUID().slice(0, 8)}`;
  const assignedCnsUserId = `usr-cns1-${crypto.randomUUID().slice(0, 8)}`;
  const unassignedCnsUserId = `usr-cns2-${crypto.randomUUID().slice(0, 8)}`;
  const assignedCnsId = `cns1-${crypto.randomUUID().slice(0, 8)}`;
  const unassignedCnsId = `cns2-${crypto.randomUUID().slice(0, 8)}`;
  const createdUserIds = [
    schoolStudentId,
    ugStudentId,
    adminUserId,
    assignedCnsUserId,
    unassignedCnsUserId,
  ];

  beforeAll(async () => {
    const now = new Date().toISOString();
    await db.insert(users).values([
      {
        id: schoolStudentId,
        phone: `+9198601${crypto.randomInt(10000, 99999)}`,
        role: 'student',
        plan: 'free',
        level: 'UG',
        name: 'Aarav School',
        educationLevel: 'School',
        currentClass: 10,
        registeringAs: 'student',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: ugStudentId,
        phone: `+9198602${crypto.randomInt(10000, 99999)}`,
        role: 'student',
        plan: 'free',
        level: 'PG',
        name: 'Neha UG',
        educationLevel: 'UG',
        currentClass: 2,
        registeringAs: 'student',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: adminUserId,
        phone: `+9198603${crypto.randomInt(10000, 99999)}`,
        role: 'admin',
        plan: 'free',
        name: 'Test Admin',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: assignedCnsUserId,
        phone: `+9198604${crypto.randomInt(10000, 99999)}`,
        role: 'consultant',
        plan: 'free',
        name: 'Assigned Mentor',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: unassignedCnsUserId,
        phone: `+9198605${crypto.randomInt(10000, 99999)}`,
        role: 'consultant',
        plan: 'free',
        name: 'Other Mentor',
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await db.insert(consultants).values([
      {
        id: assignedCnsId,
        userId: assignedCnsUserId,
        title: 'Career Mentor',
        credentialsJson: JSON.stringify(['M.Sc Psychology']),
        bio: 'Assigned mentor',
        languagesJson: JSON.stringify(['English']),
        specialisationsJson: JSON.stringify(['Technology']),
        rating: 4.8,
        studentCount: 1,
        isActive: 1,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: unassignedCnsId,
        userId: unassignedCnsUserId,
        title: 'Career Mentor',
        credentialsJson: JSON.stringify(['MBA']),
        bio: 'Unassigned mentor',
        languagesJson: JSON.stringify(['English']),
        specialisationsJson: JSON.stringify(['Business']),
        rating: 4.6,
        studentCount: 0,
        isActive: 1,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await db.insert(studentProfiles).values([
      {
        id: crypto.randomUUID(),
        userId: schoolStudentId,
        assignedConsultantId: assignedCnsId,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        userId: ugStudentId,
        pgDegree: 'B.Tech',
        createdAt: now,
        updatedAt: now,
      },
    ]);
  });

  afterAll(async () => {
    await db
      .delete(auditLogs)
      .where(
        or(
          inArray(auditLogs.actorId, createdUserIds),
          inArray(auditLogs.targetUserId, createdUserIds)
        )
      );
    await db.delete(studentMarklists).where(inArray(studentMarklists.userId, createdUserIds));
    await db.delete(studentProfiles).where(inArray(studentProfiles.userId, createdUserIds));
    await db
      .delete(consultants)
      .where(inArray(consultants.id, [assignedCnsId, unassignedCnsId]));
    await db.delete(users).where(inArray(users.id, createdUserIds));
  });

  it('derives assessment level from users table and generates class/semester/year starter marks', () => {
    expect(resolveAssessmentLevel({ educationLevel: 'School', level: null })).toBe('UG');
    expect(resolveAssessmentLevel({ educationLevel: 'UG', level: null })).toBe('PG');
    expect(resolveAssessmentLevel({ educationLevel: null, level: 'PG' })).toBe('PG');
    expect(resolveAssessmentLevel({ educationLevel: null, level: null })).toBe('UG');

    const school10Defaults = buildDefaultTermMarks({
      educationLevel: 'School',
      currentClass: 10,
      level: 'UG',
      termType: 'class',
    });
    expect(school10Defaults.map((d) => d.label)).toEqual(['Class 9', 'Class 10']);

    const school11Defaults = buildDefaultTermMarks({
      educationLevel: null,
      currentClass: 11,
      level: 'UG',
      termType: 'class',
    });
    expect(school11Defaults.map((d) => d.label)).toEqual(['Class 10', 'Class 11']);

    const school12Defaults = buildDefaultTermMarks({
      educationLevel: 'School',
      currentClass: 12,
      level: 'UG',
      termType: 'class',
    });
    expect(school12Defaults.map((d) => d.label)).toEqual(['Class 10', 'Class 11', 'Class 12']);

    expect(
      inferEffectiveEducationLevel({ educationLevel: null, level: 'UG', currentClass: 11 })
    ).toBe('School');
    expect(
      formatEducationSummary({ educationLevel: null, level: 'UG', currentClass: 11 })
    ).toBe('School · 11th Standard');

    const ugSemDefaults = buildDefaultTermMarks({
      educationLevel: 'UG',
      currentClass: 2,
      level: 'PG',
      termType: 'semester',
    });
    expect(ugSemDefaults.map((d) => d.label)).toEqual([
      'Semester 1',
      'Semester 2',
      'Semester 3',
      'Semester 4',
    ]);

    const ugYearDefaults = buildDefaultTermMarks({
      educationLevel: 'UG',
      currentClass: 2,
      level: 'PG',
      termType: 'year',
    });
    expect(ugYearDefaults.map((d) => d.label)).toEqual(['Year 1', 'Year 2']);
    expect(
      computeTermMarksAverage([
        { label: 'Class 9', percent: 82 },
        { label: 'Class 10', percent: 89 },
      ])
    ).toBe(85.5);
  });

  it('saves class-wise marks for under-12th student and semester/year marks for incomplete UG student', async () => {
    // 1. 10th Standard student
    mockUserRef.current = {
      id: schoolStudentId,
      phone: '+919860100001',
      role: 'student',
      name: 'Aarav School',
      level: 'UG',
      plan: 'free',
      dob: null,
      place: null,
      registeringAs: 'student',
      educationLevel: 'School',
      currentClass: 10,
    };

    const schoolPost = new Request('http://localhost/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        academicCompleted: false,
        board: 'CBSE',
        stream: 'Undecided',
        termMarksType: 'class',
        termMarks: [
          { label: 'Class 9', percent: 84 },
          { label: 'Class 10', percent: 90 },
        ],
      }),
    });
    const schoolRes = await profilePostRoute(schoolPost);
    expect(schoolRes.status).toBe(200);

    const schoolGetRes = await profileGetRoute();
    const schoolGetJson = await schoolGetRes.json();
    expect(schoolGetJson.profile.academicCompleted).toBe(false);
    expect(schoolGetJson.profile.termMarksType).toBe('class');
    expect(schoolGetJson.profile.termMarks).toEqual([
      { label: 'Class 9', percent: 84 },
      { label: 'Class 10', percent: 90 },
    ]);
    expect(schoolGetJson.profile.marksPercent).toBe(87);
    expect(schoolGetJson.profile.stream).toBe('Undecided');

    // 2. Incomplete UG 2nd-year student (semester-wise)
    mockUserRef.current = {
      id: ugStudentId,
      phone: '+919860200002',
      role: 'student',
      name: 'Neha UG',
      level: 'PG',
      plan: 'free',
      dob: null,
      place: null,
      registeringAs: 'student',
      educationLevel: 'UG',
      currentClass: 2,
    };

    const ugPost = new Request('http://localhost/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        academicCompleted: false,
        pgDegree: 'B.Tech',
        pgSpecialisation: 'Computer Science',
        termMarksType: 'semester',
        termMarks: [
          { label: 'Semester 1', percent: 76 },
          { label: 'Semester 2', percent: 80 },
          { label: 'Semester 3', percent: 84 },
        ],
      }),
    });
    expect((await profilePostRoute(ugPost)).status).toBe(200);

    const ugGetJson = await (await profileGetRoute()).json();
    expect(ugGetJson.profile.academicCompleted).toBe(false);
    expect(ugGetJson.profile.termMarksType).toBe('semester');
    expect(ugGetJson.profile.marksPercent).toBe(80);
    expect(ugGetJson.profile.pgCgpaOrPercent).toContain('80% avg');
  });

  it('validates, stores, authorizes, and deletes optional marklist uploads', async () => {
    mockUserRef.current = {
      id: schoolStudentId,
      phone: '+919860100001',
      role: 'student',
      name: 'Aarav School',
      level: 'UG',
      plan: 'free',
      dob: null,
      place: null,
      registeringAs: 'student',
      educationLevel: 'School',
      currentClass: 10,
    };

    // Reject non-PDF/image content
    const badForm = new FormData();
    badForm.append('file', new File(['hello world'], 'notes.txt', { type: 'text/plain' }));
    const badRes = await marklistPostRoute(
      new Request('http://localhost/api/profile/marklist', { method: 'POST', body: badForm })
    );
    expect(badRes.status).toBe(400);

    // Accept multiple valid marklists with custom names in a single upload
    const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF', 'utf-8');
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    const multiForm = new FormData();
    multiForm.append('files', new File([pdfBytes], 'class10.pdf', { type: 'application/pdf' }));
    multiForm.append('marklistNames', 'Class 10 Board Marklist');
    multiForm.append('files', new File([pngBytes], 'class9.png', { type: 'image/png' }));
    multiForm.append('marklistNames', 'Class 9 Annual Marksheet');

    const uploadRes = await marklistPostRoute(
      new Request('http://localhost/api/profile/marklist', { method: 'POST', body: multiForm })
    );
    expect(uploadRes.status).toBe(200);
    const uploadJson = await uploadRes.json();
    expect(uploadJson.success).toBe(true);
    expect(uploadJson.marklists).toHaveLength(2);
    expect(uploadJson.marklists[0].marklistName).toBe('Class 10 Board Marklist');
    expect(uploadJson.marklists[1].marklistName).toBe('Class 9 Annual Marksheet');

    const firstId = uploadJson.marklists[0].id as string;
    const secondId = uploadJson.marklists[1].id as string;

    // Owner can view each specific marklist by marklistId
    const ownerView1 = await marklistGetRoute(
      new Request(`http://localhost/api/profile/marklist?marklistId=${firstId}`)
    );
    expect(ownerView1.status).toBe(200);
    expect(ownerView1.headers.get('Content-Type')).toBe('application/pdf');

    const ownerView2 = await marklistGetRoute(
      new Request(`http://localhost/api/profile/marklist?marklistId=${secondId}`)
    );
    expect(ownerView2.status).toBe(200);
    expect(ownerView2.headers.get('Content-Type')).toBe('image/png');

    // Rename second marklist
    const renameRes = await marklistPatchRoute(
      new Request('http://localhost/api/profile/marklist', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ marklistId: secondId, marklistName: 'Class 9 Final Report' }),
      })
    );
    expect(renameRes.status).toBe(200);
    const renameJson = await renameRes.json();
    expect(renameJson.marklists.find((m: { id: string }) => m.id === secondId).marklistName).toBe(
      'Class 9 Final Report'
    );

    // Other student is forbidden (403)
    mockUserRef.current = {
      id: ugStudentId,
      phone: '+919860200002',
      role: 'student',
      name: 'Neha UG',
      level: 'PG',
      plan: 'free',
      dob: null,
      place: null,
      registeringAs: 'student',
      educationLevel: 'UG',
      currentClass: 2,
    };
    const otherStudentRes = await marklistGetRoute(
      new Request(`http://localhost/api/profile/marklist?studentId=${schoolStudentId}`)
    );
    expect(otherStudentRes.status).toBe(403);

    // Unassigned consultant is forbidden (403)
    mockUserRef.current = {
      id: unassignedCnsUserId,
      phone: '+919860500005',
      role: 'consultant',
      name: 'Other Mentor',
      level: null,
      plan: 'free',
      dob: null,
      place: null,
      registeringAs: null,
      educationLevel: null,
      currentClass: null,
    };
    const unassignedRes = await marklistGetRoute(
      new Request(`http://localhost/api/profile/marklist?studentId=${schoolStudentId}`)
    );
    expect(unassignedRes.status).toBe(403);

    // Assigned consultant can view (200)
    mockUserRef.current.id = assignedCnsUserId;
    const assignedRes = await marklistGetRoute(
      new Request(`http://localhost/api/profile/marklist?studentId=${schoolStudentId}`)
    );
    expect(assignedRes.status).toBe(200);

    // Admin can view (200)
    mockUserRef.current = {
      id: adminUserId,
      phone: '+919860300003',
      role: 'admin',
      name: 'Test Admin',
      level: null,
      plan: 'free',
      dob: null,
      place: null,
      registeringAs: null,
      educationLevel: null,
      currentClass: null,
    };
    const adminRes = await marklistGetRoute(
      new Request(`http://localhost/api/profile/marklist?studentId=${schoolStudentId}`)
    );
    expect(adminRes.status).toBe(200);

    // Consultant 360 service returns student stage, termMarks, and marklists
    const c360 = await ConsultantService.getStudent360(assignedCnsUserId, schoolStudentId);
    expect(c360.student.educationLevel).toBe('School');
    expect(c360.student.currentClass).toBe(10);
    expect(c360.profile?.termMarks).toHaveLength(2);
    expect(c360.profile?.marklists).toHaveLength(2);

    // Admin View More detail service returns student stage, termMarks, and marklists
    const adminDetail = await AdminService.getStudentDetail(adminUserId, schoolStudentId);
    expect(adminDetail?.student.educationLevel).toBe('School');
    expect(adminDetail?.student.currentClass).toBe(10);
    expect(adminDetail?.profile?.termMarks).toHaveLength(2);
    expect(adminDetail?.profile?.marklists).toHaveLength(2);

    // Final PDF report embeds termMarks & marklists cleanly
    const pdfOut = await generateFinalReportPdf({
      student: {
        name: 'Aarav School',
        phone: '+919860100001',
        plan: 'paid',
        level: 'UG',
        dob: null,
        place: null,
        registeringAs: 'student',
        educationLevel: 'School',
        currentClass: 10,
        board: 'CBSE',
        stream: 'Undecided',
        marksPercent: 87,
        termMarksType: 'class',
        termMarks: c360.profile?.termMarks,
        marklists: c360.profile?.marklists,
      },
      report: {
        plan: 'paid',
        isLocked: false,
        sessionId: 'sess-mock',
        resultId: 'res-mock',
        createdAt: new Date().toISOString(),
        riasecCode: 'RIA',
        headlineInsight: 'Creative & analytical learner.',
        radarScores: { R: 70, I: 82, A: 78, S: 55, E: 50, C: 45 },
        aptitudeScores: { logical: 80, verbal: 75, spatial: 70, overall: 75 },
        personalitySpectrums: {
          reserved_outgoing: 50,
          spontaneous_organised: 58,
          practical_imaginative: 72,
          competitive_collaborative: 52,
          calm_sensitive: 60,
        },
        topValues: ['Creativity', 'Autonomy'],
        careers: [],
        courses: { primary: [], alternative: [], backup: [], totalMatched: 0 },
        colleges: { safe: [], target: [], reach: [], totalMatched: 0, disclaimer: '' },
      },
    });
    expect(Buffer.from(pdfOut).subarray(0, 5).toString('ascii')).toBe('%PDF-');

    // Owner deletes first marklist only, keeping second
    mockUserRef.current = {
      id: schoolStudentId,
      phone: '+919860100001',
      role: 'student',
      name: 'Aarav School',
      level: 'UG',
      plan: 'free',
      dob: null,
      place: null,
      registeringAs: 'student',
      educationLevel: 'School',
      currentClass: 10,
    };
    const delFirstRes = await marklistDeleteRoute(
      new Request(`http://localhost/api/profile/marklist?marklistId=${firstId}`, {
        method: 'DELETE',
      })
    );
    expect(delFirstRes.status).toBe(200);
    const delFirstJson = await delFirstRes.json();
    expect(delFirstJson.marklists).toHaveLength(1);
    expect(delFirstJson.marklists[0].id).toBe(secondId);

    // Profile API returns remaining marklist
    const profileAfterPartial = await (await profileGetRoute()).json();
    expect(profileAfterPartial.profile.marklists).toHaveLength(1);

    // Delete remaining marklist
    expect((await marklistDeleteRoute()).status).toBe(200);

    const [profileAfterDelete] = await db
      .select({ marklistFileName: studentProfiles.marklistFileName })
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, schoolStudentId))
      .limit(1);
    expect(profileAfterDelete.marklistFileName).toBeNull();
  });
});
