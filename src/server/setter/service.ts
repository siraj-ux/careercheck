import crypto from 'crypto';
import { eq, and, desc, asc, isNull, inArray, sql } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { users, studentProfiles } from '@/server/db/schema/users';
import { consultants, sessions } from '@/server/db/schema/consultants';
import {
  questions,
  results,
  testSessions,
  testSectionProgress,
  responses,
} from '@/server/db/schema/tests';
import {
  leadTracking,
  assessmentSchedules,
  assessmentSupportLogs,
  LeadStage,
  LeadPriorityTier,
  AssessmentMode,
  AssessmentScheduleStatus,
  SupportCategory,
  SupportLogStatus,
} from '@/server/db/schema/setters';
import { auditLogs } from '@/server/db/schema/system';
import { AdminService } from '@/server/admin/service';
import { NotificationService } from '@/server/notifications/service';
import {
  SECTION_META,
  SECTION_ORDER_UG,
  SECTION_ORDER_PG,
  SectionType,
} from '@/lib/constants/sections';
import {
  computeStudentAcademicPriority,
  LEAD_STAGE_META,
  SetterLeadsQuery,
} from '@/lib/setter/setterSchema';
import { resolveAssessmentLevel } from '@/lib/auth/signupSchema';

function safeParseArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function formatIstDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

export class SetterService {
  /**
   * Resolves effective lead stage combining explicit setter tracking with live assessment/booking state.
   */
  private static deriveLeadStage(params: {
    manualStage?: LeadStage | null;
    hasResult: boolean;
    testStatus: 'completed' | 'in_progress' | 'abandoned' | 'not_started';
    hasAssessmentSchedule: boolean;
    hasAssignedConsultant: boolean;
    hasUpcomingConsultantSession: boolean;
  }): LeadStage {
    if (params.manualStage) {
      return params.manualStage;
    }
    if (params.hasUpcomingConsultantSession) return 'session_scheduled';
    if (params.hasAssignedConsultant) return 'consultant_assigned';
    if (params.hasResult || params.testStatus === 'completed') return 'assessment_completed';
    if (params.testStatus === 'in_progress' || params.testStatus === 'abandoned') {
      return 'assessment_in_progress';
    }
    if (params.hasAssessmentSchedule) return 'assessment_scheduled';
    return 'new_lead';
  }

