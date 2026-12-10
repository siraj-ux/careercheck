'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  AlertCircle,
  CheckCircle2,
  Clock,
  PauseCircle,
  UserCheck,
  CreditCard,
  GraduationCap,
  FileText,
  Sparkles,
  Calendar,
  RefreshCw,
} from 'lucide-react';
import { RiasecRadarChart } from '@/components/report/RiasecRadarChart';
import { AptitudeBars } from '@/components/report/AptitudeBars';
import { PersonalitySpectrums } from '@/components/report/PersonalitySpectrums';
import { CourseCards } from '@/components/report/CourseCards';
import { CollegeCards } from '@/components/report/CollegeCards';
import { AcademicTermMarksSection } from '@/components/profile/UploadedMarklistsSection';
import { formatEducationSummary, MarklistMeta } from '@/lib/auth/signupSchema';
import { ReportPayload } from '@/server/scoring/service';
import { RiasecLetter, SpectrumKey } from '@/config/scoring';

interface StudentDetailResponse {
  success: boolean;
  student: {
    id: string;
    name: string;
    phone: string;
    dob: string | null;
    level: 'UG' | 'PG' | null;
    educationLevel?: string | null;
    currentClass?: number | null;
    plan: 'free' | 'paid';
    createdAt: string;
    updatedAt: string;
  };
  profile: {
    id: string;
    board: string | null;
    stream: string | null;
    marksPercent: number | null;
    academicCompleted?: boolean | null;
    termMarksType?: 'class' | 'semester' | 'year' | null;
    termMarks?: { label: string; percent: number }[];
    marklists?: MarklistMeta[];
    marklist?: {
      id?: string;
      marklistName?: string;
      fileName: string;
      mimeType?: string | null;
      sizeBytes?: number | null;
      uploadedAt?: string | null;
    } | null;
    pgDegree: string | null;
    pgSpecialisation: string | null;
    pgGradYear: number | null;
    pgCgpaOrPercent: string | null;
    interests: string[];
    preferredCities: string[];
    relocate: boolean;
    budgetBand: string | null;
    budgetAmount: number | null;
    loanOpenness: boolean;
    knowledgeLevel: number | null;
    assignedConsultantId: string | null;
  } | null;
  planDetails: {
    id: 'free' | 'career_plan';
    name: string;
    priceFormatted: string;
    headline: string;
    description: string;
    features: { label: string; included: boolean; note?: string }[];
    payments: {
      id: string;
      amountInr: number;
      currency: string;
      status: string;
      planUnlocked: string;
      razorpayOrderId: string | null;
      razorpayPaymentId: string | null;
      createdAt: string;
      updatedAt: string;
    }[];
  };
  testProgress: {
    status: 'completed' | 'in_progress' | 'abandoned' | 'not_started';
    label: string;
    sessionId: string | null;
    level: 'UG' | 'PG';
    currentSection: string | null;
    currentSectionName: string | null;
    currentQuestionIndex: number;
    answeredCount: number;
    totalExpectedQuestions: number;
    startedAt: string | null;
    lastActiveAt: string | null;
    completedAt: string | null;
    sections: {
      order: number;
      section: string;
      name: string;
      isTimed: boolean;
      durationMin: number;
      expectedQuestions: number;
      answeredQuestions: number;
      status: 'completed' | 'in_progress' | 'expired' | 'not_started';
      startedAt: string | null;
      submittedAt: string | null;
      deadline: string | null;
      timeTakenSeconds: number | null;
    }[];
  };
  report: ReportPayload | null;
  careerDecisions: Record<string, { consultantStatus: string; consultantNotes: string | null }>;
  assignedConsultant: {
    consultantId: string;
    name: string;
    title: string;
    rating: number;
    studentCount: number;
    matchPercent: number;
  } | null;
  consultantOptions: {
    consultantId: string;
    name: string;
    title: string;
    rating: number;
    studentCount: number;
    matchPercent: number;
  }[];
  counselingSessions: {
    id: string;
    consultantId: string;
    consultantName: string | null;
    scheduledAt: string;
    durationMinutes: number;
    status: string;
    joinLink: string | null;
  }[];
}

interface AdminStudentDetailModalProps {
  studentId: string | null;
  onClose: () => void;
  onAssigned: () => void;
}

