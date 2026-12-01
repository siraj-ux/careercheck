'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Eye,
  UserCheck,
  CheckCircle2,
  PauseCircle,
  Clock,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  RefreshCw,
  Users,
  RotateCcw,
} from 'lucide-react';
import { AdminStudentDetailModal } from './AdminStudentDetailModal';

interface StudentRow {
  id: string;
  name: string;
  phone: string;
  level: 'UG' | 'PG' | null;
  plan: 'free' | 'paid';
  dob: string | null;
  createdAt: string;
  planDetails: {
    planName: string;
    priceFormatted: string;
    paymentStatus: string | null;
    amountPaidInr: number | null;
    paidAt: string | null;
    razorpayPaymentId: string | null;
  };
  academic: {
    board: string | null;
    stream: string | null;
    marksPercent: number | null;
    pgDegree: string | null;
    pgSpecialisation: string | null;
    preferredCities: string[];
  };
  testStatus: {
    status: 'completed' | 'in_progress' | 'abandoned' | 'not_started';
    label: string;
    sessionId: string | null;
    currentSection: string | null;
    currentSectionName: string | null;
    currentQuestionIndex: number;
    answeredCount: number;
    totalExpectedQuestions: number;
    startedAt: string | null;
    lastActiveAt: string | null;
    completedAt: string | null;
  };
  reportSummary: {
    isReady: boolean;
    resultId: string | null;
    riasecCode: string | null;
    overallAptitude: number | null;
    createdAt: string | null;
  };
  assignedConsultant: {
    consultantId: string;
    name: string;
    title: string;
  } | null;
}

interface PaginationInfo {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
}

interface SummaryInfo {
  totalStudents: number;
  paidStudents: number;
  reportReadyStudents: number;
  stoppedOrInProgressStudents: number;
  unassignedStudents: number;
}

interface ActiveConsultantOption {
  id: string;
  name: string;
  title: string;
  studentCount: number;
  rating: number;
}

