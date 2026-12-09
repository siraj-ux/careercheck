'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Calendar,
  Clock,
  Video,
  MessageSquare,
  CheckCircle2,
  Circle,
  ArrowRight,
  Sparkles,
  AlertCircle,
  FileText,
  Download,
  ShieldCheck,
  Trash2,
  User,
  Edit3,
  MapPin,
  GraduationCap,
} from 'lucide-react';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { BookingModal } from '@/components/booking/BookingModal';
import { ChatDrawer } from '@/components/chat/ChatDrawer';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { BrandLogo } from '@/components/common/BrandLogo';
import { formatEducationSummary } from '@/lib/auth/signupSchema';

interface Milestone {
  id: string;
  orderIndex: number;
  type: string;
  title: string;
  description?: string;
  deadline: string;
  status: 'pending' | 'in_progress' | 'completed';
}

interface DashboardState {
  user: {
    id: string;
    name: string;
    phone?: string;
    plan: 'free' | 'paid';
    level: string | null;
    dob?: string | null;
    place?: string | null;
    registeringAs?: 'student' | 'parent' | null;
    educationLevel?: 'School' | 'UG' | null;
    currentClass?: number | null;
    course?: string | null;
  };
  planDetails?: {
    name: string;
    planType: string;
    status: string;
    amount: number;
    currency: string;
    priceFormatted: string;
    billingType: string;
    purchasedAt: string | null;
    orderId: string | null;
    paymentId: string | null;
    features: string[];
  } | null;
  hasCompletedTest: boolean;
  testResultSummary: {
    id: string;
    riasecCode: string;
    completedAt: string;
  } | null;
  nextStepHero: {
    title: string;
    description?: string;
    type: string;
    deadline: string;
    daysLeft: number;
    status: string;
  } | null;
  session: {
    sessionId: string;
    scheduledAt: string;
    durationMinutes: number;
    status: string;
    joinLink?: string;
    consultantName: string;
    consultantTitle: string;
    consultantRating: number;
    diffMinutes: number;
    canJoin: boolean;
  } | null;
  assignedConsultant: {
    id: string;
    name: string;
    title: string;
    rating: number;
  } | null;
  roadmap: {
    hasRoadmap: boolean;
    primary: Milestone[];
    backup: Milestone[];
  };
  latestMessage: {
    id: string;
    body: string;
    createdAt: string;
  } | null;
  savedColleges: {
    count: number;
    items: {
      savedId: string;
      collegeId: string;
      name: string;
      city: string;
      type: string;
      cutoffPercent: number;
    }[];
  };
}

