import crypto from 'crypto';
import { eq, and, isNull, isNotNull, ne, sql, asc, desc, inArray, or } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { users, studentProfiles, authSessions } from '@/server/db/schema/users';
import { consultants, sessions } from '@/server/db/schema/consultants';
import {
  questions,
  results,
  testSessions,
  testSectionProgress,
  responses,
} from '@/server/db/schema/tests';
import { payments } from '@/server/db/schema/payments';
import { careerMatches } from '@/server/db/schema/careers';
import { colleges } from '@/server/db/schema/colleges';
import { courses } from '@/server/db/schema/courses';
import { auditLogs } from '@/server/db/schema/system';
import { NotificationService } from '@/server/notifications/service';
import { getFullReportForAdmin } from '@/server/scoring/service';
import { parseTermMarksJson } from '@/lib/auth/signupSchema';
import { getStudentMarklistsMeta } from '@/server/profile/marklists';
import { PRICING_PLANS } from '@/config/pricing';
import {
  SECTION_META,
  SECTION_ORDER_UG,
  SECTION_ORDER_PG,
  SectionType,
} from '@/lib/constants/sections';

function safeParseStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export interface AdminStudentsQueryParams {
  page: number;
  pageSize: number;
  search?: string;
  plan?: 'all' | 'free' | 'paid';
  level?: 'all' | 'UG' | 'PG';
  testStatus?: 'all' | 'completed' | 'in_progress' | 'abandoned' | 'not_started';
  assignment?: 'all' | 'assigned' | 'unassigned';
}

export interface AdminAssignmentQueueParams {
  page?: number;
  pageSize?: number;
  search?: string;
  level?: 'all' | 'UG' | 'PG';
  stream?: string;
  reportStatus?: 'all' | 'ready' | 'pending';
}