function formatIst(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function formatDuration(seconds: number | null): string {
  if (seconds == null || seconds <= 0) return '—';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export function AdminStudentDetailModal({
  studentId,
  onClose,
  onAssigned,
}: AdminStudentDetailModalProps) {
  const [detail, setDetail] = useState<StudentDetailResponse | null>(null);
  const [loadedForId, setLoadedForId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [selectedConsultantId, setSelectedConsultantId] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [assignMessage, setAssignMessage] = useState<string | null>(null);

  const [reportTab, setReportTab] = useState<'overview' | 'careers' | 'colleges' | 'timing'>(
    'overview'
  );

  const loading = Boolean(studentId && loadedForId !== studentId && !error);

  const triggerReload = useCallback(() => {
    setError(null);
    setLoadedForId(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!studentId) return;
    let isCancelled = false;

    async function loadStudentDetail() {
      try {
        const res = await fetch(`/api/admin/students/${encodeURIComponent(studentId!)}`);
        const json = await res.json();
        if (isCancelled) return;
        if (!res.ok || !json.success) {
          setError(json.error || 'Failed to load student details');
          setLoadedForId(studentId);
          return;
        }
        setDetail(json);
        setError(null);
        setAssignMessage(null);
        setSelectedConsultantId(
          json.assignedConsultant?.consultantId ||
            json.consultantOptions?.[0]?.consultantId ||
            ''
        );
        setReportTab('overview');
        setLoadedForId(studentId);
      } catch {
        if (!isCancelled) {
          setError('Network error loading student details.');
          setLoadedForId(studentId);
        }
      }
    }

    void loadStudentDetail();

    return () => {
      isCancelled = true;
    };
  }, [studentId, reloadTick]);

  useEffect(() => {
    if (!studentId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [studentId, onClose]);

  if (!studentId) return null;

  const handleAssignConsultant = async () => {
    if (!selectedConsultantId || !detail) return;
    setAssigning(true);
    setAssignMessage(null);
    try {
      const res = await fetch('/api/admin/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: detail.student.id,
          consultantId: selectedConsultantId,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAssignMessage(json.error || 'Failed to assign consultant.');
      } else {
        setAssignMessage('Consultant assigned successfully.');
        triggerReload();
        onAssigned();
      }
    } catch {
      setAssignMessage('Network error assigning consultant.');
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Student Details and Report"
    >
      <div className="w-full max-w-5xl rounded-3xl border border-zinc-200 bg-zinc-50 shadow-2xl my-4 overflow-hidden">
        {/* Top Modal Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-zinc-200 bg-white px-5 sm:px-7 py-4">
          <div className="min-w-0">
            {detail ? (
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-zinc-950 truncate">
                  {detail.student.name}
                </h2>
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700 uppercase">
                  {detail.student.level || 'UG'}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    detail.student.plan === 'paid'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-zinc-100 text-zinc-700 border border-zinc-200'
                  }`}
                >
                  {detail.planDetails.name} ({detail.planDetails.priceFormatted})
                </span>
              </div>
            ) : (
              <h2 className="text-base font-bold text-zinc-950">Student Details</h2>
            )}
            {detail && (
              <p className="text-xs text-zinc-500 font-mono mt-0.5">
                {detail.student.phone} · ID: {detail.student.id}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors shrink-0"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-7 space-y-6 max-h-[82vh] overflow-y-auto">
          {loading && !detail ? (
            <div className="py-16 text-center space-y-3">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent mx-auto" />
              <p className="text-xs font-semibold text-zinc-600">
                Loading student profile, plan &amp; assessment status...
              </p>
            </div>
          ) : error ? (
            <div className="rounded-3xl border border-red-200 bg-white p-8 text-center space-y-3">
              <AlertCircle className="h-8 w-8 text-red-600 mx-auto" />
              <p className="text-xs font-semibold text-zinc-800">{error}</p>
              <button
                type="button"
                onClick={triggerReload}
                className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          ) : detail ? (
            <>
              {/* Top 3 Summary Cards: Student Details, Plan Details, Consultant Assignment */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* 1. Student Profile Card */}
                <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-xs space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600">
                    <GraduationCap className="h-4 w-4" />
                    <span>Student Details</span>
                  </div>

                  <div className="space-y-2 text-xs divide-y divide-zinc-100">
                    <div className="flex justify-between py-1">
                      <span className="text-zinc-500">Joined</span>
                      <span className="font-semibold text-zinc-900">
                        {formatIst(detail.student.createdAt)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-zinc-500">Date of Birth</span>
                      <span className="font-semibold text-zinc-900">
                        {detail.student.dob || 'Not provided'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-zinc-500">Education Stage</span>
                      <span className="font-semibold text-zinc-900">
                        {formatEducationSummary({
                          educationLevel: detail.student.educationLevel,
                          currentClass: detail.student.currentClass,
                          course: detail.profile?.pgDegree,
                          level: detail.student.level,
                        }) || detail.student.level || '—'}
                      </span>
                    </div>
                    {detail.student.level === 'PG' ? (
                      <>
                        <div className="flex justify-between py-1">
                          <span className="text-zinc-500">UG Degree</span>
                          <span className="font-semibold text-zinc-900">
                            {detail.profile?.pgDegree || '—'}
                          </span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-zinc-500">Specialisation</span>
                          <span className="font-semibold text-zinc-900">
                            {detail.profile?.pgSpecialisation || '—'}
                          </span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-zinc-500">Marks / CGPA</span>
                          <span className="font-semibold text-zinc-900">
                            {detail.profile?.marksPercent != null
                              ? `${detail.profile.marksPercent}%`
                              : detail.profile?.pgCgpaOrPercent || '—'}
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex justify-between py-1">
                          <span className="text-zinc-500">Board &amp; Stream</span>
                          <span className="font-semibold text-zinc-900">
                            {detail.profile?.board || '—'} · {detail.profile?.stream || '—'}
                          </span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-zinc-500">Marks %</span>
                          <span className="font-semibold text-zinc-900">
                            {detail.profile?.marksPercent != null
                              ? `${detail.profile.marksPercent}%`
                              : '—'}
                          </span>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between py-1">
                      <span className="text-zinc-500">Annual Budget</span>
                      <span className="font-semibold text-zinc-900">
                        {detail.profile?.budgetBand ||
                          (detail.profile?.budgetAmount
                            ? `₹${detail.profile.budgetAmount.toLocaleString('en-IN')}`
                            : '—')}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-zinc-500">Relocate / Loan</span>
                      <span className="font-semibold text-zinc-900">
                        {detail.profile
                          ? `${detail.profile.relocate ? 'Yes' : 'No'} · Loan: ${
                              detail.profile.loanOpenness ? 'Open' : 'No'
                            }`
                          : '—'}
                      </span>
                    </div>
                    <AcademicTermMarksSection
                      termMarksType={detail.profile?.termMarksType}
                      termMarks={detail.profile?.termMarks}
                      marklists={detail.profile?.marklists}
                      legacyMarklist={detail.profile?.marklist}
                      studentId={detail.student.id}
                      showEmptyMarklistNotice
                    />
                  </div>

                  {detail.profile && detail.profile.preferredCities.length > 0 && (
                    <div className="pt-1 space-y-1">
                      <div className="text-[10px] font-bold uppercase text-zinc-400">
                        Preferred Cities
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {detail.profile.preferredCities.map((city) => (
                          <span
                            key={city}
                            className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-700"
                          >
                            {city}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {detail.profile && detail.profile.interests.length > 0 && (
                    <div className="pt-1 space-y-1">
                      <div className="text-[10px] font-bold uppercase text-zinc-400">
                        Selected Interests
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {detail.profile.interests.map((interest) => (
                          <span
                            key={interest}
                            className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700"
                          >
                            {interest}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Plan & Payment Details Card */}
                <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-xs space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600">
                    <CreditCard className="h-4 w-4" />
                    <span>Plan &amp; Billing Details</span>
                  </div>

                  <div
                    className={`rounded-2xl p-3.5 border ${
                      detail.student.plan === 'paid'
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : 'bg-zinc-50 border-zinc-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-extrabold text-zinc-950">
                        {detail.planDetails.name}
                      </span>
                      <span className="font-mono text-sm font-black text-zinc-900">
                        {detail.planDetails.priceFormatted}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-600 mt-1">
                      {detail.planDetails.headline}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase text-zinc-400">
                      Payment Transactions ({detail.planDetails.payments.length})
                    </div>
                    {detail.planDetails.payments.length === 0 ? (
                      <p className="text-xs text-zinc-500 italic">
                        No payment transactions recorded.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                        {detail.planDetails.payments.map((pay) => (
                          <div
                            key={pay.id}
                            className="rounded-xl border border-zinc-100 bg-zinc-50 p-2.5 text-[11px] space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold text-zinc-900">
                                ₹{pay.amountInr.toLocaleString('en-IN')}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  pay.status === 'captured'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : pay.status === 'failed'
                                      ? 'bg-red-100 text-red-700'
                                      : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {pay.status}
                              </span>
                            </div>
                            {pay.razorpayPaymentId && (
                              <div className="text-[10px] text-zinc-500 font-mono truncate">
                                Pay ID: {pay.razorpayPaymentId}
                              </div>
                            )}
                            <div className="text-[10px] text-zinc-400">
                              {formatIst(pay.updatedAt)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Consultant Assignment & Sessions Card */}
                <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-xs space-y-3 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600">
                      <UserCheck className="h-4 w-4" />
                      <span>Consultant Assignment</span>
                    </div>

                    {detail.assignedConsultant ? (
                      <div className="rounded-2xl bg-indigo-50/60 border border-indigo-200 p-3.5 space-y-1">
                        <div className="text-[10px] font-bold uppercase text-indigo-600">
                          Currently Assigned
                        </div>
                        <div className="text-sm font-bold text-zinc-950">
                          {detail.assignedConsultant.name}
                        </div>
                        <div className="text-[11px] text-zinc-600">
                          {detail.assignedConsultant.title}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-3.5 text-xs text-amber-900 font-medium">
                        No consultant assigned yet. Select a mentor below to assign.
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase text-zinc-500">
                        {detail.assignedConsultant ? 'Reassign Consultant' : 'Assign Consultant'}
                      </label>
                      <select
                        value={selectedConsultantId}
                        onChange={(e) => setSelectedConsultantId(e.target.value)}
                        className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-800"
                      >
                        {detail.consultantOptions.length === 0 ? (
                          <option value="">No active consultants available</option>
                        ) : (
                          detail.consultantOptions.map((opt) => (
                            <option key={opt.consultantId} value={opt.consultantId}>
                              {opt.name} ({opt.matchPercent}% match · {opt.studentCount} students)
                            </option>
                          ))
                        )}
                      </select>

                      {assignMessage && (
                        <p className="text-[11px] font-semibold text-indigo-700">
                          {assignMessage}
                        </p>
                      )}
                    </div>

                    {detail.counselingSessions.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <div className="text-[10px] font-bold uppercase text-zinc-400">
                          1:1 Sessions ({detail.counselingSessions.length})
                        </div>
                        {detail.counselingSessions.slice(0, 2).map((s) => (
                          <div
                            key={s.id}
                            className="flex items-center justify-between rounded-xl border border-zinc-100 bg-zinc-50 px-2.5 py-2 text-[11px]"
                          >
                            <div className="flex items-center gap-1.5 text-zinc-700">
                              <Calendar className="h-3.5 w-3.5 text-indigo-600" />
                              <span>{formatIst(s.scheduledAt)}</span>
                            </div>
                            <span className="rounded-full bg-zinc-200/70 px-2 py-0.5 text-[10px] font-bold uppercase text-zinc-700">
                              {s.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleAssignConsultant}
                    disabled={
                      assigning ||
                      !selectedConsultantId ||
                      selectedConsultantId === detail.assignedConsultant?.consultantId
                    }
                    className="w-full rounded-full bg-indigo-600 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50 transition-all"
                  >
                    {assigning
                      ? 'Saving Assignment...'
                      : detail.assignedConsultant
                        ? 'Reassign Consultant'
                        : 'Assign Consultant'}
                  </button>
                </div>
              </div>

              {/* Section 2: Assessment Report OR Stopped / Incomplete Test Status */}
              {detail.report ? (
                <div className="space-y-5">
                  {/* Report Ready Banner */}
                  <div className="rounded-3xl border border-emerald-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 shrink-0">
                        <CheckCircle2 className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                            Assessment Report Ready
                          </span>
                          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-extrabold text-indigo-700">
                            RIASEC: {detail.report.riasecCode}
                          </span>
                          <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-mono text-xs font-bold text-zinc-700">
                            Aptitude: {detail.report.aptitudeScores.overall}%
                          </span>
                        </div>
                        <p className="text-xs text-zinc-600 mt-1">
                          Completed on {formatIst(detail.report.createdAt)}.{' '}
                          {detail.student.plan === 'free'
                            ? 'Student is currently on Free Discovery (full sections remain locked on student side until upgrade).'
                            : 'Full Career Plan unlocked for student.'}
                        </p>
                      </div>
                    </div>

                    {/* Sub-tabs for report */}
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'overview' as const, label: 'Psychometrics' },
                        { id: 'careers' as const, label: 'Careers & Courses' },
                        { id: 'colleges' as const, label: 'Colleges' },
                        { id: 'timing' as const, label: 'Test Timing' },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setReportTab(t.id)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                            reportTab === t.id
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Report Tab Content */}
                  {reportTab === 'overview' && (
                    <div className="space-y-6">
                      <div className="rounded-2xl bg-indigo-50/70 border border-indigo-100 p-4 text-xs text-indigo-950 font-medium flex items-start gap-2.5">
                        <Sparkles className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                        <span>{detail.report.headlineInsight}</span>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <RiasecRadarChart
                          scores={detail.report.radarScores}
                          topLetters={
                            detail.report.riasecCode.split('') as RiasecLetter[]
                          }
                        />
                        <AptitudeBars scores={detail.report.aptitudeScores} />
                      </div>

                      {detail.report.personalitySpectrums && (
                        <PersonalitySpectrums
                          spectrums={
                            detail.report.personalitySpectrums as Record<SpectrumKey, number>
                          }
                        />
                      )}

                      {detail.report.topValues && detail.report.topValues.length > 0 && (
                        <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs space-y-3">
                          <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                            Core Career Values
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {detail.report.topValues.map((val) => (
                              <span
                                key={val}
                                className="rounded-full border border-indigo-200 bg-indigo-50/60 px-3.5 py-1.5 text-xs font-bold text-indigo-800"
                              >
                                {val}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {reportTab === 'careers' && (
                    <div className="space-y-6">
                      <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs space-y-4">
                        <div>
                          <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                            Career Recommendations
                          </div>
                          <h3 className="text-base font-bold text-zinc-950">
                            Top Ranked Career Matches ({detail.report.careers?.length || 0})
                          </h3>
                        </div>

                        {!detail.report.careers || detail.report.careers.length === 0 ? (
                          <p className="text-xs text-zinc-500">No career matches stored.</p>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {detail.report.careers.map((career) => {
                              const decision = detail.careerDecisions?.[career.careerId];
                              return (
                                <div
                                  key={career.careerId}
                                  className="rounded-2xl border border-zinc-200 bg-zinc-50/50 p-4 space-y-2.5"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div>
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                                        {career.cluster}
                                      </span>
                                      <h4 className="text-sm font-bold text-zinc-950">
                                        {career.title}
                                      </h4>
                                    </div>
                                    <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 font-mono text-xs font-bold text-white shrink-0">
                                      {career.fitPercent}% Fit
                                    </span>
                                  </div>

                                  {decision && (
                                    <div className="text-[11px]">
                                      <span className="rounded-full bg-zinc-200/70 px-2 py-0.5 text-[10px] font-bold uppercase text-zinc-700">
                                        Consultant: {decision.consultantStatus}
                                      </span>
                                      {decision.consultantNotes && (
                                        <p className="text-zinc-600 mt-1 italic">
                                          &ldquo;{decision.consultantNotes}&rdquo;
                                        </p>
                                      )}
                                    </div>
                                  )}

                                  <ul className="space-y-1 text-[11px] text-zinc-600 list-disc pl-4">
                                    {career.reasons.map((reason, idx) => (
                                      <li key={idx}>{reason}</li>
                                    ))}
                                  </ul>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {detail.report.courses && <CourseCards courses={detail.report.courses} />}
                    </div>
                  )}

                  {reportTab === 'colleges' && detail.report.colleges && (
                    <CollegeCards colleges={detail.report.colleges} />
                  )}

                  {reportTab === 'timing' && (
                    <SectionProgressTable
                      sections={detail.testProgress.sections}
                      startedAt={detail.testProgress.startedAt}
                      lastActiveAt={detail.testProgress.lastActiveAt}
                      completedAt={detail.testProgress.completedAt}
                    />
                  )}
                </div>
              ) : (
                /* Test Stopped / In Progress / Not Started View */
                <div className="space-y-4">
                  <div className="rounded-3xl border border-amber-200 bg-white p-6 shadow-xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-2xl shrink-0 ${
                            detail.testProgress.status === 'not_started'
                              ? 'bg-zinc-100 text-zinc-600'
                              : 'bg-amber-50 text-amber-600'
                          }`}
                        >
                          {detail.testProgress.status === 'not_started' ? (
                            <Clock className="h-5 w-5" />
                          ) : (
                            <PauseCircle className="h-5 w-5" />
                          )}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-extrabold text-zinc-950">
                              Test Status: {detail.testProgress.label}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                detail.testProgress.status === 'abandoned'
                                  ? 'bg-red-50 text-red-700 border border-red-200'
                                  : detail.testProgress.status === 'in_progress'
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                    : 'bg-zinc-100 text-zinc-700 border border-zinc-200'
                              }`}
                            >
                              {detail.testProgress.status.replace('_', ' ')}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-600 mt-1">
                            {detail.testProgress.status === 'not_started'
                              ? 'This student has not started their psychometric assessment yet. A report will appear here once completed.'
                              : `Student stopped during "${
                                  detail.testProgress.currentSectionName ||
                                  detail.testProgress.currentSection ||
                                  'Assessment'
                                }" (Question ${
                                  detail.testProgress.currentQuestionIndex + 1
                                }). Report is not ready yet.`}
                          </p>
                        </div>
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <div className="text-xs font-bold text-zinc-900 font-mono">
                          {detail.testProgress.answeredCount} /{' '}
                          {detail.testProgress.totalExpectedQuestions} Questions
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          Last active: {formatIst(detail.testProgress.lastActiveAt)}
                        </div>
                      </div>
                    </div>

                    {/* Calm Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="h-2.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                          style={{
                            width: `${
                              detail.testProgress.totalExpectedQuestions > 0
                                ? Math.min(
                                    100,
                                    Math.round(
                                      (detail.testProgress.answeredCount /
                                        detail.testProgress.totalExpectedQuestions) *
                                        100
                                    )
                                  )
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] text-zinc-500">
                        <span>Started: {formatIst(detail.testProgress.startedAt)}</span>
                        <span>
                          {detail.testProgress.totalExpectedQuestions > 0
                            ? `${Math.round(
                                (detail.testProgress.answeredCount /
                                  detail.testProgress.totalExpectedQuestions) *
                                  100
                              )}% overall progress`
                            : '0%'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <SectionProgressTable
                    sections={detail.testProgress.sections}
                    startedAt={detail.testProgress.startedAt}
                    lastActiveAt={detail.testProgress.lastActiveAt}
                    completedAt={detail.testProgress.completedAt}
                  />
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function SectionProgressTable({
  sections,
  startedAt,
  lastActiveAt,
  completedAt,
}: {
  sections: StudentDetailResponse['testProgress']['sections'];
  startedAt: string | null;
  lastActiveAt: string | null;
  completedAt: string | null;
}) {
  return (
    <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs space-y-4 overflow-x-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-zinc-950">Section-by-Section Test Progress</h3>
        </div>
        <div className="text-[11px] text-zinc-500 flex flex-wrap gap-3">
          <span>Started: {formatIst(startedAt)}</span>
          <span>Last Active: {formatIst(lastActiveAt)}</span>
          {completedAt && <span>Completed: {formatIst(completedAt)}</span>}
        </div>
      </div>

      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-zinc-200 text-zinc-500 uppercase tracking-wider text-[10px]">
            <th className="py-2.5 px-3 font-bold">#</th>
            <th className="py-2.5 px-3 font-bold">Section</th>
            <th className="py-2.5 px-3 font-bold">Status</th>
            <th className="py-2.5 px-3 font-bold">Questions Answered</th>
            <th className="py-2.5 px-3 font-bold">Time Taken</th>
            <th className="py-2.5 px-3 font-bold">Submitted</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {sections.map((sec) => (
            <tr key={sec.section} className="hover:bg-zinc-50/60">
              <td className="py-3 px-3 font-mono text-zinc-500">{sec.order}</td>
              <td className="py-3 px-3">
                <div className="font-bold text-zinc-900">{sec.name}</div>
                <div className="text-[10px] text-zinc-500">
                  {sec.isTimed ? `Timed (${sec.durationMin}m)` : 'Untimed'}
                </div>
              </td>
              <td className="py-3 px-3">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    sec.status === 'completed'
                      ? 'bg-emerald-50 text-emerald-700'
                      : sec.status === 'in_progress'
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : sec.status === 'expired'
                          ? 'bg-red-50 text-red-700'
                          : 'bg-zinc-100 text-zinc-500'
                  }`}
                >
                  {sec.status === 'in_progress'
                    ? 'Stopped Here'
                    : sec.status.replace('_', ' ')}
                </span>
              </td>
              <td className="py-3 px-3 font-mono font-semibold text-zinc-800">
                {sec.answeredQuestions} / {sec.expectedQuestions}
              </td>
              <td className="py-3 px-3 font-mono text-zinc-600">
                {formatDuration(sec.timeTakenSeconds)}
              </td>
              <td className="py-3 px-3 text-zinc-500 whitespace-nowrap text-[11px]">
                {formatIst(sec.submittedAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
