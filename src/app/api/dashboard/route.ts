import { NextResponse } from 'next/server';
import { eq, and, desc, asc, inArray } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { getCurrentUser } from '@/server/auth/session';
import { users, studentProfiles } from '@/server/db/schema/users';
import { roadmaps, roadmapMilestones, consultantPlanInputs } from '@/server/db/schema/roadmaps';
import { sessions, consultants } from '@/server/db/schema/consultants';
import { assessmentSchedules } from '@/server/db/schema/setters';
import { messages } from '@/server/db/schema/messages';
import { savedColleges, colleges } from '@/server/db/schema/colleges';
import { results, testSessions } from '@/server/db/schema/tests';
import { payments } from '@/server/db/schema/payments';
import { hasCompletedAllTestStages } from '@/server/scoring/service';
import { parseJsonStringList } from '@/lib/roadmaps/careerPlanSchema';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Role-based redirect: Never return student dashboard payload to admin, consultant, or setter
    if (user.role === 'admin') {
      return NextResponse.json({ success: true, redirect: '/admin' });
    }
    if (user.role === 'consultant') {
      return NextResponse.json({ success: true, redirect: '/consultant' });
    }
    if (user.role === 'setter') {
      return NextResponse.json({ success: true, redirect: '/setter' });
    }

    const now = new Date();

    // 1. Fetch user's completed full-test result existence
    const [userResult] = await db
      .select({
        id: results.id,
        sessionId: results.sessionId,
        riasecCode: results.riasecCode,
        createdAt: results.createdAt,
      })
      .from(results)
      .innerJoin(testSessions, eq(results.sessionId, testSessions.id))
      .where(and(eq(results.userId, user.id), eq(testSessions.status, 'completed')))
      .orderBy(desc(results.createdAt))
      .limit(1);

    const hasCompletedTest = userResult
      ? await hasCompletedAllTestStages(userResult.sessionId)
      : false;

    // 2. Fetch upcoming session
    const [upcomingSession] = await db
      .select({
        sessionId: sessions.id,
        scheduledAt: sessions.scheduledAt,
        durationMinutes: sessions.durationMinutes,
        status: sessions.status,
        joinLink: sessions.joinLink,
        consultantName: users.name,
        consultantTitle: consultants.title,
        consultantRating: consultants.rating,
      })
      .from(sessions)
      .innerJoin(consultants, eq(sessions.consultantId, consultants.id))
      .innerJoin(users, eq(consultants.userId, users.id))
      .where(and(eq(sessions.studentId, user.id), eq(sessions.status, 'scheduled')))
      .orderBy(asc(sessions.scheduledAt))
      .limit(1);

    let sessionState = null;
    if (upcomingSession) {
      const scheduledTime = new Date(upcomingSession.scheduledAt).getTime();
      const diffMinutes = Math.floor((scheduledTime - now.getTime()) / (1000 * 60));
      // Join active from 10 minutes before start until end of session
      const canJoin = diffMinutes <= 10 && diffMinutes >= -upcomingSession.durationMinutes;

      sessionState = {
        ...upcomingSession,
        diffMinutes,
        canJoin,
      };
    }

    // 3. Fetch published 10-year career plan roadmaps (strictly server-gated to paid users)
    const isPaidUser = user.plan === 'paid';
    const publishedRoadmaps = isPaidUser
      ? await db
          .select()
          .from(roadmaps)
          .where(and(eq(roadmaps.studentId, user.id), eq(roadmaps.isPublished, 1)))
      : [];

    const primaryRoadmapRecord = publishedRoadmaps.find((r) => r.planType === 'primary');
    const backupRoadmapRecord = publishedRoadmaps.find((r) => r.planType === 'backup');

    let primaryMilestones: (typeof roadmapMilestones.$inferSelect)[] = [];
    let backupMilestones: (typeof roadmapMilestones.$inferSelect)[] = [];

    if (primaryRoadmapRecord) {
      primaryMilestones = await db
        .select()
        .from(roadmapMilestones)
        .where(eq(roadmapMilestones.roadmapId, primaryRoadmapRecord.id))
        .orderBy(asc(roadmapMilestones.yearNumber), asc(roadmapMilestones.orderIndex));
    }

    if (backupRoadmapRecord) {
      backupMilestones = await db
        .select()
        .from(roadmapMilestones)
        .where(eq(roadmapMilestones.roadmapId, backupRoadmapRecord.id))
        .orderBy(asc(roadmapMilestones.yearNumber), asc(roadmapMilestones.orderIndex));
    }

    const [consultantInputRecord] = isPaidUser && publishedRoadmaps.length > 0
      ? await db
          .select()
          .from(consultantPlanInputs)
          .where(eq(consultantPlanInputs.studentId, user.id))
          .orderBy(desc(consultantPlanInputs.updatedAt))
          .limit(1)
      : [];

    // Determine Next Step Hero
    let nextStepHero = null;
    if (primaryMilestones.length > 0) {
      const pendingMilestone = primaryMilestones.find((m) => m.status !== 'completed');
      if (pendingMilestone) {
        const deadlineDate = new Date(pendingMilestone.deadline);
        const daysLeft = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        nextStepHero = {
          title: pendingMilestone.title,
          description: pendingMilestone.description,
          type: pendingMilestone.type,
          deadline: pendingMilestone.deadline,
          yearNumber: pendingMilestone.yearNumber,
          stageLabel: pendingMilestone.stageLabel,
          expectedOutcome: pendingMilestone.expectedOutcome,
          daysLeft: Math.max(0, daysLeft),
          status: pendingMilestone.status,
        };
      }
    }

    // 4. Fetch recent chat message with consultant
    const [latestMessage] = await db
      .select({
        id: messages.id,
        body: messages.body,
        createdAt: messages.createdAt,
        senderId: messages.senderId,
      })
      .from(messages)
      .where(eq(messages.studentId, user.id))
      .orderBy(desc(messages.createdAt))
      .limit(1);

    // 5. Fetch saved colleges count and preview
    const saved = await db
      .select({
        savedId: savedColleges.id,
        collegeId: colleges.id,
        name: colleges.name,
        city: colleges.city,
        type: colleges.type,
        cutoffPercent: colleges.cutoffPercent,
      })
      .from(savedColleges)
      .innerJoin(colleges, eq(savedColleges.collegeId, colleges.id))
      .where(eq(savedColleges.studentId, user.id));

    // 6. Fetch assigned consultant & UG course if any
    const [profile] = await db
      .select({
        assignedConsultantId: studentProfiles.assignedConsultantId,
        pgDegree: studentProfiles.pgDegree,
      })
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, user.id))
      .limit(1);

    let assignedConsultant = null;
    if (profile?.assignedConsultantId) {
      const [cons] = await db
        .select({
          id: consultants.id,
          title: consultants.title,
          rating: consultants.rating,
          name: users.name,
        })
        .from(consultants)
        .innerJoin(users, eq(consultants.userId, users.id))
        .where(eq(consultants.id, profile.assignedConsultantId))
        .limit(1);

      if (cons) {
        assignedConsultant = {
          id: cons.id,
          title: cons.title,
          rating: cons.rating,
          name: cons.name || 'Mentor',
        };
      }
    }

    // 7. Fetch active plan details if user is on paid plan
    let planDetails = null;
    if (user.plan === 'paid') {
      const [capturedPayment] = await db
        .select({
          id: payments.id,
          amount: payments.amount,
          currency: payments.currency,
          status: payments.status,
          planUnlocked: payments.planUnlocked,
          razorpayOrderId: payments.razorpayOrderId,
          razorpayPaymentId: payments.razorpayPaymentId,
          createdAt: payments.createdAt,
        })
        .from(payments)
        .where(and(eq(payments.userId, user.id), eq(payments.status, 'captured')))
        .orderBy(desc(payments.createdAt))
        .limit(1);

      planDetails = {
        name: 'Career Plan',
        planType: capturedPayment?.planUnlocked || 'career_plan',
        status: 'Active',
        amount: capturedPayment?.amount ?? 149900,
        currency: capturedPayment?.currency ?? 'INR',
        priceFormatted: '₹1,499',
        billingType: 'One-time investment · Lifetime Access',
        purchasedAt: capturedPayment?.createdAt || null,
        orderId: capturedPayment?.razorpayOrderId || null,
        paymentId: capturedPayment?.razorpayPaymentId || null,
        features: [
          'Full 15-Page Psychometric Assessment Analysis',
          'Curated Safe, Target & Reach College Recommendations',
          '45-minute 1-on-1 Video Session with Certified Counselor',
          'Personalized Milestone Action Roadmap',
          '30-Day Direct Mentor Messaging Support',
        ],
      };
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name || 'Student',
        phone: user.phone,
        plan: user.plan,
        level: user.level,
        dob: user.dob,
        place: user.place ?? null,
        registeringAs: user.registeringAs ?? null,
        educationLevel: user.educationLevel ?? null,
        currentClass: user.currentClass ?? null,
        course: profile?.pgDegree ?? null,
      },
      planDetails,
      hasCompletedTest,
      testResultSummary: hasCompletedTest && userResult
        ? { id: userResult.id, riasecCode: userResult.riasecCode, completedAt: userResult.createdAt }
        : null,
      nextStepHero,
      upcomingAssessment:
        (
          await db
            .select({
              id: assessmentSchedules.id,
              scheduledAt: assessmentSchedules.scheduledAt,
              mode: assessmentSchedules.mode,
              status: assessmentSchedules.status,
              meetingOrSupportLink: assessmentSchedules.meetingOrSupportLink,
              notes: assessmentSchedules.notes,
            })
            .from(assessmentSchedules)
            .where(
              and(
                eq(assessmentSchedules.studentId, user.id),
                inArray(assessmentSchedules.status, ['scheduled', 'in_progress'])
              )
            )
            .orderBy(asc(assessmentSchedules.scheduledAt))
            .limit(1)
        )[0] ?? null,
      session: sessionState,
      assignedConsultant,
      roadmap: {
        hasRoadmap: publishedRoadmaps.length > 0,
        primaryMeta: primaryRoadmapRecord
          ? {
              id: primaryRoadmapRecord.id,
              title: primaryRoadmapRecord.title,
              visionSummary: primaryRoadmapRecord.visionSummary,
              horizonYears: primaryRoadmapRecord.horizonYears,
              publishedAt: primaryRoadmapRecord.publishedAt,
            }
          : null,
        backupMeta: backupRoadmapRecord
          ? {
              id: backupRoadmapRecord.id,
              title: backupRoadmapRecord.title,
              visionSummary: backupRoadmapRecord.visionSummary,
              horizonYears: backupRoadmapRecord.horizonYears,
              publishedAt: backupRoadmapRecord.publishedAt,
            }
          : null,
        consultantPlanSummary: consultantInputRecord
          ? {
              targetCareer: consultantInputRecord.targetCareer,
              backupCareer: consultantInputRecord.backupCareer,
              studyGeography: consultantInputRecord.studyGeography,
              postDegreeTrack: consultantInputRecord.postDegreeTrack,
              targetExams: parseJsonStringList(consultantInputRecord.targetExamsJson),
              skillGaps: parseJsonStringList(consultantInputRecord.skillGapsJson),
              consultantSummary: consultantInputRecord.consultantSummary,
            }
          : null,
        primary: primaryMilestones,
        backup: backupMilestones,
      },
      latestMessage: latestMessage || null,
      savedColleges: {
        count: saved.length,
        items: saved.slice(0, 3),
      },
    });
  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    return NextResponse.json({ error: 'Failed to retrieve dashboard data' }, { status: 500 });
  }
}