export default function StudentDashboardPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardState | null>(null);
  const [roadmapTab, setRoadmapTab] = useState<'primary' | 'backup'>('primary');
  const [bookingOpen, setBookingOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const fetchDashboard = useCallback(() => {
    fetch('/api/dashboard')
      .then((res) => {
        if (res.status === 401) {
          router.replace('/auth?redirect=/dashboard');
          return null;
        }
        return res.json();
      })
      .then((resData) => {
        if (!resData) return;
        if (resData.redirect) {
          router.replace(resData.redirect);
          return;
        }
        if (resData.success) {
          setData(resData);
          setLoading(false);
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, [router]);

  useEffect(() => {
    // Quick session role check to preempt student dashboard render for admins/consultants
    fetch('/api/auth/session')
      .then((res) => res.json())
      .then((sData) => {
        if (sData?.success && sData.user) {
          if (sData.user.role === 'admin') {
            router.replace('/admin');
            return;
          }
          if (sData.user.role === 'consultant') {
            router.replace('/consultant');
            return;
          }
        }
        fetchDashboard();
      })
      .catch(() => fetchDashboard());
  }, [fetchDashboard, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
        <div className="text-center space-y-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent mx-auto" />
          <p className="text-xs font-semibold text-zinc-600">Loading student dashboard...</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
        <div className="w-full max-w-sm rounded-3xl border border-zinc-200 bg-white p-6 text-center space-y-3">
          <AlertCircle className="h-6 w-6 text-amber-600 mx-auto" />
          <h2 className="text-sm font-bold text-zinc-950">Unable to load dashboard</h2>
          <p className="text-xs text-zinc-600">Please sign in again to access your dashboard.</p>
          <Link
            href="/auth"
            className="inline-block rounded-full bg-indigo-600 px-5 py-2 text-xs font-semibold text-white"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const user = data.user;
  const isPaid = user.plan === 'paid';
  const milestones = roadmapTab === 'primary' ? data.roadmap.primary : data.roadmap.backup;

  const formatISTDate = (isoString: string) => {
    return new Date(isoString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    });
  };

  const formatISTTime = (isoString: string) => {
    return new Date(isoString).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    });
  };

  return (
    <div className="min-h-screen bg-zinc-50/70 pb-24 md:pb-16">
      <OfflineBanner />

      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 h-16">
          <div className="flex items-center gap-3">
            <BrandLogo href="/" size="sm" />
            <span className="text-zinc-300">/</span>
            <span className="text-xs font-semibold text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded-full">
              Student Portal
            </span>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell />

            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-3.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 transition-all"
            >
              <User className="h-3.5 w-3.5 text-indigo-600" />
              <span>My Profile</span>
            </Link>

            <Link
              href="/report"
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-3.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 transition-all"
            >
              <FileText className="h-3.5 w-3.5 text-indigo-600" />
              <span>My Report</span>
            </Link>

            <Link
              href="/profile"
              title="View & Edit Profile"
              className="flex items-center gap-2 pl-2 border-l border-zinc-200"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs hover:bg-indigo-200 transition-colors">
                {user.name ? user.name[0].toUpperCase() : 'S'}
              </div>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container: Desktop Variant 2f (Main Roadmap, Side Rail) */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8">
        {/* Greeting Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-950">
                Hi, {user.name || 'there'} 👋
              </h1>
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                isPaid ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-zinc-100 text-zinc-700'
              }`}>
                {isPaid ? 'Career Plan' : 'Free Discovery'}
              </span>
            </div>
            <p className="text-xs text-zinc-600 mt-1">
              Welcome to your personal career guidance workspace.
            </p>
          </div>

          {!isPaid ? (
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 rounded-full bg-amber-500 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-amber-600 active:scale-95 transition-all self-start sm:self-auto"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Unlock 1-on-1 Mentor & Roadmap (₹1,499)</span>
            </Link>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200/80 px-4 py-2 text-xs font-bold text-emerald-800 self-start sm:self-auto">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>Career Plan · Active</span>
            </div>
          )}
        </div>

        {/* Next Step Hero */}
        {data.nextStepHero ? (
          <div className="rounded-3xl border border-indigo-200/90 bg-gradient-to-r from-indigo-50/70 via-white to-indigo-50/40 p-6 sm:p-7 shadow-xs mb-8 space-y-4">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-1 text-[11px] font-bold text-white">
                <span>Immediate Priority</span>
              </div>
              <div className="text-xs font-mono font-bold text-indigo-700">
                {data.nextStepHero.daysLeft} days remaining
              </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-zinc-950">
                  {data.nextStepHero.title}
                </h2>
                {data.nextStepHero.description && (
                  <p className="text-xs text-zinc-600 mt-1 max-w-xl">
                    {data.nextStepHero.description}
                  </p>
                )}
                <div className="flex items-center gap-2 text-xs text-zinc-600 mt-2 font-medium">
                  <Clock className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Target Date: {formatISTDate(data.nextStepHero.deadline)}</span>
                </div>
              </div>

              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-full bg-indigo-600 px-6 py-3 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 active:scale-95 transition-all shrink-0 self-start md:self-auto"
              >
                <span>Take Action</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          /* Empty / Default Hero when roadmap not yet ready */
          <div className="rounded-3xl border border-zinc-200/90 bg-white p-6 sm:p-7 shadow-xs mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Next Milestone
              </div>
              <h2 className="text-lg font-bold text-zinc-950 mt-1">
                {data.hasCompletedTest
                  ? isPaid
                    ? 'Mentor review in progress: your roadmap is being drafted.'
                    : 'Unlock Career Plan to receive a customized action roadmap.'
                  : 'Start your test to unlock your customized roadmap.'}
              </h2>
              <p className="text-xs text-zinc-600 mt-1">
                {data.hasCompletedTest
                  ? 'Your assessment results have been recorded successfully.'
                  : '35 minutes · untimed sections pause anytime.'}
              </p>
            </div>

            <Link
              href={data.hasCompletedTest ? (isPaid ? '/report' : '/pricing') : '/test/intro'}
              className="inline-flex items-center gap-2 rounded-full bg-indigo-600 px-6 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 shrink-0 self-start md:self-auto"
            >
              <span>{data.hasCompletedTest ? (isPaid ? 'View Report' : 'Unlock Now') : 'Begin Test'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {/* 2-Column Desktop Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Column: Published Roadmap */}
          <div className="lg:col-span-8 space-y-6">
            <div className="rounded-3xl border border-zinc-200/90 bg-white p-6 sm:p-7 shadow-xs space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                    Strategy Execution
                  </div>
                  <h3 className="text-lg font-bold text-zinc-950">Action Roadmap</h3>
                </div>

                {/* Primary / Backup Toggle */}
                <div className="flex items-center rounded-full bg-zinc-100 p-1 border border-zinc-200/60 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setRoadmapTab('primary')}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                      roadmapTab === 'primary'
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    Primary Plan
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoadmapTab('backup')}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                      roadmapTab === 'backup'
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    Backup Plan
                  </button>
                </div>
              </div>

              {milestones.length === 0 ? (
                /* Empty State for Roadmap */
                <div className="rounded-2xl border border-dashed border-zinc-200 p-8 text-center space-y-2">
                  <div className="text-xs font-bold text-zinc-800">
                    No published {roadmapTab} roadmap milestones yet.
                  </div>
                  <p className="text-xs text-zinc-600 max-w-sm mx-auto">
                    {isPaid
                      ? 'Your mentor will review your assessment results and publish your tailored plan during your 1-on-1 strategy call.'
                      : 'Milestone tracking is unlocked with Career Plan.'}
                  </p>
                  {!isPaid && (
                    <Link
                      href="/pricing"
                      className="inline-block rounded-full bg-indigo-600 px-5 py-2 text-xs font-semibold text-white mt-2"
                    >
                      Unlock Career Plan
                    </Link>
                  )}
                </div>
              ) : (
                /* Milestone Timeline */
                <div className="space-y-4 relative before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-zinc-200">
                  {milestones.map((m) => {
                    const isDone = m.status === 'completed';
                    const isInProgress = m.status === 'in_progress';

                    return (
                      <div key={m.id} className="relative flex items-start gap-4 pl-1">
                        {/* Status Icon Marker */}
                        <div className={`flex h-7 w-7 items-center justify-center rounded-full border-2 bg-white shrink-0 z-10 ${
                          isDone
                            ? 'border-emerald-600 text-emerald-600'
                            : isInProgress
                            ? 'border-indigo-600 text-indigo-600 ring-4 ring-indigo-50'
                            : 'border-zinc-300 text-zinc-400'
                        }`}>
                          {isDone ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            <Circle className="h-3 w-3 fill-current" />
                          )}
                        </div>

                        {/* Milestone Card */}
                        <div className="w-full rounded-2xl border border-zinc-100 bg-zinc-50/50 p-4 space-y-1.5 hover:bg-white hover:border-zinc-200 transition-all">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[10px] uppercase tracking-wider text-indigo-600">
                              {m.type}
                            </span>
                            <span className="font-mono text-zinc-600 text-[11px]">
                              {formatISTDate(m.deadline)}
                            </span>
                          </div>

                          <h4 className="text-sm font-bold text-zinc-950">{m.title}</h4>
                          {m.description && (
                            <p className="text-xs text-zinc-600 leading-relaxed">
                              {m.description}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Side Rail (Desktop): Student Details, Active Plan, Session, Chat, Saved Colleges */}
          <aside className="lg:col-span-4 space-y-6">
            {/* Student Details Card (from Signup) */}
            <div className="rounded-3xl border border-zinc-200/90 bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  Student Details
                </div>
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </Link>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 py-1 border-b border-zinc-100">
                  <span className="text-zinc-500">Name</span>
                  <span className="font-semibold text-zinc-900 text-right">{user.name || 'Student'}</span>
                </div>
                {user.phone && (
                  <div className="flex items-center justify-between gap-2 py-1 border-b border-zinc-100">
                    <span className="text-zinc-500">Phone</span>
                    <span className="font-mono font-semibold text-zinc-900 text-right">{user.phone}</span>
                  </div>
                )}
                {user.registeringAs && (
                  <div className="flex items-center justify-between gap-2 py-1 border-b border-zinc-100">
                    <span className="text-zinc-500">Registered As</span>
                    <span className="font-semibold text-zinc-900 capitalize">{user.registeringAs}</span>
                  </div>
                )}
                {(user.educationLevel || user.level) && (
                  <div className="flex items-center justify-between gap-2 py-1 border-b border-zinc-100">
                    <span className="text-zinc-500 flex items-center gap-1">
                      <GraduationCap className="h-3.5 w-3.5 text-zinc-400" />
                      <span>Education</span>
                    </span>
                    <span className="font-semibold text-zinc-900 text-right">
                      {formatEducationSummary({
                        educationLevel: user.educationLevel,
                        currentClass: user.currentClass,
                        course: user.course,
                      }) || user.level}
                    </span>
                  </div>
                )}
                {user.place && (
                  <div className="flex items-center justify-between gap-2 py-1 border-b border-zinc-100">
                    <span className="text-zinc-500 flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                      <span>Place</span>
                    </span>
                    <span className="font-semibold text-zinc-900 text-right">{user.place}</span>
                  </div>
                )}
                {user.dob && (
                  <div className="flex items-center justify-between gap-2 py-1">
                    <span className="text-zinc-500">Date of Birth</span>
                    <span className="font-semibold text-zinc-900 font-mono text-right">{user.dob}</span>
                  </div>
                )}
              </div>

              <Link
                href="/profile"
                className="flex w-full items-center justify-center gap-1.5 rounded-full border border-zinc-200 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 transition-all"
              >
                <span>View & Edit Profile</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* 0. Active Plan Details Card (Shown for Paid Students) */}
            {isPaid && (
              <div className="rounded-3xl border-2 border-indigo-600/30 bg-gradient-to-br from-indigo-50/70 via-white to-white p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                    Enrolled Plan
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                    <span>Active</span>
                  </span>
                </div>

                <div>
                  <h4 className="text-base font-extrabold text-zinc-950">
                    {data.planDetails?.name || 'Career Plan'}
                  </h4>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    {data.planDetails?.priceFormatted || '₹1,499'} · {data.planDetails?.billingType || 'One-time · Lifetime Access'}
                  </p>
                </div>

                {/* Plan Highlights / Inclusions */}
                <div className="rounded-2xl bg-white/90 border border-indigo-100/80 p-3.5 space-y-2 text-xs text-zinc-700">
                  <div className="text-[11px] font-bold text-indigo-900 uppercase tracking-wider">
                    Plan Benefits Unlocked
                  </div>
                  <ul className="space-y-1.5 text-[11px]">
                    <li className="flex items-start gap-1.5 text-zinc-700">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Full 15-page psychometric report & career fit</span>
                    </li>
                    <li className="flex items-start gap-1.5 text-zinc-700">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>45-min 1-on-1 strategy call with verified counselor</span>
                    </li>
                    <li className="flex items-start gap-1.5 text-zinc-700">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Safe, Target & Reach college shortlists</span>
                    </li>
                    <li className="flex items-start gap-1.5 text-zinc-700">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Personalized milestone action roadmap</span>
                    </li>
                    <li className="flex items-start gap-1.5 text-zinc-700">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>30-day direct mentor chat guidance</span>
                    </li>
                  </ul>
                </div>

                {/* Receipt reference if available */}
                {(data.planDetails?.paymentId || data.planDetails?.purchasedAt) && (
                  <div className="text-[11px] text-zinc-500 space-y-0.5 border-t border-indigo-100/60 pt-2.5">
                    {data.planDetails.purchasedAt && (
                      <div>
                        Purchased on:{' '}
                        <span className="font-medium text-zinc-700">
                          {formatISTDate(data.planDetails.purchasedAt)}
                        </span>
                      </div>
                    )}
                    {data.planDetails.paymentId && (
                      <div className="truncate font-mono text-[10px]">
                        Payment ID: {data.planDetails.paymentId}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <Link
                    href="/report"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-indigo-600 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition-all text-center"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>View Full Report</span>
                  </Link>
                </div>
              </div>
            )}
            {/* 1. Upcoming Session Card */}
            <div className="rounded-3xl border border-zinc-200/90 bg-white p-6 shadow-xs space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                1-on-1 Consultation
              </div>

              {data.session ? (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-sm font-bold text-zinc-950">
                      {data.session.consultantName}
                    </h4>
                    <p className="text-xs text-zinc-600">{data.session.consultantTitle}</p>
                  </div>

                  <div className="rounded-2xl bg-zinc-50 border border-zinc-100 p-3 space-y-1.5 text-xs text-zinc-700">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-indigo-600" />
                      <span>{formatISTDate(data.session.scheduledAt)}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-indigo-600" />
                      <span>{formatISTTime(data.session.scheduledAt)} IST (45 min)</span>
                    </div>
                  </div>

                  {data.session.canJoin && data.session.joinLink ? (
                    <a
                      href={data.session.joinLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
                    >
                      <Video className="h-4 w-4" />
                      <span>Join Call Now</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-zinc-100 py-2.5 text-xs font-semibold text-zinc-600 cursor-not-allowed"
                    >
                      <Video className="h-4 w-4" />
                      <span>Join call active 10m before</span>
                    </button>
                  )}
                </div>
              ) : (
                /* Empty state for sessions */
                <div className="rounded-2xl border border-dashed border-zinc-200 p-4 text-center space-y-2.5">
                  {data.assignedConsultant ? (
                    <>
                      <div>
                        <div className="text-xs font-bold text-zinc-900">{data.assignedConsultant.name}</div>
                        <div className="text-[11px] text-zinc-500">{data.assignedConsultant.title}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBookingOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700"
                      >
                        <Calendar className="h-3.5 w-3.5" />
                        <span>Book 45-Min Session</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="text-xs text-zinc-600">
                        {isPaid
                          ? 'Admissions team is pairing your profile with a certified counselor.'
                          : 'Unlock Career Plan to book a 1-on-1 strategy consultation.'}
                      </p>
                      <Link
                        href={isPaid ? '/report' : '/pricing'}
                        className="inline-block rounded-full bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white"
                      >
                        {isPaid ? 'Review Assessment' : 'Find a consultant'}
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* 2. Direct Chat Preview */}
            <div className="rounded-3xl border border-zinc-200/90 bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  Mentor Chat
                </div>
                <span className="text-[11px] text-zinc-600">30-day access</span>
              </div>

              {data.latestMessage ? (
                <div className="rounded-2xl bg-zinc-50 p-3.5 space-y-1">
                  <div className="text-xs text-zinc-800 line-clamp-2">
                    &ldquo;{data.latestMessage.body}&rdquo;
                  </div>
                  <div className="text-[10px] text-zinc-600 font-mono">
                    {formatISTTime(data.latestMessage.createdAt)}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-zinc-600">
                  No active messages yet. Chat opens once your consultant is assigned.
                </p>
              )}

              <button
                type="button"
                onClick={() => setChatOpen(true)}
                disabled={!data.assignedConsultant && !data.session}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-zinc-200 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <MessageSquare className="h-3.5 w-3.5 text-indigo-600" />
                <span>Open Chat Thread</span>
              </button>
            </div>

            {/* 3. Saved Colleges */}
            <div className="rounded-3xl border border-zinc-200/90 bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  Shortlist ({data.savedColleges.count})
                </div>
                <Link href="/report#colleges" className="text-xs font-semibold text-indigo-600 hover:underline">
                  All →
                </Link>
              </div>

              {data.savedColleges.count === 0 ? (
                <p className="text-xs text-zinc-600">
                  No colleges bookmarked yet. Bookmark colleges from your assessment report.
                </p>
              ) : (
                <div className="space-y-2">
                  {data.savedColleges.items.map((col) => (
                    <div
                      key={col.savedId}
                      className="rounded-xl border border-zinc-100 bg-zinc-50 p-2.5 text-xs space-y-0.5"
                    >
                      <div className="font-bold text-zinc-900 truncate">{col.name}</div>
                      <div className="text-[11px] text-zinc-600">{col.city}{col.cutoffPercent != null ? ` · Cutoff ${col.cutoffPercent}%` : ''}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>

        {/* Section 9.7 Compliance & Data Rights Footer Strip */}
        <div className="mt-12 pt-8 border-t border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>We never sell your data. Autosaved and confidential.</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/api/profile/export"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1.5 font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Download className="h-3 w-3 text-indigo-600" />
              <span>Export My Data (JSON)</span>
            </a>

            <button
              type="button"
              disabled={deletingAccount}
              onClick={async () => {
                if (window.confirm('Are you sure you want to delete your account? This action is permanent and purges your personal profile.')) {
                  setDeletingAccount(true);
                  await fetch('/api/profile/delete', { method: 'DELETE' });
                  router.replace('/');
                }
              }}
              className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50/60 px-3 py-1.5 font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              <Trash2 className="h-3 w-3 text-red-600" />
              <span>{deletingAccount ? 'Deleting...' : 'Delete Account'}</span>
            </button>

            <Link href="/privacy" className="hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:underline">
              Terms
            </Link>
          </div>
        </div>
      </div>

      {/* Booking Modal */}
      {data.assignedConsultant && (
        <BookingModal
          consultantId={data.assignedConsultant.id}
          consultantName={data.assignedConsultant.name}
          isOpen={bookingOpen}
          onClose={() => setBookingOpen(false)}
          onSuccess={() => fetchDashboard()}
        />
      )}

      {/* Direct Mentor Chat Drawer */}
      {(data.assignedConsultant || data.session) && (
        <ChatDrawer
          currentUserId={user.id}
          studentId={user.id}
          consultantId={data.assignedConsultant?.id || ''}
          recipientName={data.assignedConsultant?.name || data.session?.consultantName || 'Mentor'}
          isOpen={chatOpen}
          onClose={() => setChatOpen(false)}
        />
      )}
    </div>
  );
}