interface AdminStudentsTabProps {
  onStudentAssigned: () => void;
  onTotalCountChange?: (total: number) => void;
}

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function AdminStudentsTab({
  onStudentAssigned,
  onTotalCountChange,
}: AdminStudentsTabProps) {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    pageSize: 10,
    totalCount: 0,
    totalPages: 1,
    hasPrev: false,
    hasNext: false,
  });
  const [summary, setSummary] = useState<SummaryInfo>({
    totalStudents: 0,
    paidStudents: 0,
    reportReadyStudents: 0,
    stoppedOrInProgressStudents: 0,
    unassignedStudents: 0,
  });
  const [activeConsultants, setActiveConsultants] = useState<ActiveConsultantOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Filters & Pagination controls
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [levelFilter, setLevelFilter] = useState<'all' | 'UG' | 'PG'>('all');
  const [testStatusFilter, setTestStatusFilter] = useState<
    'all' | 'completed' | 'in_progress' | 'abandoned' | 'not_started'
  >('all');
  const [assignmentFilter, setAssignmentFilter] = useState<'all' | 'assigned' | 'unassigned'>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Inline consultant assignment state
  const [selectedConsultants, setSelectedConsultants] = useState<Record<string, string>>({});
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [editingAssignRowId, setEditingAssignRowId] = useState<string | null>(null);
  const [assignFeedback, setAssignFeedback] = useState<string | null>(null);

  // View More modal state
  const [viewMoreStudentId, setViewMoreStudentId] = useState<string | null>(null);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let isCancelled = false;

    async function loadStudents() {
      try {
        const qs = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
          plan: planFilter,
          level: levelFilter,
          testStatus: testStatusFilter,
          assignment: assignmentFilter,
        });
        if (debouncedSearch) {
          qs.set('search', debouncedSearch);
        }

        const res = await fetch(`/api/admin/students?${qs.toString()}`);
        const json = await res.json();
        if (isCancelled) return;

        if (!res.ok || !json.success) {
          setError(json.error || 'Failed to fetch students');
          setLoading(false);
          return;
        }

        setError(null);
        setStudents(json.students || []);
        setPagination(json.pagination);
        setSummary(json.summary);
        setActiveConsultants(json.activeConsultants || []);
        onTotalCountChange?.(json.summary?.totalStudents ?? 0);

        const consultantsList: ActiveConsultantOption[] = json.activeConsultants || [];
        setSelectedConsultants((prev) => {
          const next = { ...prev };
          for (const st of (json.students || []) as StudentRow[]) {
            if (st.assignedConsultant) {
              next[st.id] = st.assignedConsultant.consultantId;
            } else if (!next[st.id] && consultantsList.length > 0) {
              next[st.id] = consultantsList[0].id;
            }
          }
          return next;
        });
        setLoading(false);
      } catch {
        if (!isCancelled) {
          setError('Network error loading students.');
          setLoading(false);
        }
      }
    }

    void loadStudents();

    return () => {
      isCancelled = true;
    };
  }, [
    page,
    pageSize,
    debouncedSearch,
    planFilter,
    levelFilter,
    testStatusFilter,
    assignmentFilter,
    onTotalCountChange,
    reloadTick,
  ]);

  const handleAssignFromRow = async (studentId: string) => {
    const consultantId = selectedConsultants[studentId];
    if (!consultantId) return;

    setAssigningId(studentId);
    setAssignFeedback(null);
    try {
      const res = await fetch('/api/admin/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, consultantId }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setEditingAssignRowId(null);
        setAssignFeedback('Consultant assigned successfully.');
        triggerReload();
        onStudentAssigned();
      } else {
        setAssignFeedback(json.error || 'Failed to assign consultant.');
      }
    } catch {
      setAssignFeedback('Network error assigning consultant.');
    } finally {
      setAssigningId(null);
    }
  };

  const hasActiveFilters =
    searchInput.trim() !== '' ||
    planFilter !== 'all' ||
    levelFilter !== 'all' ||
    testStatusFilter !== 'all' ||
    assignmentFilter !== 'all';

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setPlanFilter('all');
    setLevelFilter('all');
    setTestStatusFilter('all');
    setAssignmentFilter('all');
    setPage(1);
  };

  const renderTestStatusBadge = (s: StudentRow) => {
    if (s.reportSummary.isReady) {
      return (
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
            <CheckCircle2 className="h-3 w-3" />
            Report Ready
          </span>
          <div className="text-[11px] font-mono text-zinc-600">
            {s.reportSummary.riasecCode ? `RIASEC: ${s.reportSummary.riasecCode}` : ''}
            {s.reportSummary.overallAptitude != null
              ? ` · Apt: ${s.reportSummary.overallAptitude}%`
              : ''}
          </div>
        </div>
      );
    }

    if (s.testStatus.status === 'in_progress' || s.testStatus.status === 'abandoned') {
      return (
        <div className="space-y-1">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              s.testStatus.status === 'abandoned'
                ? 'bg-red-50 text-red-700 border border-red-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            <PauseCircle className="h-3 w-3" />
            {s.testStatus.status === 'abandoned' ? 'Stopped / Abandoned' : 'Stopped / In Progress'}
          </span>
          <div className="text-[11px] text-zinc-600">
            {s.testStatus.currentSectionName || s.testStatus.currentSection || 'Assessment'} ·{' '}
            <span className="font-mono font-semibold">
              {s.testStatus.answeredCount}/{s.testStatus.totalExpectedQuestions} Qs
            </span>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-1">
        <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 border border-zinc-200 px-2.5 py-0.5 text-[10px] font-bold text-zinc-600">
          <Clock className="h-3 w-3" />
          Not Started
        </span>
        <div className="text-[11px] text-zinc-400">No responses yet</div>
      </div>
    );
  };

  const renderAssignmentControl = (s: StudentRow) => {
    const isReassigning = editingAssignRowId === s.id;

    if (s.assignedConsultant && !isReassigning) {
      return (
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1 text-xs font-bold text-zinc-900">
            <UserCheck className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
            <span>{s.assignedConsultant.name}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-zinc-500 truncate max-w-[140px]">
              {s.assignedConsultant.title}
            </span>
            {activeConsultants.length > 0 && (
              <button
                type="button"
                onClick={() => setEditingAssignRowId(s.id)}
                className="text-[10px] font-bold text-indigo-600 hover:underline shrink-0"
              >
                Change
              </button>
            )}
          </div>
        </div>
      );
    }

    if (activeConsultants.length === 0) {
      return <span className="text-[11px] text-zinc-400 italic">No active consultants</span>;
    }

    return (
      <div className="flex flex-col gap-1.5 min-w-[180px]">
        <div className="flex items-center gap-1.5">
          <select
            value={selectedConsultants[s.id] || ''}
            onChange={(e) =>
              setSelectedConsultants((prev) => ({ ...prev, [s.id]: e.target.value }))
            }
            aria-label={`Select consultant for ${s.name}`}
            className="w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-800"
          >
            {activeConsultants.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.studentCount})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => handleAssignFromRow(s.id)}
            disabled={assigningId === s.id || !selectedConsultants[s.id]}
            className="rounded-full bg-indigo-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50 shrink-0"
          >
            {assigningId === s.id ? '...' : 'Assign'}
          </button>
        </div>
        {isReassigning && (
          <button
            type="button"
            onClick={() => setEditingAssignRowId(null)}
            className="text-[10px] text-zinc-500 hover:text-zinc-800 self-start"
          >
            Cancel
          </button>
        )}
      </div>
    );
  };

  // Compute pagination page numbers to show
  const getPageNumbers = (): (number | 'ellipsis')[] => {
    const total = pagination.totalPages;
    const current = pagination.page;
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const pages: (number | 'ellipsis')[] = [1];
    if (current > 3) pages.push('ellipsis');
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    if (current < total - 2) pages.push('ellipsis');
    pages.push(total);
    return pages;
  };

  const startItem =
    pagination.totalCount === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const endItem = Math.min(pagination.totalCount, pagination.page * pagination.pageSize);

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-950">
            Students Directory ({summary.totalStudents})
          </h2>
          <p className="text-xs text-zinc-500">
            View student profiles, plan details, test progress or reports, and assign consultants.
          </p>
        </div>

        <button
          type="button"
          onClick={() => triggerReload()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Summary Chips */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 font-semibold text-zinc-700">
          Total Students: <strong className="text-zinc-950">{summary.totalStudents}</strong>
        </span>
        <span className="rounded-full border border-indigo-200 bg-indigo-50/70 px-3 py-1 font-semibold text-indigo-800">
          Career Plan (Paid): <strong>{summary.paidStudents}</strong>
        </span>
        <span className="rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1 font-semibold text-emerald-800">
          Report Ready: <strong>{summary.reportReadyStudents}</strong>
        </span>
        <span className="rounded-full border border-amber-200 bg-amber-50/70 px-3 py-1 font-semibold text-amber-800">
          Stopped / In Progress: <strong>{summary.stoppedOrInProgressStudents}</strong>
        </span>
        <span className="rounded-full border border-zinc-200 bg-zinc-100 px-3 py-1 font-semibold text-zinc-700">
          Unassigned: <strong>{summary.unassignedStudents}</strong>
        </span>
      </div>

      {/* Search & Filters Toolbar */}
      <div className="rounded-3xl border border-zinc-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by student name, phone, stream, or ID..."
              aria-label="Search students"
              className="w-full rounded-full border border-zinc-200 bg-zinc-50/50 pl-10 pr-4 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:bg-white focus:outline-hidden"
            />
          </div>

          {/* Filter Dropdowns */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={planFilter}
              onChange={(e) => {
                setPlanFilter(e.target.value as 'all' | 'free' | 'paid');
                setPage(1);
              }}
              aria-label="Filter by plan"
              className="rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800"
            >
              <option value="all">All Plans</option>
              <option value="paid">Career Plan (Paid)</option>
              <option value="free">Free Discovery</option>
            </select>

            <select
              value={levelFilter}
              onChange={(e) => {
                setLevelFilter(e.target.value as 'all' | 'UG' | 'PG');
                setPage(1);
              }}
              aria-label="Filter by academic level"
              className="rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800"
            >
              <option value="all">All Levels</option>
              <option value="UG">UG</option>
              <option value="PG">PG</option>
            </select>

            <select
              value={testStatusFilter}
              onChange={(e) => {
                setTestStatusFilter(
                  e.target.value as
                    | 'all'
                    | 'completed'
                    | 'in_progress'
                    | 'abandoned'
                    | 'not_started'
                );
                setPage(1);
              }}
              aria-label="Filter by test status"
              className="rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800"
            >
              <option value="all">All Test Statuses</option>
              <option value="completed">Report Ready</option>
              <option value="in_progress">Stopped / In Progress</option>
              <option value="abandoned">Abandoned</option>
              <option value="not_started">Not Started</option>
            </select>

            <select
              value={assignmentFilter}
              onChange={(e) => {
                setAssignmentFilter(e.target.value as 'all' | 'assigned' | 'unassigned');
                setPage(1);
              }}
              aria-label="Filter by consultant assignment"
              className="rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800"
            >
              <option value="all">All Assignments</option>
              <option value="assigned">Assigned</option>
              <option value="unassigned">Unassigned</option>
            </select>

            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Rows per page"
              className="rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800"
            >
              <option value={10}>10 / page</option>
              <option value={20}>20 / page</option>
              <option value={50}>50 / page</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-100"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {assignFeedback && (
          <div className="rounded-2xl bg-indigo-50 border border-indigo-100 px-3.5 py-2 text-xs font-semibold text-indigo-800 flex items-center justify-between">
            <span>{assignFeedback}</span>
            <button
              type="button"
              onClick={() => setAssignFeedback(null)}
              className="text-indigo-500 hover:text-indigo-800 text-xs font-bold"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div className="rounded-3xl border border-red-200 bg-white p-8 text-center space-y-3">
          <AlertCircle className="h-7 w-7 text-red-600 mx-auto" />
          <p className="text-xs font-semibold text-zinc-800">{error}</p>
          <button
            type="button"
            onClick={() => triggerReload()}
            className="rounded-full bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Content: Loading / Empty / Table + Mobile Cards */}
      {!error && (
        <div className="rounded-3xl border border-zinc-200 bg-white shadow-xs overflow-hidden">
          {loading && students.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent mx-auto" />
              <p className="text-xs font-semibold text-zinc-500">Loading students...</p>
            </div>
          ) : students.length === 0 ? (
            <div className="py-16 px-4 text-center space-y-2">
              <Users className="h-8 w-8 text-zinc-300 mx-auto" />
              <p className="text-sm font-bold text-zinc-800">No students found</p>
              <p className="text-xs text-zinc-500">
                {hasActiveFilters
                  ? 'Try adjusting or clearing your search and filters.'
                  : 'No student accounts have signed up yet.'}
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto p-6 pb-4">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500 uppercase tracking-wider text-[10px]">
                      <th className="py-2.5 px-3 font-bold">Student</th>
                      <th className="py-2.5 px-3 font-bold">Academic Details</th>
                      <th className="py-2.5 px-3 font-bold">Plan Detail</th>
                      <th className="py-2.5 px-3 font-bold">Test / Report Status</th>
                      <th className="py-2.5 px-3 font-bold">Assigned Consultant</th>
                      <th className="py-2.5 px-3 font-bold text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {students.map((s) => (
                      <tr key={s.id} className="hover:bg-zinc-50/70 transition-colors">
                        <td className="py-3.5 px-3">
                          <div className="font-bold text-zinc-950">{s.name}</div>
                          <div className="text-[11px] text-zinc-500 font-mono">{s.phone}</div>
                          <div className="text-[10px] text-zinc-400">
                            Joined {formatShortDate(s.createdAt)}
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 uppercase">
                              {s.level || 'UG'}
                            </span>
                            <span className="font-medium text-zinc-800">
                              {s.level === 'PG'
                                ? s.academic.pgDegree || 'PG Track'
                                : s.academic.stream || 'Stream not set'}
                            </span>
                          </div>
                          {s.academic.marksPercent != null && (
                            <div className="text-[11px] text-zinc-500 mt-0.5">
                              {s.academic.board || 'Board'}: {s.academic.marksPercent}%
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              s.plan === 'paid'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                : 'bg-zinc-100 text-zinc-700'
                            }`}
                          >
                            {s.planDetails.planName} · {s.planDetails.priceFormatted}
                          </span>
                          <div className="text-[10px] text-zinc-500 mt-1">
                            {s.plan === 'paid'
                              ? s.planDetails.paidAt
                                ? `Paid ${formatShortDate(s.planDetails.paidAt)}`
                                : 'Active Plan'
                              : s.planDetails.paymentStatus
                                ? `Last payment: ${s.planDetails.paymentStatus}`
                                : 'Free Tier'}
                          </div>
                        </td>

                        <td className="py-3.5 px-3">{renderTestStatusBadge(s)}</td>

                        <td className="py-3.5 px-3">{renderAssignmentControl(s)}</td>

                        <td className="py-3.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => setViewMoreStudentId(s.id)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/70 px-3.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View More</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-zinc-100">
                {students.map((s) => (
                  <div key={s.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm text-zinc-950">{s.name}</div>
                        <div className="text-xs text-zinc-500 font-mono">{s.phone}</div>
                      </div>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700 uppercase">
                        {s.level || 'UG'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          s.plan === 'paid'
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            : 'bg-zinc-100 text-zinc-700'
                        }`}
                      >
                        {s.planDetails.planName} · {s.planDetails.priceFormatted}
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        {s.level === 'PG'
                          ? s.academic.pgDegree || 'PG'
                          : s.academic.stream || 'Stream not set'}
                      </span>
                    </div>

                    <div>{renderTestStatusBadge(s)}</div>

                    <div className="pt-1 border-t border-zinc-100 flex flex-col gap-2">
                      {renderAssignmentControl(s)}
                      <button
                        type="button"
                        onClick={() => setViewMoreStudentId(s.id)}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/70 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View More</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination Footer */}
              <div className="border-t border-zinc-100 bg-zinc-50/60 px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                <div className="text-zinc-600">
                  Showing <strong className="text-zinc-950">{startItem}</strong>–
                  <strong className="text-zinc-950">{endItem}</strong> of{' '}
                  <strong className="text-zinc-950">{pagination.totalCount}</strong> students
                  {loading && <span className="ml-2 text-indigo-600">(Updating...)</span>}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={!pagination.hasPrev || loading}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1.5 font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Prev</span>
                  </button>

                  {getPageNumbers().map((item, idx) =>
                    item === 'ellipsis' ? (
                      <span key={`e-${idx}`} className="px-1.5 text-zinc-400">
                        …
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setPage(item)}
                        disabled={loading}
                        className={`h-7 min-w-7 rounded-full px-2 text-xs font-bold transition-colors ${
                          item === pagination.page
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'
                        }`}
                      >
                        {item}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                    disabled={!pagination.hasNext || loading}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1.5 font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* View More Student Detail & Report Modal */}
      <AdminStudentDetailModal
        studentId={viewMoreStudentId}
        onClose={() => setViewMoreStudentId(null)}
        onAssigned={() => {
          triggerReload();
          onStudentAssigned();
        }}
      />
    </div>
  );
}