  /**
   * Lists prioritized student leads, assessment schedules, support overview, and consultant roster.
   */
  static async getDashboardData(query: SetterLeadsQuery) {
    const [studentRows, allTracking, allTestSessions, allResults, allSchedules, allSessions, allSupportLogs, activeConsultantsRaw] =
      await Promise.all([
        db
          .select({
            id: users.id,
            name: users.name,
            phone: users.phone,
            level: users.level,
            plan: users.plan,
            dob: users.dob,
            place: users.place,
            registeringAs: users.registeringAs,
            educationLevel: users.educationLevel,
            currentClass: users.currentClass,
            createdAt: users.createdAt,
            board: studentProfiles.board,
            stream: studentProfiles.stream,
            marksPercent: studentProfiles.marksPercent,
            pgDegree: studentProfiles.pgDegree,
            pgSpecialisation: studentProfiles.pgSpecialisation,
            interestsJson: studentProfiles.interestsJson,
            preferredCitiesJson: studentProfiles.preferredCitiesJson,
            assignedConsultantId: studentProfiles.assignedConsultantId,
          })
          .from(users)
          .leftJoin(studentProfiles, eq(users.id, studentProfiles.userId))
          .where(eq(users.role, 'student'))
          .orderBy(desc(users.createdAt)),
        db.select().from(leadTracking),
        db.select().from(testSessions).orderBy(desc(testSessions.updatedAt)),
        db
          .select({
            id: results.id,
            userId: results.userId,
            riasecCode: results.riasecCode,
            createdAt: results.createdAt,
          })
          .from(results)
          .orderBy(desc(results.createdAt)),
        db.select().from(assessmentSchedules).orderBy(asc(assessmentSchedules.scheduledAt)),
        db
          .select({
            id: sessions.id,
            studentId: sessions.studentId,
            consultantId: sessions.consultantId,
            scheduledAt: sessions.scheduledAt,
            durationMinutes: sessions.durationMinutes,
            status: sessions.status,
            joinLink: sessions.joinLink,
          })
          .from(sessions)
          .orderBy(asc(sessions.scheduledAt)),
        db.select().from(assessmentSupportLogs).orderBy(desc(assessmentSupportLogs.createdAt)),
        db
          .select({
            id: consultants.id,
            userId: consultants.userId,
            name: users.name,
            phone: users.phone,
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
      ]);

    const trackingMap = new Map(allTracking.map((t) => [t.studentId, t]));
    const latestSessionMap = new Map<string, typeof allTestSessions[number]>();
    for (const ts of allTestSessions) {
      if (!latestSessionMap.has(ts.userId)) {
        latestSessionMap.set(ts.userId, ts);
      }
    }

    const latestResultMap = new Map<string, typeof allResults[number]>();
    for (const r of allResults) {
      if (!latestResultMap.has(r.userId)) {
        latestResultMap.set(r.userId, r);
      }
    }

    // Response counts per latest test session
    const latestSessionIds = Array.from(latestSessionMap.values()).map((s) => s.id);
    const responseCountMap = new Map<string, number>();
    if (latestSessionIds.length > 0) {
      const counts = await db
        .select({
          sessionId: responses.sessionId,
          cnt: sql<number>`count(*)`,
        })
        .from(responses)
        .where(inArray(responses.sessionId, latestSessionIds))
        .groupBy(responses.sessionId);

      for (const c of counts) {
        responseCountMap.set(c.sessionId, Number(c.cnt));
      }
    }

    const consultantById = new Map(
      activeConsultantsRaw.map((c) => [
        c.id,
        {
          id: c.id,
          userId: c.userId,
          name: c.name || 'Consultant',
          phone: c.phone,
          title: c.title,
          rating: c.rating,
          studentCount: c.studentCount,
          languages: safeParseArray(c.languagesJson),
          specialisations: safeParseArray(c.specialisationsJson),
        },
      ])
    );

    const schedulesByStudent = new Map<string, typeof allSchedules>();
    for (const sch of allSchedules) {
      if (!schedulesByStudent.has(sch.studentId)) schedulesByStudent.set(sch.studentId, []);
      schedulesByStudent.get(sch.studentId)!.push(sch);
    }

    const sessionsByStudent = new Map<string, typeof allSessions>();
    for (const sess of allSessions) {
      if (!sessionsByStudent.has(sess.studentId)) sessionsByStudent.set(sess.studentId, []);
      sessionsByStudent.get(sess.studentId)!.push(sess);
    }

    const supportByStudent = new Map<string, typeof allSupportLogs>();
    for (const log of allSupportLogs) {
      if (!supportByStudent.has(log.studentId)) supportByStudent.set(log.studentId, []);
      supportByStudent.get(log.studentId)!.push(log);
    }

    const ugTotalQuestions = SECTION_ORDER_UG.reduce((sum, s) => sum + SECTION_META[s].questionsCount, 0);
    const pgTotalQuestions = SECTION_ORDER_PG.reduce((sum, s) => sum + SECTION_META[s].questionsCount, 0);

    const enrichedLeads = studentRows.map((s) => {
      const tracking = trackingMap.get(s.id) ?? null;
      const latestSession = latestSessionMap.get(s.id);
      const latestResult = latestResultMap.get(s.id);

      const testStatus: 'completed' | 'in_progress' | 'abandoned' | 'not_started' =
        latestResult || latestSession?.status === 'completed'
          ? 'completed'
          : latestSession?.status === 'in_progress'
            ? 'in_progress'
            : latestSession?.status === 'abandoned'
              ? 'abandoned'
              : 'not_started';

      const effectiveTrack = resolveAssessmentLevel(s);
      const totalExpectedQuestions = effectiveTrack === 'PG' ? pgTotalQuestions : ugTotalQuestions;
      const answeredCount = latestSession ? (responseCountMap.get(latestSession.id) ?? 0) : 0;
      const currentSection = latestSession?.currentSection as SectionType | undefined;
      const currentSectionName =
        currentSection && SECTION_META[currentSection] ? SECTION_META[currentSection].name : null;

      const studentSchedules = schedulesByStudent.get(s.id) ?? [];
      const activeAssessmentSchedule =
        studentSchedules.find((sch) => sch.status === 'scheduled' || sch.status === 'in_progress') ??
        studentSchedules[studentSchedules.length - 1] ??
        null;

      const studentSessions = sessionsByStudent.get(s.id) ?? [];
      const upcomingConsultantSession =
        studentSessions.find((sess) => sess.status === 'scheduled') ??
        studentSessions[studentSessions.length - 1] ??
        null;

      const assignedConsultant = s.assignedConsultantId
        ? consultantById.get(s.assignedConsultantId) ?? null
        : null;

      const studentSupportLogs = supportByStudent.get(s.id) ?? [];
      const openSupportCount = studentSupportLogs.filter((l) => l.status !== 'resolved').length;
      const latestSupportLog = studentSupportLogs[0] ?? null;

      const priority = computeStudentAcademicPriority({
        educationLevel: s.educationLevel,
        level: s.level,
        currentClass: s.currentClass,
        course: s.pgDegree,
        priorityOverride: (tracking?.priorityOverride as LeadPriorityTier | null) ?? null,
      });

      const stage = this.deriveLeadStage({
        manualStage: tracking?.stage ?? null,
        hasResult: Boolean(latestResult),
        testStatus,
        hasAssessmentSchedule: Boolean(activeAssessmentSchedule),
        hasAssignedConsultant: Boolean(s.assignedConsultantId),
        hasUpcomingConsultantSession: upcomingConsultantSession?.status === 'scheduled',
      });

      const interests = safeParseArray(s.interestsJson);
      const preferredCities = safeParseArray(s.preferredCitiesJson);

      const consultantMatches = Array.from(consultantById.values())
        .map((c) => ({
          consultantId: c.id,
          name: c.name,
          title: c.title,
          rating: c.rating,
          studentCount: c.studentCount,
          matchPercent: AdminService.calculateMatchScore(
            { level: s.level, interests, preferredCities },
            {
              languages: c.languages,
              specialisations: c.specialisations,
              studentCount: c.studentCount,
              rating: c.rating,
            }
          ),
        }))
        .sort((a, b) => b.matchPercent - a.matchPercent);

      const needsSupport =
        testStatus === 'in_progress' ||
        testStatus === 'abandoned' ||
        openSupportCount > 0 ||
        Boolean(
          activeAssessmentSchedule &&
            activeAssessmentSchedule.status === 'scheduled' &&
            testStatus !== 'completed'
        );

      return {
        studentId: s.id,
        name: s.name || 'Unnamed Student',
        phone: s.phone,
        place: s.place,
        registeringAs: s.registeringAs || 'student',
        dob: s.dob,
        level: s.level,
        educationLevel: s.educationLevel,
        currentClass: s.currentClass,
        plan: s.plan,
        createdAt: s.createdAt,
        academic: {
          board: s.board,
          stream: s.stream,
          marksPercent: s.marksPercent,
          course: s.pgDegree,
          specialisation: s.pgSpecialisation,
          interests,
          preferredCities,
        },
        priority,
        stage,
        stageLabel: LEAD_STAGE_META[stage].label,
        tracking: tracking
          ? {
              stage: tracking.stage,
              priorityOverride: tracking.priorityOverride,
              lastContactedAt: tracking.lastContactedAt,
              nextFollowUpAt: tracking.nextFollowUpAt,
              notes: tracking.notes,
              updatedAt: tracking.updatedAt,
            }
          : null,
        testProgress: {
          status: testStatus,
          sessionId: latestSession?.id ?? null,
          currentSection: latestSession?.currentSection ?? null,
          currentSectionName,
          answeredCount,
          totalExpectedQuestions,
          progressPct:
            totalExpectedQuestions > 0
              ? Math.min(100, Math.round((answeredCount / totalExpectedQuestions) * 100))
              : 0,
          reportReady: Boolean(latestResult),
          riasecCode: latestResult?.riasecCode ?? null,
          lastActiveAt: latestSession?.updatedAt ?? null,
        },
        assessmentSchedule: activeAssessmentSchedule,
        assignedConsultant: assignedConsultant
          ? {
              consultantId: assignedConsultant.id,
              name: assignedConsultant.name,
              title: assignedConsultant.title,
            }
          : null,
        consultantSession: upcomingConsultantSession
          ? {
              ...upcomingConsultantSession,
              consultantName:
                consultantById.get(upcomingConsultantSession.consultantId)?.name || 'Consultant',
            }
          : null,
        consultantOptions: consultantMatches,
        support: {
          needsSupport,
          openCount: openSupportCount,
          totalLogsCount: studentSupportLogs.length,
          latestLog: latestSupportLog,
        },
      };
    });

    // Global KPI summary before filtering
    const summary = {
      totalLeads: enrichedLeads.length,
      highPriorityCount: enrichedLeads.filter((l) => l.priority.tier === 'high').length,
      plusTwoCount: enrichedLeads.filter((l) => l.priority.isPlusTwo).length,
      thirdYearUgCount: enrichedLeads.filter((l) => l.priority.isThirdYearCollege).length,
      assessmentsScheduledCount: enrichedLeads.filter(
        (l) =>
          l.assessmentSchedule &&
          (l.assessmentSchedule.status === 'scheduled' || l.assessmentSchedule.status === 'in_progress')
      ).length,
      consultantSessionsScheduledCount: enrichedLeads.filter(
        (l) => l.consultantSession && l.consultantSession.status === 'scheduled'
      ).length,
      needsAssessmentSupportCount: enrichedLeads.filter((l) => l.support.needsSupport).length,
    };

    // Filtering
    const searchLower = query.search.trim().toLowerCase();
    const filteredLeads = enrichedLeads.filter((lead) => {
      if (searchLower) {
        const haystack = [
          lead.name,
          lead.phone,
          lead.place ?? '',
          lead.studentId,
          lead.academic.stream ?? '',
          lead.academic.course ?? '',
          lead.priority.educationSummary,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(searchLower)) return false;
      }

      if (query.priority !== 'all' && lead.priority.tier !== query.priority) return false;
      if (query.stage !== 'all' && lead.stage !== query.stage) return false;
      if (query.testStatus !== 'all' && lead.testProgress.status !== query.testStatus) return false;

      if (query.academicFocus === 'plus2_and_ug3') {
        if (!lead.priority.isPlusTwo && !lead.priority.isThirdYearCollege) return false;
      } else if (query.academicFocus === 'plus2') {
        if (!lead.priority.isPlusTwo) return false;
      } else if (query.academicFocus === 'ug3') {
        if (!lead.priority.isThirdYearCollege) return false;
      } else if (query.academicFocus === 'school') {
        if (lead.educationLevel !== 'School' && !lead.priority.isPlusTwo) return false;
      } else if (query.academicFocus === 'ug') {
        if (lead.educationLevel !== 'UG' || lead.priority.isPlusTwo) return false;
      }

      return true;
    });

    // Sorting
    filteredLeads.sort((a, b) => {
      if (query.sortBy === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (query.sortBy === 'scheduled') {
        const aTime =
          a.assessmentSchedule?.scheduledAt || a.consultantSession?.scheduledAt || '9999-12-31T00:00:00Z';
        const bTime =
          b.assessmentSchedule?.scheduledAt || b.consultantSession?.scheduledAt || '9999-12-31T00:00:00Z';
        const cmp = new Date(aTime).getTime() - new Date(bTime).getTime();
        if (cmp !== 0) return cmp;
      }
      // Default: prioritize high priority (+2 and 3rd-year college) first
      if (b.priority.score !== a.priority.score) {
        return b.priority.score - a.priority.score;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const totalCount = filteredLeads.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / query.pageSize));
    const safePage = Math.min(query.page, totalPages);
    const offset = (safePage - 1) * query.pageSize;
    const leads = filteredLeads.slice(offset, offset + query.pageSize);

    // Upcoming assessment schedules across all students
    const studentNameMap = new Map(studentRows.map((s) => [s.id, s]));
    const assessmentScheduleList = allSchedules
      .map((sch) => {
        const stu = studentNameMap.get(sch.studentId);
        const prio = computeStudentAcademicPriority({
          educationLevel: stu?.educationLevel,
          level: stu?.level,
          currentClass: stu?.currentClass,
          course: stu?.pgDegree,
          priorityOverride:
            (trackingMap.get(sch.studentId)?.priorityOverride as LeadPriorityTier | null) ?? null,
        });
        return {
          ...sch,
          studentName: stu?.name || 'Unnamed Student',
          studentPhone: stu?.phone || '',
          educationSummary: prio.educationSummary,
          priorityTier: prio.tier,
          priorityBadge: prio.badgeLabel,
        };
      })
      .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

    // Assessment Support Queue (students needing guidance or actively testing)
    const supportQueue = enrichedLeads
      .filter(
        (l) =>
          l.support.needsSupport ||
          l.testProgress.status !== 'completed' ||
          l.support.totalLogsCount > 0
      )
      .sort((a, b) => {
        if (Number(b.support.needsSupport) !== Number(a.support.needsSupport)) {
          return Number(b.support.needsSupport) - Number(a.support.needsSupport);
        }
        return b.priority.score - a.priority.score;
      })
      .slice(0, 30);

    return {
      summary,
      leads,
      assessmentSchedules: assessmentScheduleList,
      supportQueue,
      activeConsultants: Array.from(consultantById.values()),
      pagination: {
        page: safePage,
        pageSize: query.pageSize,
        totalCount,
        totalPages,
        hasPrev: safePage > 1,
        hasNext: safePage < totalPages,
      },
    };
  }

  /**
   * Detailed Lead & Assessment Support view for a specific student.
   */
  static async getLeadDetail(studentId: string) {
    const [student] = await db
      .select()
      .from(users)
      .where(and(eq(users.id, studentId), eq(users.role, 'student')))
      .limit(1);

    if (!student) return null;

    const [[profile], [tracking], testSessionRows, resultRows, scheduleRows, sessionRows, supportRows] =
      await Promise.all([
        db.select().from(studentProfiles).where(eq(studentProfiles.userId, studentId)).limit(1),
        db.select().from(leadTracking).where(eq(leadTracking.studentId, studentId)).limit(1),
        db
          .select()
          .from(testSessions)
          .where(eq(testSessions.userId, studentId))
          .orderBy(desc(testSessions.updatedAt)),
        db
          .select({ id: results.id, riasecCode: results.riasecCode, createdAt: results.createdAt })
          .from(results)
          .where(eq(results.userId, studentId))
          .orderBy(desc(results.createdAt))
          .limit(1),
        db
          .select()
          .from(assessmentSchedules)
          .where(eq(assessmentSchedules.studentId, studentId))
          .orderBy(desc(assessmentSchedules.scheduledAt)),
        db
          .select({
            id: sessions.id,
            consultantId: sessions.consultantId,
            consultantName: users.name,
            consultantTitle: consultants.title,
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
            id: assessmentSupportLogs.id,
            setterId: assessmentSupportLogs.setterId,
            setterName: users.name,
            sessionId: assessmentSupportLogs.sessionId,
            category: assessmentSupportLogs.category,
            status: assessmentSupportLogs.status,
            summary: assessmentSupportLogs.summary,
            actionTaken: assessmentSupportLogs.actionTaken,
            createdAt: assessmentSupportLogs.createdAt,
            updatedAt: assessmentSupportLogs.updatedAt,
          })
          .from(assessmentSupportLogs)
          .leftJoin(users, eq(assessmentSupportLogs.setterId, users.id))
          .where(eq(assessmentSupportLogs.studentId, studentId))
          .orderBy(desc(assessmentSupportLogs.createdAt)),
      ]);

    const latestSession = testSessionRows[0];
    const effectiveTrack = (latestSession?.level || resolveAssessmentLevel(student)) as 'UG' | 'PG';
    const sectionOrder = effectiveTrack === 'PG' ? SECTION_ORDER_PG : SECTION_ORDER_UG;

    let sectionProgressRows: (typeof testSectionProgress.$inferSelect)[] = [];
    const answeredBySection = new Map<string, number>();

    if (latestSession) {
      const [spRows, respCounts] = await Promise.all([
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
      sectionProgressRows = spRows;
      for (const r of respCounts) {
        answeredBySection.set(r.section, Number(r.cnt));
      }
    }

    const spMap = new Map(sectionProgressRows.map((sp) => [sp.section, sp]));
    const nowMs = Date.now();
    const hasResult = Boolean(resultRows[0]);

    const sectionBreakdown = sectionOrder.map((sec, idx) => {
      const meta = SECTION_META[sec];
      const sp = spMap.get(sec);
      const answeredQuestions = answeredBySection.get(sec) ?? 0;

      let secStatus: 'completed' | 'in_progress' | 'expired' | 'not_started' = 'not_started';
      if (hasResult || sp?.submittedAt) {
        secStatus = 'completed';
      } else if (sp) {
        const isExpired = sp.deadline ? new Date(sp.deadline).getTime() <= nowMs : false;
        secStatus = isExpired ? 'expired' : 'in_progress';
      } else if (latestSession?.currentSection === sec && latestSession.status === 'in_progress') {
        secStatus = 'in_progress';
      }

      return {
        order: idx + 1,
        section: sec,
        name: meta.name,
        isTimed: meta.isTimed,
        durationMin: meta.durationMin,
        expectedQuestions: meta.questionsCount,
        answeredQuestions,
        status: secStatus,
        startedAt: sp?.startedAt ?? null,
        submittedAt: sp?.submittedAt ?? null,
        deadline: sp?.deadline ?? null,
      };
    });

    const priority = computeStudentAcademicPriority({
      educationLevel: student.educationLevel,
      level: student.level,
      currentClass: student.currentClass,
      course: profile?.pgDegree,
      priorityOverride: (tracking?.priorityOverride as LeadPriorityTier | null) ?? null,
    });

    return {
      student: {
        id: student.id,
        name: student.name || 'Unnamed Student',
        phone: student.phone,
        dob: student.dob,
        place: student.place,
        registeringAs: student.registeringAs || 'student',
        level: student.level,
        educationLevel: student.educationLevel,
        currentClass: student.currentClass,
        plan: student.plan,
        createdAt: student.createdAt,
      },
      profile: profile
        ? {
            board: profile.board,
            stream: profile.stream,
            marksPercent: profile.marksPercent,
            course: profile.pgDegree,
            specialisation: profile.pgSpecialisation,
            interests: safeParseArray(profile.interestsJson),
            preferredCities: safeParseArray(profile.preferredCitiesJson),
            budgetBand: profile.budgetBand,
            assignedConsultantId: profile.assignedConsultantId,
          }
        : null,
      priority,
      tracking: tracking ?? null,
      testProgress: {
        sessionId: latestSession?.id ?? null,
        status:
          hasResult || latestSession?.status === 'completed'
            ? 'completed'
            : latestSession?.status ?? 'not_started',
        currentSection: latestSession?.currentSection ?? null,
        lastActiveAt: latestSession?.updatedAt ?? null,
        reportReady: hasResult,
        riasecCode: resultRows[0]?.riasecCode ?? null,
        sections: sectionBreakdown,
      },
      assessmentSchedules: scheduleRows,
      counselingSessions: sessionRows,
      supportLogs: supportRows,
    };
  }

  /**
   * Updates lead tracking stage, priority override, contact timestamp, follow-up & notes.
   */
  static async updateLeadTracking(
    setterUserId: string,
    data: {
      studentId: string;
      stage: LeadStage;
      priorityOverride?: LeadPriorityTier | null;
      nextFollowUpAt?: string | null;
      markContacted?: boolean;
      notes?: string | null;
    }
  ) {
    const [student] = await db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.id, data.studentId))
      .limit(1);

    if (!student || student.role !== 'student') {
      throw new Error('Student lead not found.');
    }

    const now = new Date().toISOString();
    const [existing] = await db
      .select()
      .from(leadTracking)
      .where(eq(leadTracking.studentId, data.studentId))
      .limit(1);

    const lastContactedAt = data.markContacted ? now : existing?.lastContactedAt ?? null;
    const priorityOverride =
      data.priorityOverride === undefined
        ? existing?.priorityOverride ?? null
        : data.priorityOverride;
    const nextFollowUpAt =
      data.nextFollowUpAt === undefined ? existing?.nextFollowUpAt ?? null : data.nextFollowUpAt || null;
    const notes = data.notes === undefined ? existing?.notes ?? null : data.notes || null;

    if (existing) {
      await db
        .update(leadTracking)
        .set({
          setterId: setterUserId,
          stage: data.stage,
          priorityOverride,
          lastContactedAt,
          nextFollowUpAt,
          notes,
          updatedAt: now,
        })
        .where(eq(leadTracking.id, existing.id));
    } else {
      await db.insert(leadTracking).values({
        id: crypto.randomUUID(),
        studentId: data.studentId,
        setterId: setterUserId,
        stage: data.stage,
        priorityOverride,
        lastContactedAt,
        nextFollowUpAt,
        notes,
        createdAt: now,
        updatedAt: now,
      });
    }

    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      actorId: setterUserId,
      action: 'setter_update_lead_stage',
      targetUserId: data.studentId,
      detailsJson: JSON.stringify({
        stage: data.stage,
        priorityOverride,
        nextFollowUpAt,
      }),
      createdAt: now,
    });

    return { success: true, studentId: data.studentId, stage: data.stage };
  }

  /**
   * Assigns a consultant to a student AND schedules their consultation date & time.
   */
  static async assignConsultantWithSchedule(
    setterUserId: string,
    data: {
      studentId: string;
      consultantId: string;
      scheduledAt: string;
      durationMinutes?: number;
      joinLink?: string | null;
      notes?: string | null;
    }
  ) {
    const [student] = await db
      .select({ id: users.id, name: users.name, role: users.role })
      .from(users)
      .where(eq(users.id, data.studentId))
      .limit(1);
    if (!student || student.role !== 'student') {
      throw new Error('Student not found.');
    }

    const [consultant] = await db
      .select({
        id: consultants.id,
        userId: consultants.userId,
        name: users.name,
        studentCount: consultants.studentCount,
        isActive: consultants.isActive,
        deletedAt: consultants.deletedAt,
      })
      .from(consultants)
      .innerJoin(users, eq(consultants.userId, users.id))
      .where(and(eq(consultants.id, data.consultantId), isNull(consultants.deletedAt)))
      .limit(1);

    if (!consultant || consultant.isActive !== 1) {
      throw new Error('Selected consultant is unavailable.');
    }

    const scheduledDate = new Date(data.scheduledAt);
    if (Number.isNaN(scheduledDate.getTime())) {
      throw new Error('Invalid scheduled consultation date and time.');
    }
    const scheduledIso = scheduledDate.toISOString();
    const durationMinutes = data.durationMinutes ?? 45;

    // Check overlap against consultant's existing scheduled sessions
    const existingConsultantSessions = await db
      .select({
        id: sessions.id,
        scheduledAt: sessions.scheduledAt,
        durationMinutes: sessions.durationMinutes,
      })
      .from(sessions)
      .where(and(eq(sessions.consultantId, data.consultantId), eq(sessions.status, 'scheduled')));

    const targetStartMs = scheduledDate.getTime();
    const targetEndMs = targetStartMs + durationMinutes * 60 * 1000;

    for (const s of existingConsultantSessions) {
      const sStart = new Date(s.scheduledAt).getTime();
      const sEnd = sStart + s.durationMinutes * 60 * 1000;
      if (targetStartMs < sEnd && targetEndMs > sStart) {
        throw new Error(
          `Consultant already has a scheduled session overlapping ${formatIstDateTime(s.scheduledAt)} IST. Please choose another time.`
        );
      }
    }

    const now = new Date().toISOString();
    const sessionId = crypto.randomUUID();
    const joinLink = data.joinLink?.trim() || null;

    await db.transaction(async (tx) => {
      const [existingProfile] = await tx
        .select({
          id: studentProfiles.id,
          assignedConsultantId: studentProfiles.assignedConsultantId,
        })
        .from(studentProfiles)
        .where(eq(studentProfiles.userId, data.studentId))
        .limit(1);

      const prevConsultantId = existingProfile?.assignedConsultantId ?? null;

      if (existingProfile) {
        await tx
          .update(studentProfiles)
          .set({ assignedConsultantId: consultant.id, updatedAt: now })
          .where(eq(studentProfiles.userId, data.studentId));
      } else {
        await tx.insert(studentProfiles).values({
          id: crypto.randomUUID(),
          userId: data.studentId,
          assignedConsultantId: consultant.id,
          createdAt: now,
          updatedAt: now,
        });
      }

      if (prevConsultantId && prevConsultantId !== consultant.id) {
        const [prevConsultant] = await tx
          .select({ studentCount: consultants.studentCount })
          .from(consultants)
          .where(eq(consultants.id, prevConsultantId))
          .limit(1);
        if (prevConsultant) {
          await tx
            .update(consultants)
            .set({ studentCount: Math.max(0, prevConsultant.studentCount - 1), updatedAt: now })
            .where(eq(consultants.id, prevConsultantId));
        }
      }

      if (prevConsultantId !== consultant.id) {
        await tx
          .update(consultants)
          .set({ studentCount: consultant.studentCount + 1, updatedAt: now })
          .where(eq(consultants.id, consultant.id));
      }

      await tx.insert(sessions).values({
        id: sessionId,
        studentId: data.studentId,
        consultantId: consultant.id,
        scheduledAt: scheduledIso,
        durationMinutes,
        status: 'scheduled',
        joinLink,
        rescheduleCount: 0,
        createdAt: now,
        updatedAt: now,
      });

      const [existingTracking] = await tx
        .select({ id: leadTracking.id, stage: leadTracking.stage, notes: leadTracking.notes })
        .from(leadTracking)
        .where(eq(leadTracking.studentId, data.studentId))
        .limit(1);

      const nextStage: LeadStage =
        existingTracking?.stage === 'converted' ? 'converted' : 'session_scheduled';
      const combinedNotes = data.notes?.trim()
        ? [existingTracking?.notes, `[Consultant Scheduled] ${data.notes.trim()}`]
            .filter(Boolean)
            .join('\n')
        : existingTracking?.notes ?? null;

      if (existingTracking) {
        await tx
          .update(leadTracking)
          .set({
            setterId: setterUserId,
            stage: nextStage,
            lastContactedAt: now,
            notes: combinedNotes,
            updatedAt: now,
          })
          .where(eq(leadTracking.id, existingTracking.id));
      } else {
        await tx.insert(leadTracking).values({
          id: crypto.randomUUID(),
          studentId: data.studentId,
          setterId: setterUserId,
          stage: nextStage,
          lastContactedAt: now,
          notes: combinedNotes,
          createdAt: now,
          updatedAt: now,
        });
      }

      await tx.insert(auditLogs).values({
        id: crypto.randomUUID(),
        actorId: setterUserId,
        action: 'setter_assign_consultant_schedule',
        targetUserId: data.studentId,
        detailsJson: JSON.stringify({
          consultantId: consultant.id,
          consultantName: consultant.name,
          sessionId,
          scheduledAt: scheduledIso,
          durationMinutes,
        }),
        createdAt: now,
      });
    });

    const formattedIst = formatIstDateTime(scheduledIso);

    await NotificationService.send(data.studentId, {
      type: 'session_booked',
      title: 'Consultant Assigned & Session Scheduled! 🗓️',
      body: `${consultant.name || 'Your dedicated consultant'} has been assigned to you. Your 1-on-1 session is scheduled for ${formattedIst} IST.`,
      payloadJson: { sessionId, consultantId: consultant.id, scheduledAt: scheduledIso },
    });

    await NotificationService.send(consultant.userId, {
      type: 'session_booked',
      title: 'New Student Assigned & Scheduled',
      body: `${student.name || 'A student'} has been assigned and scheduled for ${formattedIst} IST.`,
      payloadJson: { sessionId, studentId: data.studentId, scheduledAt: scheduledIso },
    });

    return {
      success: true,
      studentId: data.studentId,
      consultantId: consultant.id,
      sessionId,
      scheduledAt: scheduledIso,
    };
  }

  /**
   * Schedules a student assessment with a specific date & time.
   */
  static async scheduleAssessment(
    setterUserId: string,
    data: {
      scheduleId?: string;
      studentId: string;
      scheduledAt: string;
      mode: AssessmentMode;
      meetingOrSupportLink?: string | null;
      notes?: string | null;
    }
  ) {
    const [student] = await db
      .select({ id: users.id, name: users.name, role: users.role })
      .from(users)
      .where(eq(users.id, data.studentId))
      .limit(1);

    if (!student || student.role !== 'student') {
      throw new Error('Student not found.');
    }

    const scheduledDate = new Date(data.scheduledAt);
    if (Number.isNaN(scheduledDate.getTime())) {
      throw new Error('Invalid assessment date and time.');
    }
    const scheduledIso = scheduledDate.toISOString();
    const now = new Date().toISOString();
    const scheduleId = data.scheduleId || crypto.randomUUID();
    const link = data.meetingOrSupportLink?.trim() || null;
    const notes = data.notes?.trim() || null;

    await db.transaction(async (tx) => {
      if (data.scheduleId) {
        const [existing] = await tx
          .select({ id: assessmentSchedules.id })
          .from(assessmentSchedules)
          .where(eq(assessmentSchedules.id, data.scheduleId))
          .limit(1);
        if (!existing) {
          throw new Error('Assessment schedule not found.');
        }

        await tx
          .update(assessmentSchedules)
          .set({
            setterId: setterUserId,
            scheduledAt: scheduledIso,
            mode: data.mode,
            status: 'scheduled',
            meetingOrSupportLink: link,
            notes,
            updatedAt: now,
          })
          .where(eq(assessmentSchedules.id, data.scheduleId));
      } else {
        // Supersede any open prior schedule when scheduling a fresh slot
        await tx
          .update(assessmentSchedules)
          .set({ status: 'rescheduled', updatedAt: now })
          .where(
            and(
              eq(assessmentSchedules.studentId, data.studentId),
              eq(assessmentSchedules.status, 'scheduled')
            )
          );

        await tx.insert(assessmentSchedules).values({
          id: scheduleId,
          studentId: data.studentId,
          setterId: setterUserId,
          scheduledAt: scheduledIso,
          mode: data.mode,
          status: 'scheduled',
          meetingOrSupportLink: link,
          notes,
          createdAt: now,
          updatedAt: now,
        });
      }

      const [tracking] = await tx
        .select({ id: leadTracking.id, stage: leadTracking.stage })
        .from(leadTracking)
        .where(eq(leadTracking.studentId, data.studentId))
        .limit(1);

      const earlyStages: LeadStage[] = ['new_lead', 'contacted', 'assessment_scheduled'];
      if (!tracking) {
        await tx.insert(leadTracking).values({
          id: crypto.randomUUID(),
          studentId: data.studentId,
          setterId: setterUserId,
          stage: 'assessment_scheduled',
          lastContactedAt: now,
          nextFollowUpAt: scheduledIso,
          createdAt: now,
          updatedAt: now,
        });
      } else if (earlyStages.includes(tracking.stage)) {
        await tx
          .update(leadTracking)
          .set({
            setterId: setterUserId,
            stage: 'assessment_scheduled',
            nextFollowUpAt: scheduledIso,
            updatedAt: now,
          })
          .where(eq(leadTracking.id, tracking.id));
      }

      await tx.insert(auditLogs).values({
        id: crypto.randomUUID(),
        actorId: setterUserId,
        action: 'setter_schedule_assessment',
        targetUserId: data.studentId,
        detailsJson: JSON.stringify({
          scheduleId,
          scheduledAt: scheduledIso,
          mode: data.mode,
        }),
        createdAt: now,
      });
    });

    const formattedIst = formatIstDateTime(scheduledIso);

    await NotificationService.send(data.studentId, {
      type: 'assessment_scheduled',
      title: 'Assessment Scheduled! 📝',
      body: `Your CareerChecks assessment is scheduled for ${formattedIst} IST (${data.mode === 'guided' ? 'Guided Live Session' : data.mode === 'assisted_call' ? 'Phone Assisted' : 'Self-Paced Window'}).`,
      payloadJson: {
        scheduleId,
        scheduledAt: scheduledIso,
        mode: data.mode,
        meetingOrSupportLink: link,
      },
    });

    return {
      success: true,
      scheduleId,
      studentId: data.studentId,
      scheduledAt: scheduledIso,
      mode: data.mode,
    };
  }

  /**
   * Updates the status (e.g., in_progress, completed, missed, cancelled) of an assessment schedule.
   */
  static async updateAssessmentScheduleStatus(
    setterUserId: string,
    data: {
      scheduleId: string;
      status: AssessmentScheduleStatus;
      scheduledAt?: string;
      notes?: string | null;
    }
  ) {
    const [existing] = await db
      .select()
      .from(assessmentSchedules)
      .where(eq(assessmentSchedules.id, data.scheduleId))
      .limit(1);

    if (!existing) {
      throw new Error('Assessment schedule not found.');
    }

    const now = new Date().toISOString();
    const updatedScheduledAt = data.scheduledAt
      ? new Date(data.scheduledAt).toISOString()
      : existing.scheduledAt;

    await db.transaction(async (tx) => {
      await tx
        .update(assessmentSchedules)
        .set({
          status: data.status,
          scheduledAt: updatedScheduledAt,
          notes: data.notes !== undefined ? data.notes || null : existing.notes,
          updatedAt: now,
        })
        .where(eq(assessmentSchedules.id, data.scheduleId));

      if (data.status === 'in_progress' || data.status === 'completed') {
        const targetStage: LeadStage =
          data.status === 'completed' ? 'assessment_completed' : 'assessment_in_progress';
        const [tracking] = await tx
          .select({ id: leadTracking.id, stage: leadTracking.stage })
          .from(leadTracking)
          .where(eq(leadTracking.studentId, existing.studentId))
          .limit(1);

        if (tracking) {
          if (
            ['new_lead', 'contacted', 'assessment_scheduled', 'assessment_in_progress'].includes(
              tracking.stage
            )
          ) {
            await tx
              .update(leadTracking)
              .set({ stage: targetStage, updatedAt: now })
              .where(eq(leadTracking.id, tracking.id));
          }
        } else {
          await tx.insert(leadTracking).values({
            id: crypto.randomUUID(),
            studentId: existing.studentId,
            setterId: setterUserId,
            stage: targetStage,
            createdAt: now,
            updatedAt: now,
          });
        }
      }

      await tx.insert(auditLogs).values({
        id: crypto.randomUUID(),
        actorId: setterUserId,
        action: 'setter_update_assessment_schedule',
        targetUserId: existing.studentId,
        detailsJson: JSON.stringify({
          scheduleId: data.scheduleId,
          status: data.status,
        }),
        createdAt: now,
      });
    });

    return { success: true, scheduleId: data.scheduleId, status: data.status };
  }

  /**
   * Logs assessment guidance/assistance and optionally dispatches a live guidance tip to the student.
   */
  static async createSupportLog(
    setterUserId: string,
    data: {
      studentId: string;
      sessionId?: string | null;
      category: SupportCategory;
      status: SupportLogStatus;
      summary: string;
      actionTaken?: string | null;
      sendGuidanceNotification?: boolean;
      guidanceMessageToStudent?: string | null;
    }
  ) {
    const [student] = await db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.id, data.studentId))
      .limit(1);

    if (!student || student.role !== 'student') {
      throw new Error('Student not found.');
    }

    const now = new Date().toISOString();
    const logId = crypto.randomUUID();

    await db.transaction(async (tx) => {
      await tx.insert(assessmentSupportLogs).values({
        id: logId,
        studentId: data.studentId,
        setterId: setterUserId,
        sessionId: data.sessionId || null,
        category: data.category,
        status: data.status,
        summary: data.summary.trim(),
        actionTaken: data.actionTaken?.trim() || null,
        createdAt: now,
        updatedAt: now,
      });

      const [tracking] = await tx
        .select({ id: leadTracking.id })
        .from(leadTracking)
        .where(eq(leadTracking.studentId, data.studentId))
        .limit(1);

      if (tracking) {
        await tx
          .update(leadTracking)
          .set({ lastContactedAt: now, setterId: setterUserId, updatedAt: now })
          .where(eq(leadTracking.id, tracking.id));
      } else {
        await tx.insert(leadTracking).values({
          id: crypto.randomUUID(),
          studentId: data.studentId,
          setterId: setterUserId,
          stage: 'contacted',
          lastContactedAt: now,
          createdAt: now,
          updatedAt: now,
        });
      }

      await tx.insert(auditLogs).values({
        id: crypto.randomUUID(),
        actorId: setterUserId,
        action: 'setter_log_assessment_support',
        targetUserId: data.studentId,
        detailsJson: JSON.stringify({
          supportLogId: logId,
          category: data.category,
          status: data.status,
          notifiedStudent: Boolean(data.sendGuidanceNotification),
        }),
        createdAt: now,
      });
    });

    if (data.sendGuidanceNotification) {
      const message =
        data.guidanceMessageToStudent?.trim() ||
        data.actionTaken?.trim() ||
        data.summary.trim();

      await NotificationService.send(data.studentId, {
        type: 'assessment_support_guidance',
        title: 'Assessment Support Tip 💡',
        body: message,
        payloadJson: { supportLogId: logId, category: data.category },
      });
    }

    return { success: true, id: logId };
  }

  /**
   * Updates status/resolution on an existing assessment support log.
   */
  static async updateSupportLogStatus(
    setterUserId: string,
    data: {
      supportLogId: string;
      status: SupportLogStatus;
      actionTaken?: string | null;
    }
  ) {
    const [existing] = await db
      .select()
      .from(assessmentSupportLogs)
      .where(eq(assessmentSupportLogs.id, data.supportLogId))
      .limit(1);

    if (!existing) {
      throw new Error('Support log not found.');
    }

    const now = new Date().toISOString();
    await db
      .update(assessmentSupportLogs)
      .set({
        status: data.status,
        actionTaken:
          data.actionTaken !== undefined ? data.actionTaken?.trim() || null : existing.actionTaken,
        updatedAt: now,
      })
      .where(eq(assessmentSupportLogs.id, data.supportLogId));

    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      actorId: setterUserId,
      action: 'setter_update_support_status',
      targetUserId: existing.studentId,
      detailsJson: JSON.stringify({
        supportLogId: data.supportLogId,
        status: data.status,
      }),
      createdAt: now,
    });

    return { success: true, id: data.supportLogId, status: data.status };
  }
}