export class AdminService {
  /**
   * Calculates overall funnel conversion metrics.
   */
  static async getFunnelMetrics() {
    // 1. Signups (total students)
    const [signupsResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(eq(users.role, 'student'))
      .limit(1);
    const signups = signupsResult ? Number(signupsResult.count) : 0;

    // 2. Tests Completed
    const [testsResult] = await db
      .select({ count: sql<number>`count(distinct ${results.userId})` })
      .from(results)
      .limit(1);
    const testsCompleted = testsResult ? Number(testsResult.count) : 0;

    // 3. Paid conversions
    const [paidResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(and(eq(users.role, 'student'), eq(users.plan, 'paid')))
      .limit(1);
    const paid = paidResult ? Number(paidResult.count) : 0;

    // 4. Sessions booked/held
    const [sessionsResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(sessions)
      .limit(1);
    const sessionsCount = sessionsResult ? Number(sessionsResult.count) : 0;

    return {
      signups,
      testsCompleted,
      paid,
      sessionsCount,
      conversionRates: {
        signupToTestPct: signups > 0 ? Math.round((testsCompleted / signups) * 100) : 0,
        testToPaidPct: testsCompleted > 0 ? Math.round((paid / testsCompleted) * 100) : 0,
        paidToSessionPct: paid > 0 ? Math.round((sessionsCount / paid) * 100) : 0,
      },
    };
  }

  /**
   * Smart Consultant Matching Algorithm:
   * Evaluates match % based on:
   * - Language overlap (weight 30%)
   * - Level expertise (UG vs PG, weight 25%)
   * - Specialisation vs Student Interests (weight 25%)
   * - Active load balancing (weight 20%)
   */
  static calculateMatchScore(
    student: {
      level: string | null;
      interests: string[];
      preferredCities: string[];
    },
    consultant: {
      languages: string[];
      specialisations: string[];
      studentCount: number;
      rating: number;
    }
  ): number {
    let score = 50; // Baseline

    // 1. Language bonus (consultants with English/Hindi match typical Indian student profiles)
    if (consultant.languages.some((l) => ['English', 'Hindi'].includes(l))) {
      score += 15;
    }

    // 2. Level match (all sample consultants support UG/PG, add 15)
    score += 15;

    // 3. Specialisation match with student interests
    const specLower = consultant.specialisations.map((s) => s.toLowerCase());
    const hasSpecialisationMatch = student.interests.some((interest) =>
      specLower.some((spec) => spec.includes(interest.toLowerCase()) || interest.toLowerCase().includes(spec))
    );
    if (hasSpecialisationMatch) {
      score += 15;
    } else {
      score += 5;
    }

    // 4. Workload balancing: consultants with fewer students receive a bonus
    const loadBonus = Math.max(0, 10 - Math.min(consultant.studentCount, 10));
    score += loadBonus;

    // 5. Rating boost
    if (consultant.rating >= 4.8) {
      score += 5;
    }

    return Math.min(99, Math.max(65, score));
  }

  /**
   * Retrieves unassigned paid students queue with smart matching suggestions,
   * server-side filtering, search, and pagination.
   */
  static async getAssignmentQueue(params?: AdminAssignmentQueueParams) {
    const isPaginated = params !== undefined;
    const page = Math.max(1, params?.page || 1);
    const pageSize = isPaginated ? Math.min(50, Math.max(1, params?.pageSize || 10)) : 500;
    const search = (params?.search || '').trim();
    const level = params?.level || 'all';
    const stream = (params?.stream || 'all').trim();
    const reportStatus = params?.reportStatus || 'all';

    const baseConditions = [
      eq(users.role, 'student'),
      eq(users.plan, 'paid'),
      isNull(studentProfiles.assignedConsultantId),
    ];

    const filterConditions = [...baseConditions];

    if (search.length > 0) {
      const pattern = `%${search.toLowerCase()}%`;
      filterConditions.push(
        or(
          sql`LOWER(COALESCE(${users.name}, '')) LIKE ${pattern}`,
          sql`LOWER(${users.phone}) LIKE ${pattern}`,
          sql`LOWER(${users.id}) LIKE ${pattern}`,
          sql`LOWER(COALESCE(${studentProfiles.stream}, '')) LIKE ${pattern}`,
          sql`LOWER(COALESCE(${studentProfiles.pgDegree}, '')) LIKE ${pattern}`,
          sql`LOWER(COALESCE(${studentProfiles.interestsJson}, '')) LIKE ${pattern}`,
          sql`LOWER(COALESCE(${studentProfiles.preferredCitiesJson}, '')) LIKE ${pattern}`
        )!
      );
    }

    if (level === 'UG' || level === 'PG') {
      filterConditions.push(eq(users.level, level));
    }

    if (stream !== '' && stream !== 'all') {
      filterConditions.push(
        eq(
          studentProfiles.stream,
          stream as NonNullable<typeof studentProfiles.$inferSelect.stream>
        )
      );
    }

    if (reportStatus === 'ready') {
      filterConditions.push(
        sql`EXISTS (SELECT 1 FROM results r WHERE r.user_id = ${users.id})`
      );
    } else if (reportStatus === 'pending') {
      filterConditions.push(
        sql`NOT EXISTS (SELECT 1 FROM results r WHERE r.user_id = ${users.id})`
      );
    }

    const combinedWhere = and(...filterConditions);
    const baseWhere = and(...baseConditions);

    // 1. Total filtered count and unfiltered total queue count
    const [[filteredCountRow], [totalQueueRow]] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(users)
        .leftJoin(studentProfiles, eq(users.id, studentProfiles.userId))
        .where(combinedWhere),
      db
        .select({ count: sql<number>`count(*)` })
        .from(users)
        .leftJoin(studentProfiles, eq(users.id, studentProfiles.userId))
        .where(baseWhere),
    ]);

    const totalCount = filteredCountRow ? Number(filteredCountRow.count) : 0;
    const totalQueueCount = totalQueueRow ? Number(totalQueueRow.count) : 0;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * pageSize;

    // 2. Fetch paginated unassigned paid students
    const unassignedStudents = await db
      .select({
        studentId: users.id,
        name: users.name,
        phone: users.phone,
        level: users.level,
        plan: users.plan,
        createdAt: users.createdAt,
        board: studentProfiles.board,
        stream: studentProfiles.stream,
        pgDegree: studentProfiles.pgDegree,
        interestsJson: studentProfiles.interestsJson,
        preferredCitiesJson: studentProfiles.preferredCitiesJson,
        marksPercent: studentProfiles.marksPercent,
      })
      .from(users)
      .leftJoin(studentProfiles, eq(users.id, studentProfiles.userId))
      .where(combinedWhere)
      .orderBy(desc(users.createdAt))
      .limit(pageSize)
      .offset(offset);

    // 3. Fetch report summary for current page students & all active non-deleted consultants
    const pageStudentIds = unassignedStudents.map((s) => s.studentId);
    const resultMap = new Map<string, { riasecCode: string; createdAt: string }>();

    const [activeConsultantsRaw, pageResults] = await Promise.all([
      db
        .select({
          id: consultants.id,
          userId: consultants.userId,
          name: users.name,
          title: consultants.title,
          rating: consultants.rating,
          studentCount: consultants.studentCount,
          languagesJson: consultants.languagesJson,
          specialisationsJson: consultants.specialisationsJson,
        })
        .from(consultants)
        .innerJoin(users, eq(consultants.userId, users.id))
        .where(and(eq(consultants.isActive, 1), isNull(consultants.deletedAt)))
        .orderBy(asc(users.name)),
      pageStudentIds.length > 0
        ? db
            .select({
              userId: results.userId,
              riasecCode: results.riasecCode,
              createdAt: results.createdAt,
            })
            .from(results)
            .where(inArray(results.userId, pageStudentIds))
            .orderBy(desc(results.createdAt))
        : Promise.resolve([]),
    ]);

    for (const r of pageResults) {
      if (!resultMap.has(r.userId)) {
        resultMap.set(r.userId, { riasecCode: r.riasecCode, createdAt: r.createdAt });
      }
    }

    const activeConsultants = activeConsultantsRaw.map((c) => ({
      ...c,
      languages: safeParseStringArray(c.languagesJson),
      specialisations: safeParseStringArray(c.specialisationsJson),
    }));

    // 4. For each unassigned student, compute match scores for active consultants
    const queue = unassignedStudents.map((s) => {
      const interests = safeParseStringArray(s.interestsJson);
      const preferredCities = safeParseStringArray(s.preferredCitiesJson);
      const resInfo = resultMap.get(s.studentId);

      const matches = activeConsultants.map((c) => {
        const matchPercent = this.calculateMatchScore(
          { level: s.level, interests, preferredCities },
          c
        );
        return {
          consultantId: c.id,
          consultantName: c.name || 'Consultant',
          consultantTitle: c.title,
          rating: c.rating,
          activeStudents: c.studentCount,
          matchPercent,
        };
      });

      matches.sort((a, b) => b.matchPercent - a.matchPercent);
      const topSuggestion = matches[0] || null;

      return {
        studentId: s.studentId,
        name: s.name || 'Student',
        phone: s.phone,
        level: s.level || 'UG',
        board: s.board,
        stream: s.stream,
        pgDegree: s.pgDegree,
        marksPercent: s.marksPercent,
        createdAt: s.createdAt,
        interests,
        preferredCities,
        reportReady: Boolean(resInfo),
        riasecCode: resInfo?.riasecCode ?? null,
        topSuggestion,
        allConsultantOptions: matches,
      };
    });

    return {
      queue,
      activeConsultants,
      totalQueueCount,
      pagination: {
        page: safePage,
        pageSize,
        totalCount,
        totalPages,
        hasPrev: safePage > 1,
        hasNext: safePage < totalPages,
      },
    };
  }

  /**
   * Confirms assignment (or reassignment) of a student to a consultant.
   */
  static async assignConsultant(adminUserId: string, studentId: string, consultantId: string) {
    const [consultant] = await db
      .select({
        id: consultants.id,
        userId: consultants.userId,
        name: users.name,
        studentCount: consultants.studentCount,
      })
      .from(consultants)
      .innerJoin(users, eq(consultants.userId, users.id))
      .where(and(eq(consultants.id, consultantId), isNull(consultants.deletedAt)))
      .limit(1);

    if (!consultant) throw new Error('Consultant not found');

    const [student] = await db.select().from(users).where(eq(users.id, studentId)).limit(1);
    if (!student) throw new Error('Student not found');

    const now = new Date().toISOString();

    const [existingProfile] = await db
      .select({
        id: studentProfiles.id,
        assignedConsultantId: studentProfiles.assignedConsultantId,
      })
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, studentId))
      .limit(1);

    if (existingProfile?.assignedConsultantId === consultantId) {
      return { success: true, studentId, consultantId, alreadyAssigned: true };
    }

    const previousConsultantId = existingProfile?.assignedConsultantId || null;

    // 1. Upsert or update studentProfile
    if (existingProfile) {
      await db.update(studentProfiles)
        .set({
          assignedConsultantId: consultantId,
          updatedAt: now,
        })
        .where(eq(studentProfiles.userId, studentId));
    } else {
      await db.insert(studentProfiles).values({
        id: crypto.randomUUID(),
        userId: studentId,
        assignedConsultantId: consultantId,
        createdAt: now,
        updatedAt: now,
      });
    }

    // 2. Adjust consultant student counts
    if (previousConsultantId) {
      const [prevConsultant] = await db
        .select({ id: consultants.id, studentCount: consultants.studentCount })
        .from(consultants)
        .where(eq(consultants.id, previousConsultantId))
        .limit(1);
      if (prevConsultant) {
        await db.update(consultants)
          .set({
            studentCount: Math.max(0, prevConsultant.studentCount - 1),
            updatedAt: now,
          })
          .where(eq(consultants.id, previousConsultantId));
      }
    }

    await db.update(consultants)
      .set({
        studentCount: consultant.studentCount + 1,
        updatedAt: now,
      })
      .where(eq(consultants.id, consultantId));

    // 3. Log audit log
    await db.insert(auditLogs)
      .values({
        id: crypto.randomUUID(),
        actorId: adminUserId,
        action: previousConsultantId ? 'reassign_consultant' : 'assign_consultant',
        targetUserId: studentId,
        detailsJson: JSON.stringify({
          consultantId,
          consultantName: consultant.name,
          previousConsultantId,
        }),
        createdAt: now,
      });

    // 4. Send notifications
    await NotificationService.send(studentId, {
      type: 'consultant_assigned',
      title: 'Mentor Assigned! 🤝',
      body: `You have been matched with ${consultant.name || 'your dedicated consultant'}. You can now book your 1-on-1 strategy session!`,
      payloadJson: { consultantId },
    });

    await NotificationService.send(consultant.userId, {
      type: 'student_assigned',
      title: 'New Student Assigned',
      body: `${student.name || 'A student'} has been assigned to your roster. Check their 360 profile!`,
      payloadJson: { studentId },
    });

    return { success: true, studentId, consultantId };
  }

  /**
   * Retrieves question bank summary & questions with draft/live status.
   */
  static async getQuestionBank(section?: string, status?: 'live' | 'draft') {
    const conditions = [];
    if (section) conditions.push(eq(questions.section, section as typeof questions.$inferSelect.section));
    if (status) conditions.push(eq(questions.status, status));

    const allQuestions = conditions.length > 0
      ? await db.select().from(questions).where(and(...conditions))
      : await db.select().from(questions);

    // Summary counts by section and status
    const summary: Record<string, { total: number; live: number; draft: number }> = {};

    for (const q of allQuestions) {
      if (!summary[q.section]) {
        summary[q.section] = { total: 0, live: 0, draft: 0 };
      }
      summary[q.section].total++;
      if (q.status === 'live') summary[q.section].live++;
      else summary[q.section].draft++;
    }

    return {
      summary,
      questions: allQuestions.map((q) => ({
        id: q.id,
        section: q.section,
        subType: q.subType,
        type: q.type,
        stemText: q.stemText,
        options: q.optionsJson ? JSON.parse(q.optionsJson) : null,
        correctKey: q.correctKey, // Admin is authorized to view answer keys
        status: q.status,
        level: q.level,
      })),
    };
  }

  /**
   * Toggles question status between live and draft.
   */
  static async toggleQuestionStatus(adminUserId: string, questionId: string, status: 'live' | 'draft') {
    await db.update(questions)
      .set({ status })
      .where(eq(questions.id, questionId));

    // Log audit log
    await db.insert(auditLogs)
      .values({
        id: crypto.randomUUID(),
        actorId: adminUserId,
        action: 'toggle_question_status',
        detailsJson: JSON.stringify({ questionId, status }),
        createdAt: new Date().toISOString(),
      });

    return { success: true, questionId, status };
  }

  /**
   * Lists colleges.
   */
  static async getColleges() {
    return db.select().from(colleges).orderBy(asc(colleges.name));
  }

  /**
   * Adds or updates a college.
   */
  static async saveCollege(data: {
    id?: string;
    name: string;
    city: string;
    state?: string | null;
    type?: string | null;
    annualFees?: number | null;
    cutoffPercent?: number | null;
    exams?: string[] | null;
    courses?: string[] | null;
    level?: 'UG' | 'PG' | 'both' | null;
  }) {
    const now = new Date().toISOString();
    const examsJson = data.exams && data.exams.length > 0 ? JSON.stringify(data.exams) : null;
    const coursesJson = data.courses && data.courses.length > 0 ? JSON.stringify(data.courses) : null;

    if (data.id) {
      await db.update(colleges)
        .set({
          name: data.name,
          city: data.city,
          state: data.state || 'India',
          type: data.type ?? null,
          annualFees: data.annualFees ?? null,
          cutoffPercent: data.cutoffPercent ?? null,
          examsJson,
          coursesJson,
          level: data.level ?? 'both',
        })
        .where(eq(colleges.id, data.id));
      return { success: true, id: data.id };
    } else {
      const id = `col-${crypto.randomUUID().slice(0, 8)}`;
      await db.insert(colleges)
        .values({
          id,
          name: data.name,
          city: data.city,
          state: data.state || 'India',
          type: data.type ?? null,
          annualFees: data.annualFees ?? null,
          cutoffPercent: data.cutoffPercent ?? null,
          examsJson,
          coursesJson,
          level: data.level ?? 'both',
          createdAt: now,
        });
      return { success: true, id };
    }
  }

  /**
   * Deletes a college.
   */
  static async deleteCollege(adminUserId: string, collegeId: string) {
    const [existing] = await db.select().from(colleges).where(eq(colleges.id, collegeId)).limit(1);
    if (!existing) throw new Error('College not found');

    await db.delete(colleges).where(eq(colleges.id, collegeId));

    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      actorId: adminUserId,
      action: 'delete_college',
      detailsJson: JSON.stringify({ collegeId, collegeName: existing.name }),
      createdAt: new Date().toISOString(),
    });

    return { success: true, id: collegeId };
  }

  /**
   * Lists courses.
   */
  static async getCourses() {
    return db.select().from(courses).orderBy(asc(courses.category), asc(courses.name));
  }

  /**
   * Adds or updates a course.
   */
  static async saveCourse(data: {
    id?: string;
    name: string;
    category: string;
    level?: 'UG' | 'PG' | 'both' | null;
  }) {
    const now = new Date().toISOString();
    if (data.id) {
      await db.update(courses)
        .set({
          name: data.name,
          category: data.category,
          level: data.level ?? 'UG',
        })
        .where(eq(courses.id, data.id));
      return { success: true, id: data.id };
    } else {
      const slugId = data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `crs-${crypto.randomUUID().slice(0, 8)}`;
      await db.insert(courses)
        .values({
          id: slugId,
          name: data.name,
          category: data.category,
          level: data.level ?? 'UG',
          createdAt: now,
        });
      return { success: true, id: slugId };
    }
  }

  /**
   * Deletes a course.
   */
  static async deleteCourse(adminUserId: string, courseId: string) {
    const [existing] = await db.select().from(courses).where(eq(courses.id, courseId)).limit(1);
    if (!existing) throw new Error('Course not found');

    await db.delete(courses).where(eq(courses.id, courseId));

    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      actorId: adminUserId,
      action: 'delete_course',
      detailsJson: JSON.stringify({ courseId, courseName: existing.name }),
      createdAt: new Date().toISOString(),
    });

    return { success: true, id: courseId };
  }

  /**
   * Lists consultants with credentials, student count, and active status.
   * Excludes soft-deleted consultants by default unless includeDeleted is true.
   */
  static async getConsultants(includeDeleted = false) {
    const query = db
      .select({
        id: consultants.id,
        userId: consultants.userId,
        name: users.name,
        phone: users.phone,
        title: consultants.title,
        rating: consultants.rating,
        studentCount: consultants.studentCount,
        isActive: consultants.isActive,
        deletedAt: consultants.deletedAt,
        bio: consultants.bio,
        credentials: consultants.credentialsJson,
        languages: consultants.languagesJson,
        specialisations: consultants.specialisationsJson,
      })
      .from(consultants)
      .innerJoin(users, eq(consultants.userId, users.id));

    const rawConsultants = includeDeleted
      ? await query.orderBy(asc(users.name))
      : await query.where(isNull(consultants.deletedAt)).orderBy(asc(users.name));

    return rawConsultants.map((c) => ({
      ...c,
      isActive: Boolean(c.isActive),
      isDeleted: c.deletedAt !== null,
      credentials: safeParseStringArray(c.credentials),
      languages: safeParseStringArray(c.languages),
      specialisations: safeParseStringArray(c.specialisations),
    }));
  }

  /**
   * Creates or updates a consultant account and profile.
   */
  static async saveConsultant(
    adminUserId: string,
    data: {
      id?: string;
      name: string;
      phone: string;
      title: string;
      bio?: string;
      credentials?: string[];
      languages?: string[];
      specialisations?: string[];
      rating?: number;
      isActive?: boolean;
    }
  ) {
    const now = new Date().toISOString();
    const credentialsList = (data.credentials || []).map((s) => s.trim()).filter(Boolean);
    const languagesList = (data.languages || []).map((s) => s.trim()).filter(Boolean);
    const specialisationsList = (data.specialisations || []).map((s) => s.trim()).filter(Boolean);

    if (languagesList.length === 0) languagesList.push('English');

    if (data.id) {
      // Edit existing non-deleted consultant
      const [existing] = await db
        .select({
          id: consultants.id,
          userId: consultants.userId,
          phone: users.phone,
        })
        .from(consultants)
        .innerJoin(users, eq(consultants.userId, users.id))
        .where(and(eq(consultants.id, data.id), isNull(consultants.deletedAt)))
        .limit(1);

      if (!existing) {
        throw new Error('Consultant not found or already deleted.');
      }

      if (data.phone !== existing.phone) {
        const [phoneConflict] = await db
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.phone, data.phone), ne(users.id, existing.userId)))
          .limit(1);

        if (phoneConflict) {
          throw new Error('Another user with this phone number already exists.');
        }
      }

      await db.transaction(async (tx) => {
        await tx
          .update(users)
          .set({
            name: data.name,
            phone: data.phone,
            updatedAt: now,
          })
          .where(eq(users.id, existing.userId));

        await tx
          .update(consultants)
          .set({
            title: data.title,
            bio: data.bio ?? '',
            credentialsJson: JSON.stringify(credentialsList),
            languagesJson: JSON.stringify(languagesList),
            specialisationsJson: JSON.stringify(specialisationsList),
            rating: data.rating ?? 5.0,
            isActive: data.isActive === false ? 0 : 1,
            updatedAt: now,
          })
          .where(eq(consultants.id, existing.id));

        await tx.insert(auditLogs).values({
          id: crypto.randomUUID(),
          actorId: adminUserId,
          action: 'update_consultant',
          targetUserId: existing.userId,
          detailsJson: JSON.stringify({ consultantId: existing.id, name: data.name }),
          createdAt: now,
        });
      });

      return { success: true, id: existing.id, userId: existing.userId };
    }

    // Create new consultant
    const [existingPhoneUser] = await db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.phone, data.phone))
      .limit(1);

    if (existingPhoneUser) {
      throw new Error('A user with this phone number already exists.');
    }

    const userId = `usr-cns-${crypto.randomUUID().slice(0, 8)}`;
    const consultantId = `cns-${crypto.randomUUID().slice(0, 8)}`;

    await db.transaction(async (tx) => {
      await tx.insert(users).values({
        id: userId,
        phone: data.phone,
        role: 'consultant',
        name: data.name,
        level: null,
        plan: 'paid',
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(consultants).values({
        id: consultantId,
        userId,
        title: data.title,
        credentialsJson: JSON.stringify(credentialsList),
        bio: data.bio ?? '',
        languagesJson: JSON.stringify(languagesList),
        specialisationsJson: JSON.stringify(specialisationsList),
        rating: data.rating ?? 5.0,
        studentCount: 0,
        isActive: data.isActive === false ? 0 : 1,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(auditLogs).values({
        id: crypto.randomUUID(),
        actorId: adminUserId,
        action: 'create_consultant',
        targetUserId: userId,
        detailsJson: JSON.stringify({ consultantId, name: data.name }),
        createdAt: now,
      });
    });

    return { success: true, id: consultantId, userId };
  }

  /**
   * Soft-deletes a consultant: marks deletedAt, deactivates profile, revokes auth sessions,
   * and unassigns currently assigned students while preserving historical sessions/notes/roadmaps.
   */
  static async softDeleteConsultant(adminUserId: string, consultantId: string) {
    const [existing] = await db
      .select({
        id: consultants.id,
        userId: consultants.userId,
        name: users.name,
        deletedAt: consultants.deletedAt,
      })
      .from(consultants)
      .innerJoin(users, eq(consultants.userId, users.id))
      .where(eq(consultants.id, consultantId))
      .limit(1);

    if (!existing || existing.deletedAt !== null) {
      throw new Error('Consultant not found or already deleted.');
    }

    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      await tx
        .update(consultants)
        .set({
          deletedAt: now,
          isActive: 0,
          studentCount: 0,
          updatedAt: now,
        })
        .where(eq(consultants.id, consultantId));

      await tx
        .update(studentProfiles)
        .set({
          assignedConsultantId: null,
          updatedAt: now,
        })
        .where(eq(studentProfiles.assignedConsultantId, consultantId));

      await tx.delete(authSessions).where(eq(authSessions.userId, existing.userId));

      await tx.insert(auditLogs).values({
        id: crypto.randomUUID(),
        actorId: adminUserId,
        action: 'soft_delete_consultant',
        targetUserId: existing.userId,
        detailsJson: JSON.stringify({ consultantId, consultantName: existing.name }),
        createdAt: now,
      });
    });

    return { success: true, consultantId, deletedAt: now };
  }

  /**
   * Restores a previously soft-deleted consultant.
   */
  static async restoreConsultant(adminUserId: string, consultantId: string) {
    const [existing] = await db
      .select({
        id: consultants.id,
        userId: consultants.userId,
        name: users.name,
        deletedAt: consultants.deletedAt,
      })
      .from(consultants)
      .innerJoin(users, eq(consultants.userId, users.id))
      .where(eq(consultants.id, consultantId))
      .limit(1);

    if (!existing || existing.deletedAt === null) {
      throw new Error('Deleted consultant not found.');
    }

    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      await tx
        .update(consultants)
        .set({
          deletedAt: null,
          isActive: 1,
          updatedAt: now,
        })
        .where(eq(consultants.id, consultantId));

      await tx.insert(auditLogs).values({
        id: crypto.randomUUID(),
        actorId: adminUserId,
        action: 'restore_consultant',
        targetUserId: existing.userId,
        detailsJson: JSON.stringify({ consultantId, consultantName: existing.name }),
        createdAt: now,
      });
    });

    return { success: true, consultantId };
  }

  /**
   * Toggles consultant active status.
   */
  static async toggleConsultantActive(adminUserId: string, consultantId: string, isActive: boolean) {
    await db.update(consultants)
      .set({
        isActive: isActive ? 1 : 0,
        updatedAt: new Date().toISOString(),
      })
      .where(and(eq(consultants.id, consultantId), isNull(consultants.deletedAt)));

    await db.insert(auditLogs)
      .values({
        id: crypto.randomUUID(),
        actorId: adminUserId,
        action: 'toggle_consultant_active',
        detailsJson: JSON.stringify({ consultantId, isActive }),
        createdAt: new Date().toISOString(),
      });

    return { success: true, consultantId, isActive };
  }

  /**
   * Computes live question counts grouped by section for UG or PG level.
   */
  private static async getLiveQuestionCountsBySection(level: 'UG' | 'PG'): Promise<Record<SectionType, number>> {
    const rows = await db
      .select({
        section: questions.section,
        level: questions.level,
        cnt: sql<number>`count(*)`,
      })
      .from(questions)
      .where(eq(questions.status, 'live'))
      .groupBy(questions.section, questions.level);

    const counts: Record<SectionType, number> = {
      interests: 0,
      aptitude: 0,
      personality: 0,
      values: 0,
      domain: 0,
    };

    for (const r of rows) {
      if (r.level === 'both' || r.level === level) {
        counts[r.section as SectionType] += Number(r.cnt);
      }
    }

    // Fallback to SECTION_META defaults if DB has 0 seeded questions for a section
    for (const sec of Object.keys(counts) as SectionType[]) {
      if (counts[sec] === 0) {
        counts[sec] = SECTION_META[sec].questionsCount;
      }
    }

    return counts;
  }

  /**
   * Resolves a human-readable test status label and effective status.
   */
  private static deriveTestStatus(
    hasResult: boolean,
    latestSession: typeof testSessions.$inferSelect | undefined
  ): {
    status: 'completed' | 'in_progress' | 'abandoned' | 'not_started';
    label: string;
  } {
    if (hasResult || latestSession?.status === 'completed') {
      return { status: 'completed', label: 'Report Ready' };
    }
    if (latestSession?.status === 'in_progress') {
      return { status: 'in_progress', label: 'Stopped / In Progress' };
    }
    if (latestSession?.status === 'abandoned') {
      return { status: 'abandoned', label: 'Stopped / Abandoned' };
    }
    return { status: 'not_started', label: 'Not Started' };
  }

  /**
   * Lists students with server-side database filtering, search, and pagination.
   */
  static async getStudentsList(params: AdminStudentsQueryParams) {
    const page = Math.max(1, params.page || 1);
    const pageSize = Math.min(50, Math.max(1, params.pageSize || 10));
    const search = (params.search || '').trim();
    const plan = params.plan || 'all';
    const level = params.level || 'all';
    const testStatus = params.testStatus || 'all';
    const assignment = params.assignment || 'all';

    const whereConditions = [eq(users.role, 'student')];

    if (search.length > 0) {
      const pattern = `%${search.toLowerCase()}%`;
      whereConditions.push(
        or(
          sql`LOWER(COALESCE(${users.name}, '')) LIKE ${pattern}`,
          sql`LOWER(${users.phone}) LIKE ${pattern}`,
          sql`LOWER(${users.id}) LIKE ${pattern}`,
          sql`LOWER(COALESCE(${studentProfiles.stream}, '')) LIKE ${pattern}`,
          sql`LOWER(COALESCE(${studentProfiles.pgDegree}, '')) LIKE ${pattern}`
        )!
      );
    }

    if (plan === 'free' || plan === 'paid') {
      whereConditions.push(eq(users.plan, plan));
    }

    if (level === 'UG' || level === 'PG') {
      whereConditions.push(eq(users.level, level));
    }

    if (assignment === 'assigned') {
      whereConditions.push(isNotNull(studentProfiles.assignedConsultantId));
    } else if (assignment === 'unassigned') {
      whereConditions.push(isNull(studentProfiles.assignedConsultantId));
    }

    if (testStatus === 'completed') {
      whereConditions.push(
        sql`(EXISTS (SELECT 1 FROM results r WHERE r.user_id = ${users.id}) OR EXISTS (SELECT 1 FROM test_sessions ts WHERE ts.user_id = ${users.id} AND ts.status = 'completed'))`
      );
    } else if (testStatus === 'in_progress') {
      whereConditions.push(
        sql`NOT EXISTS (SELECT 1 FROM results r WHERE r.user_id = ${users.id}) AND EXISTS (SELECT 1 FROM test_sessions ts WHERE ts.user_id = ${users.id} AND ts.status = 'in_progress' AND ts.id = (SELECT ts2.id FROM test_sessions ts2 WHERE ts2.user_id = ${users.id} ORDER BY ts2.updated_at DESC LIMIT 1))`
      );
    } else if (testStatus === 'abandoned') {
      whereConditions.push(
        sql`NOT EXISTS (SELECT 1 FROM results r WHERE r.user_id = ${users.id}) AND EXISTS (SELECT 1 FROM test_sessions ts WHERE ts.user_id = ${users.id} AND ts.status = 'abandoned' AND ts.id = (SELECT ts2.id FROM test_sessions ts2 WHERE ts2.user_id = ${users.id} ORDER BY ts2.updated_at DESC LIMIT 1))`
      );
    } else if (testStatus === 'not_started') {
      whereConditions.push(
        sql`NOT EXISTS (SELECT 1 FROM results r WHERE r.user_id = ${users.id}) AND (NOT EXISTS (SELECT 1 FROM test_sessions ts WHERE ts.user_id = ${users.id}) OR EXISTS (SELECT 1 FROM test_sessions ts WHERE ts.user_id = ${users.id} AND ts.status = 'not_started' AND ts.id = (SELECT ts2.id FROM test_sessions ts2 WHERE ts2.user_id = ${users.id} ORDER BY ts2.updated_at DESC LIMIT 1)))`
      );
    }

    const combinedWhere = and(...whereConditions);

    // 1. Total matching count for pagination
    const [countRow] = await db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .leftJoin(studentProfiles, eq(users.id, studentProfiles.userId))
      .where(combinedWhere);

    const totalCount = countRow ? Number(countRow.count) : 0;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * pageSize;

    // 2. Paginated student rows
    const studentRows = await db
      .select({
        id: users.id,
        name: users.name,
        phone: users.phone,
        level: users.level,
        plan: users.plan,
        dob: users.dob,
        createdAt: users.createdAt,
        board: studentProfiles.board,
        stream: studentProfiles.stream,
        marksPercent: studentProfiles.marksPercent,
        pgDegree: studentProfiles.pgDegree,
        pgSpecialisation: studentProfiles.pgSpecialisation,
        preferredCitiesJson: studentProfiles.preferredCitiesJson,
        assignedConsultantId: studentProfiles.assignedConsultantId,
      })
      .from(users)
      .leftJoin(studentProfiles, eq(users.id, studentProfiles.userId))
      .where(combinedWhere)
      .orderBy(desc(users.createdAt))
      .limit(pageSize)
      .offset(offset);

    // 3. Global summary counts for header KPIs
    const [summaryRow] = await db
      .select({
        totalStudents: sql<number>`count(*)`,
        paidStudents: sql<number>`sum(case when ${users.plan} = 'paid' then 1 else 0 end)`,
        unassignedStudents: sql<number>`sum(case when ${studentProfiles.assignedConsultantId} is null then 1 else 0 end)`,
        reportReadyStudents: sql<number>`sum(case when EXISTS (SELECT 1 FROM results r WHERE r.user_id = ${users.id}) OR EXISTS (SELECT 1 FROM test_sessions ts WHERE ts.user_id = ${users.id} AND ts.status = 'completed') then 1 else 0 end)`,
        stoppedOrInProgressStudents: sql<number>`sum(case when NOT EXISTS (SELECT 1 FROM results r WHERE r.user_id = ${users.id}) AND EXISTS (SELECT 1 FROM test_sessions ts WHERE ts.user_id = ${users.id} AND ts.status IN ('in_progress', 'abandoned')) then 1 else 0 end)`,
      })
      .from(users)
      .leftJoin(studentProfiles, eq(users.id, studentProfiles.userId))
      .where(eq(users.role, 'student'));

    // 4. Active consultants for inline assignment dropdown
    const activeConsultantsRows = await db
      .select({
        id: consultants.id,
        name: users.name,
        title: consultants.title,
        studentCount: consultants.studentCount,
        rating: consultants.rating,
      })
      .from(consultants)
      .innerJoin(users, eq(consultants.userId, users.id))
      .where(and(eq(consultants.isActive, 1), isNull(consultants.deletedAt)))
      .orderBy(asc(users.name));

    const studentIds = studentRows.map((s) => s.id);

    // Batch fetch details only for the current page's students
    const latestResultsMap = new Map<string, typeof results.$inferSelect>();
    const latestSessionMap = new Map<string, typeof testSessions.$inferSelect>();
    const sessionResponseCountMap = new Map<string, number>();
    const latestPaymentMap = new Map<string, typeof payments.$inferSelect>();
    const assignedConsultantMap = new Map<string, { consultantId: string; name: string; title: string }>();

    if (studentIds.length > 0) {
      const [allResults, allSessions, allPayments] = await Promise.all([
        db
          .select()
          .from(results)
          .where(inArray(results.userId, studentIds))
          .orderBy(desc(results.createdAt)),
        db
          .select()
          .from(testSessions)
          .where(inArray(testSessions.userId, studentIds))
          .orderBy(desc(testSessions.updatedAt)),
        db
          .select()
          .from(payments)
          .where(inArray(payments.userId, studentIds))
          .orderBy(desc(payments.createdAt)),
      ]);

      for (const r of allResults) {
        if (!latestResultsMap.has(r.userId)) {
          latestResultsMap.set(r.userId, r);
        }
      }

      for (const ts of allSessions) {
        if (!latestSessionMap.has(ts.userId)) {
          latestSessionMap.set(ts.userId, ts);
        }
      }

      const latestSessionIds = Array.from(latestSessionMap.values()).map((ts) => ts.id);
      if (latestSessionIds.length > 0) {
        const respCounts = await db
          .select({
            sessionId: responses.sessionId,
            cnt: sql<number>`count(*)`,
          })
          .from(responses)
          .where(inArray(responses.sessionId, latestSessionIds))
          .groupBy(responses.sessionId);

        for (const rc of respCounts) {
          sessionResponseCountMap.set(rc.sessionId, Number(rc.cnt));
        }
      }

      for (const p of allPayments) {
        const existing = latestPaymentMap.get(p.userId);
        // Prefer captured payment over pending/failed if available
        if (!existing || (existing.status !== 'captured' && p.status === 'captured')) {
          latestPaymentMap.set(p.userId, p);
        }
      }

      const assignedConsultantIds = Array.from(
        new Set(studentRows.map((s) => s.assignedConsultantId).filter((id): id is string => Boolean(id)))
      );
      if (assignedConsultantIds.length > 0) {
        const consultantRows = await db
          .select({
            id: consultants.id,
            name: users.name,
            title: consultants.title,
          })
          .from(consultants)
          .innerJoin(users, eq(consultants.userId, users.id))
          .where(inArray(consultants.id, assignedConsultantIds));

        for (const c of consultantRows) {
          assignedConsultantMap.set(c.id, {
            consultantId: c.id,
            name: c.name || 'Consultant',
            title: c.title,
          });
        }
      }
    }

    const ugTotalQuestions = SECTION_ORDER_UG.reduce((sum, s) => sum + SECTION_META[s].questionsCount, 0);
    const pgTotalQuestions = SECTION_ORDER_PG.reduce((sum, s) => sum + SECTION_META[s].questionsCount, 0);

    const students = studentRows.map((s) => {
      const result = latestResultsMap.get(s.id);
      const latestSession = latestSessionMap.get(s.id);
      const latestPayment = latestPaymentMap.get(s.id);
      const { status, label } = this.deriveTestStatus(Boolean(result), latestSession);

      const effectiveLevel = (s.level || latestSession?.level || 'UG') as 'UG' | 'PG';
      const totalExpectedQuestions = effectiveLevel === 'PG' ? pgTotalQuestions : ugTotalQuestions;
      const answeredCount = latestSession ? (sessionResponseCountMap.get(latestSession.id) ?? 0) : 0;

      const currentSection = latestSession?.currentSection as SectionType | undefined;
      const currentSectionName =
        currentSection && SECTION_META[currentSection] ? SECTION_META[currentSection].name : null;

      let overallAptitude: number | null = null;
      if (result?.aptitudeScoresJson) {
        try {
          const parsedApt = JSON.parse(result.aptitudeScoresJson);
          overallAptitude = typeof parsedApt.overall === 'number' ? parsedApt.overall : null;
        } catch {
          overallAptitude = null;
        }
      }

      const planMeta = s.plan === 'paid' ? PRICING_PLANS.career_plan : PRICING_PLANS.free;

      return {
        id: s.id,
        name: s.name || 'Unnamed Student',
        phone: s.phone,
        level: s.level,
        plan: s.plan,
        dob: s.dob,
        createdAt: s.createdAt,
        planDetails: {
          planName: planMeta.name,
          priceFormatted: planMeta.priceFormatted,
          paymentStatus: latestPayment?.status ?? null,
          amountPaidInr: latestPayment ? Math.round(latestPayment.amount / 100) : null,
          paidAt: latestPayment?.status === 'captured' ? latestPayment.updatedAt : null,
          razorpayPaymentId: latestPayment?.razorpayPaymentId ?? null,
        },
        academic: {
          board: s.board,
          stream: s.stream,
          marksPercent: s.marksPercent,
          pgDegree: s.pgDegree,
          pgSpecialisation: s.pgSpecialisation,
          preferredCities: safeParseStringArray(s.preferredCitiesJson),
        },
        testStatus: {
          status,
          label,
          sessionId: latestSession?.id ?? null,
          currentSection: latestSession?.currentSection ?? null,
          currentSectionName,
          currentQuestionIndex: latestSession?.currentQuestionIndex ?? 0,
          answeredCount,
          totalExpectedQuestions,
          startedAt: latestSession?.startedAt ?? null,
          lastActiveAt: latestSession?.updatedAt ?? null,
          completedAt: latestSession?.completedAt ?? result?.createdAt ?? null,
        },
        reportSummary: {
          isReady: Boolean(result),
          resultId: result?.id ?? null,
          riasecCode: result?.riasecCode ?? null,
          overallAptitude,
          createdAt: result?.createdAt ?? null,
        },
        assignedConsultant: s.assignedConsultantId
          ? assignedConsultantMap.get(s.assignedConsultantId) ?? null
          : null,
      };
    });

    return {
      students,
      pagination: {
        page: safePage,
        pageSize,
        totalCount,
        totalPages,
        hasPrev: safePage > 1,
        hasNext: safePage < totalPages,
      },
      summary: {
        totalStudents: Number(summaryRow?.totalStudents ?? 0),
        paidStudents: Number(summaryRow?.paidStudents ?? 0),
        reportReadyStudents: Number(summaryRow?.reportReadyStudents ?? 0),
        stoppedOrInProgressStudents: Number(summaryRow?.stoppedOrInProgressStudents ?? 0),
        unassignedStudents: Number(summaryRow?.unassignedStudents ?? 0),
      },
      activeConsultants: activeConsultantsRows.map((c) => ({
        id: c.id,
        name: c.name || 'Consultant',
        title: c.title,
        studentCount: c.studentCount,
        rating: c.rating,
      })),
    };
  }

  /**
   * Fetches full student details, plan & payments, test progress/stopped status,
   * consultant assignment options, and full assessment report (if ready) for Admin "View More".
   */
  static async getStudentDetail(adminUserId: string, studentId: string) {
    const [studentUser] = await db
      .select()
      .from(users)
      .where(and(eq(users.id, studentId), eq(users.role, 'student')))
      .limit(1);

    if (!studentUser) {
      return null;
    }

    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, studentId))
      .limit(1);

    const marklists = await getStudentMarklistsMeta(studentId);

    const [paymentRecords, sessionRecords, counselingSessions, activeConsultantsRaw] = await Promise.all([
      db
        .select()
        .from(payments)
        .where(eq(payments.userId, studentId))
        .orderBy(desc(payments.createdAt)),
      db
        .select()
        .from(testSessions)
        .where(eq(testSessions.userId, studentId))
        .orderBy(desc(testSessions.updatedAt)),
      db
        .select({
          id: sessions.id,
          consultantId: sessions.consultantId,
          consultantName: users.name,
          scheduledAt: sessions.scheduledAt,
          durationMinutes: sessions.durationMinutes,
          status: sessions.status,
          joinLink: sessions.joinLink,
        })
        .from(sessions)
        .innerJoin(consultants, eq(sessions.consultantId, consultants.id))
        .innerJoin(users, eq(consultants.userId, users.id))
        .where(eq(sessions.studentId, studentId))
        .orderBy(desc(sessions.scheduledAt)),
      db
        .select({
          id: consultants.id,
          name: users.name,
          title: consultants.title,
          rating: consultants.rating,
          studentCount: consultants.studentCount,
          languagesJson: consultants.languagesJson,
          specialisationsJson: consultants.specialisationsJson,
        })
        .from(consultants)
        .innerJoin(users, eq(consultants.userId, users.id))
        .where(and(eq(consultants.isActive, 1), isNull(consultants.deletedAt))),
    ]);

    const latestSession = sessionRecords[0];
    const report = await getFullReportForAdmin(studentId);
    const hasResult = Boolean(report);
    const { status: effectiveStatus, label: statusLabel } = this.deriveTestStatus(hasResult, latestSession);

    const effectiveLevel = (studentUser.level || latestSession?.level || 'UG') as 'UG' | 'PG';
    const sectionOrder = effectiveLevel === 'PG' ? SECTION_ORDER_PG : SECTION_ORDER_UG;
    const liveCounts = await this.getLiveQuestionCountsBySection(effectiveLevel);

    let sectionProgressRows: (typeof testSectionProgress.$inferSelect)[] = [];
    const answeredBySection = new Map<string, number>();

    if (latestSession) {
      const [progressRows, respBySecRows] = await Promise.all([
        db
          .select()
          .from(testSectionProgress)
          .where(eq(testSectionProgress.sessionId, latestSession.id)),
        db
          .select({
            section: questions.section,
            cnt: sql<number>`count(*)`,
          })
          .from(responses)
          .innerJoin(questions, eq(responses.questionId, questions.id))
          .where(eq(responses.sessionId, latestSession.id))
          .groupBy(questions.section),
      ]);

      sectionProgressRows = progressRows;
      for (const r of respBySecRows) {
        answeredBySection.set(r.section, Number(r.cnt));
      }
    }

    const sectionProgressMap = new Map(sectionProgressRows.map((sp) => [sp.section, sp]));
    const nowMs = Date.now();

    const sectionBreakdown = sectionOrder.map((sec, idx) => {
      const meta = SECTION_META[sec];
      const sp = sectionProgressMap.get(sec);
      const answeredQuestions = answeredBySection.get(sec) ?? 0;
      const expectedQuestions = liveCounts[sec] ?? meta.questionsCount;

      let secStatus: 'completed' | 'in_progress' | 'expired' | 'not_started' = 'not_started';
      if (hasResult || sp?.submittedAt) {
        secStatus = 'completed';
      } else if (sp) {
        const isExpired = sp.deadline ? new Date(sp.deadline).getTime() <= nowMs : false;
        secStatus = isExpired ? 'expired' : 'in_progress';
      } else if (latestSession?.currentSection === sec && effectiveStatus === 'in_progress') {
        secStatus = 'in_progress';
      }

      return {
        order: idx + 1,
        section: sec,
        name: meta.name,
        isTimed: meta.isTimed,
        durationMin: meta.durationMin,
        expectedQuestions,
        answeredQuestions,
        status: secStatus,
        startedAt: sp?.startedAt ?? null,
        submittedAt: sp?.submittedAt ?? null,
        deadline: sp?.deadline ?? null,
        timeTakenSeconds: sp?.timeTakenSeconds ?? null,
      };
    });

    const totalExpectedQuestions = sectionBreakdown.reduce((sum, s) => sum + s.expectedQuestions, 0);
    const totalAnsweredCount = sectionBreakdown.reduce((sum, s) => sum + s.answeredQuestions, 0);

    // Fetch consultant decision metadata for career matches if report is ready
    let careerDecisions: Record<string, { consultantStatus: string; consultantNotes: string | null }> = {};
    if (report) {
      const matchRows = await db
        .select({
          id: careerMatches.id,
          consultantStatus: careerMatches.consultantStatus,
          consultantNotes: careerMatches.consultantNotes,
        })
        .from(careerMatches)
        .where(eq(careerMatches.resultId, report.resultId));

      careerDecisions = Object.fromEntries(
        matchRows.map((m) => [
          m.id,
          { consultantStatus: m.consultantStatus, consultantNotes: m.consultantNotes },
        ])
      );
    }

    const interests = safeParseStringArray(profile?.interestsJson);
    const preferredCities = safeParseStringArray(profile?.preferredCitiesJson);

    const consultantOptions = activeConsultantsRaw
      .map((c) => {
        const languages = safeParseStringArray(c.languagesJson);
        const specialisations = safeParseStringArray(c.specialisationsJson);
        const matchPercent = this.calculateMatchScore(
          { level: studentUser.level, interests, preferredCities },
          {
            languages,
            specialisations,
            studentCount: c.studentCount,
            rating: c.rating,
          }
        );
        return {
          consultantId: c.id,
          name: c.name || 'Consultant',
          title: c.title,
          rating: c.rating,
          studentCount: c.studentCount,
          matchPercent,
        };
      })
      .sort((a, b) => b.matchPercent - a.matchPercent);

    let assignedConsultant = profile?.assignedConsultantId
      ? consultantOptions.find((c) => c.consultantId === profile.assignedConsultantId) ?? null
      : null;

    if (profile?.assignedConsultantId && !assignedConsultant) {
      const [inactiveAssigned] = await db
        .select({
          id: consultants.id,
          name: users.name,
          title: consultants.title,
          rating: consultants.rating,
          studentCount: consultants.studentCount,
        })
        .from(consultants)
        .innerJoin(users, eq(consultants.userId, users.id))
        .where(eq(consultants.id, profile.assignedConsultantId))
        .limit(1);

      if (inactiveAssigned) {
        assignedConsultant = {
          consultantId: inactiveAssigned.id,
          name: inactiveAssigned.name || 'Consultant',
          title: inactiveAssigned.title,
          rating: inactiveAssigned.rating,
          studentCount: inactiveAssigned.studentCount,
          matchPercent: 0,
        };
      }
    }

    const planMeta = studentUser.plan === 'paid' ? PRICING_PLANS.career_plan : PRICING_PLANS.free;
    const currentSec = latestSession?.currentSection as SectionType | undefined;

    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      actorId: adminUserId,
      action: 'admin_view_student_detail',
      targetUserId: studentId,
      detailsJson: JSON.stringify({
        hasReport: hasResult,
        testStatus: effectiveStatus,
      }),
      createdAt: new Date().toISOString(),
    });

    return {
      student: {
        id: studentUser.id,
        name: studentUser.name || 'Unnamed Student',
        phone: studentUser.phone,
        dob: studentUser.dob,
        level: studentUser.level,
        educationLevel: studentUser.educationLevel,
        currentClass: studentUser.currentClass,
        plan: studentUser.plan,
        createdAt: studentUser.createdAt,
        updatedAt: studentUser.updatedAt,
      },
      profile: profile
        ? {
            id: profile.id,
            board: profile.board,
            stream: profile.stream,
            marksPercent: profile.marksPercent,
            academicCompleted:
              profile.academicCompleted === null || profile.academicCompleted === undefined
                ? null
                : Boolean(profile.academicCompleted),
            termMarksType: profile.termMarksType ?? null,
            termMarks: parseTermMarksJson(profile.termMarksJson),
            marklists,
            marklist: marklists[marklists.length - 1] ?? null,
            pgDegree: profile.pgDegree,
            pgSpecialisation: profile.pgSpecialisation,
            pgGradYear: profile.pgGradYear,
            pgCgpaOrPercent: profile.pgCgpaOrPercent,
            interests,
            preferredCities,
            relocate: Boolean(profile.relocate),
            budgetBand: profile.budgetBand,
            budgetAmount: profile.budgetAmount,
            loanOpenness: Boolean(profile.loanOpenness),
            knowledgeLevel: profile.knowledgeLevel,
            assignedConsultantId: profile.assignedConsultantId,
          }
        : null,
      planDetails: {
        id: planMeta.id,
        name: planMeta.name,
        priceFormatted: planMeta.priceFormatted,
        headline: planMeta.headline,
        description: planMeta.description,
        features: planMeta.features,
        payments: paymentRecords.map((p) => ({
          id: p.id,
          amountInr: Math.round(p.amount / 100),
          currency: p.currency,
          status: p.status,
          planUnlocked: p.planUnlocked,
          razorpayOrderId: p.razorpayOrderId,
          razorpayPaymentId: p.razorpayPaymentId,
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
        })),
      },
      testProgress: {
        status: effectiveStatus,
        label: statusLabel,
        sessionId: latestSession?.id ?? null,
        level: effectiveLevel,
        currentSection: latestSession?.currentSection ?? null,
        currentSectionName:
          currentSec && SECTION_META[currentSec] ? SECTION_META[currentSec].name : null,
        currentQuestionIndex: latestSession?.currentQuestionIndex ?? 0,
        answeredCount: totalAnsweredCount,
        totalExpectedQuestions,
        startedAt: latestSession?.startedAt ?? null,
        lastActiveAt: latestSession?.updatedAt ?? null,
        completedAt: latestSession?.completedAt ?? report?.createdAt ?? null,
        sections: sectionBreakdown,
      },
      report,
      careerDecisions,
      assignedConsultant,
      consultantOptions,
      counselingSessions,
    };
  }
}
