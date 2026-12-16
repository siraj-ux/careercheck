'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Sparkles,
  CheckCircle2,
  Clock,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  RefreshCw,
  RotateCcw,
  Eye,
} from 'lucide-react';
import { AdminStudentDetailModal } from './AdminStudentDetailModal';

interface QueueItem {
  studentId: string;
  name: string;
  phone: string;
  level: string;
  board: string | null;
  stream: string | null;
  pgDegree: string | null;
  marksPercent: number | null;
  createdAt: string;
  interests: string[];
  preferredCities: string[];
  reportReady: boolean;
  riasecCode: string | null;
  topSuggestion: {
    consultantId: string;
    consultantName: string;
    consultantTitle: string;
    rating: number;
    activeStudents: number;
    matchPercent: number;
  } | null;
  allConsultantOptions: {
    consultantId: string;
    consultantName: string;
    matchPercent: number;
  }[];
}

interface PaginationInfo {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
}

interface AdminAssignmentQueueProps {
  onAssigned: () => void;
  refreshTrigger?: number;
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

export function AdminAssignmentQueue({
  onAssigned,
  refreshTrigger = 0,
}: AdminAssignmentQueueProps) {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [totalQueueCount, setTotalQueueCount] = useState(0);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    pageSize: 10,
    totalCount: 0,
    totalPages: 1,
    hasPrev: false,
    hasNext: false,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Search & Filters
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<'all' | 'UG' | 'PG'>('all');
  const [streamFilter, setStreamFilter] = useState('all');
  const [reportStatusFilter, setReportStatusFilter] = useState<'all' | 'ready' | 'pending'>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Consultant selection & assignment state
  const [selectedConsultants, setSelectedConsultants] = useState<Record<string, string>>({});
  const [assigningStudentId, setAssigningStudentId] = useState<string | null>(null);
  const [assignFeedback, setAssignFeedback] = useState<string | null>(null);

  // View More modal
  const [viewMoreStudentId, setViewMoreStudentId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const triggerReload = useCallback(() => {
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let isCancelled = false;

    async function loadQueue() {
      try {
        const qs = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
          level: levelFilter,
          stream: streamFilter,
          reportStatus: reportStatusFilter,
        });
        if (debouncedSearch) {
          qs.set('search', debouncedSearch);
        }

        const res = await fetch(`/api/admin/assignments?${qs.toString()}`);
        const json = await res.json();
        if (isCancelled) return;

        if (!res.ok || !json.success) {
          setError(json.error || 'Failed to load assignment queue');
          setLoading(false);
          return;
        }

        const list: QueueItem[] = json.queue || [];
        setQueue(list);
        setTotalQueueCount(json.totalQueueCount ?? json.pagination?.totalCount ?? list.length);
        if (json.pagination) {
          setPagination(json.pagination);
        }

        setSelectedConsultants((prev) => {
          const next = { ...prev };
          for (const item of list) {
            if (!next[item.studentId] && item.topSuggestion) {
              next[item.studentId] = item.topSuggestion.consultantId;
            }
          }
          return next;
        });

        setError(null);
        setLoading(false);
      } catch {
        if (!isCancelled) {
          setError('Network error loading assignment queue.');
          setLoading(false);
        }
      }
    }

    void loadQueue();

    return () => {
      isCancelled = true;
    };
  }, [
    page,
    pageSize,
    debouncedSearch,
    levelFilter,
    streamFilter,
    reportStatusFilter,
    reloadTick,
    refreshTrigger,
  ]);

  const handleAssign = async (studentId: string, studentName: string) => {
    const consultantId = selectedConsultants[studentId];
    if (!consultantId) return;

    setAssigningStudentId(studentId);
    setAssignFeedback(null);

    try {
      const res = await fetch('/api/admin/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, consultantId }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setAssignFeedback(`Assigned consultant to ${studentName}.`);
        triggerReload();
        onAssigned();
      } else {
        setAssignFeedback(json.error || 'Failed to assign consultant.');
      }
    } catch {
      setAssignFeedback('Network error assigning consultant.');
    } finally {
      setAssigningStudentId(null);
    }
  };

  const hasActiveFilters =
    searchInput.trim() !== '' ||
    levelFilter !== 'all' ||
    streamFilter !== 'all' ||
    reportStatusFilter !== 'all';

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setLevelFilter('all');
    setStreamFilter('all');
    setReportStatusFilter('all');
    setPage(1);
  };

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
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-zinc-950">
            Student Mentor Assignment Queue ({totalQueueCount})
          </h2>
          <p className="text-xs text-zinc-500">
            Paid students awaiting dedicated consultant assignment. Powered by 4-vector matching.
          </p>
        </div>

        <button
          type="button"
          onClick={triggerReload}
          disabled={loading}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Search & Filters Toolbar */}
      <div className="rounded-3xl border border-zinc-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search queue by student name, phone, stream, interests, or city..."
              aria-label="Search assignment queue"
              className="w-full rounded-full border border-zinc-200 bg-zinc-50/50 pl-10 pr-4 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:bg-white focus:outline-hidden"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={levelFilter}
              onChange={(e) => {
                setLevelFilter(e.target.value as 'all' | 'UG' | 'PG');
                setPage(1);
              }}
              aria-label="Filter queue by academic level"
              className="rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800"
            >
              <option value="all">All Levels</option>
              <option value="UG">UG</option>
              <option value="PG">PG</option>
            </select>

            <select
              value={streamFilter}
              onChange={(e) => {
                setStreamFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter queue by stream"
              className="rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800"
            >
              <option value="all">All Streams</option>
              <option value="Science PCM">Science PCM</option>
              <option value="Science PCB">Science PCB</option>
              <option value="PCM + CS">PCM + CS</option>
              <option value="PCB + CS">PCB + CS</option>
              <option value="Commerce">Commerce</option>
              <option value="Arts/Humanities">Arts/Humanities</option>
              <option value="Other">Other</option>
            </select>

            <select
              value={reportStatusFilter}
              onChange={(e) => {
                setReportStatusFilter(e.target.value as 'all' | 'ready' | 'pending');
                setPage(1);
              }}
              aria-label="Filter queue by report readiness"
              className="rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800"
            >
              <option value="all">All Report Statuses</option>
              <option value="ready">Report Ready</option>
              <option value="pending">Test Pending</option>
            </select>

            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Queue rows per page"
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
              className="text-indigo-500 hover:text-indigo-800 font-bold"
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
            onClick={triggerReload}
            className="rounded-full bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* Table / Cards */}
      {!error && (
        <div className="rounded-3xl border border-zinc-200 bg-white shadow-xs overflow-hidden">
          {loading && queue.length === 0 ? (
            <div className="py-14 text-center space-y-3">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent mx-auto" />
              <p className="text-xs font-semibold text-zinc-500">
                Loading assignment queue...
              </p>
            </div>
          ) : queue.length === 0 ? (
            <div className="p-12 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto mb-2" />
              <p className="text-xs font-semibold text-zinc-700">
                {hasActiveFilters
                  ? 'No unassigned students match your search or filters.'
                  : 'No students waiting in assignment queue.'}
              </p>
              <p className="text-[11px] text-zinc-400 mt-1">
                {hasActiveFilters
                  ? 'Try adjusting or clearing filters above.'
                  : 'All paid students currently have mentors assigned.'}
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
                      <th className="py-2.5 px-3 font-bold">Academic &amp; Interests</th>
                      <th className="py-2.5 px-3 font-bold">Report Status</th>
                      <th className="py-2.5 px-3 font-bold">Smart Suggestion</th>
                      <th className="py-2.5 px-3 font-bold">Assign Consultant</th>
                      <th className="py-2.5 px-3 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {queue.map((item) => (
                      <tr key={item.studentId} className="hover:bg-zinc-50/70 transition-colors">
                        <td className="py-3.5 px-3">
                          <div className="font-bold text-zinc-950">{item.name}</div>
                          <div className="text-[11px] text-zinc-500 font-mono">{item.phone}</div>
                          <div className="text-[10px] text-zinc-400">
                            Joined {formatShortDate(item.createdAt)}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 space-y-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 uppercase">
                              {item.level}
                            </span>
                            <span className="font-medium text-zinc-800">
                              {item.level === 'PG'
                                ? item.pgDegree || 'PG Track'
                                : item.stream || 'Stream not set'}
                            </span>
                            {item.marksPercent != null && (
                              <span className="text-[11px] font-mono text-zinc-500">
                                ({item.marksPercent}%)
                              </span>
                            )}
                          </div>
                          {item.interests.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {item.interests.slice(0, 3).map((int, idx) => (
                                <span
                                  key={idx}
                                  className="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] text-zinc-700 font-medium"
                                >
                                  {int}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          {item.reportReady ? (
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" />
                                Report Ready
                              </span>
                              {item.riasecCode && (
                                <div className="text-[11px] font-mono text-zinc-600">
                                  RIASEC: {item.riasecCode}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                              <Clock className="h-3 w-3" />
                              Test Pending
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          {item.topSuggestion ? (
                            <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 px-3 py-2 space-y-0.5 max-w-[210px]">
                              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-indigo-900">
                                <span className="flex items-center gap-1 truncate">
                                  <Sparkles className="h-3 w-3 text-indigo-600 shrink-0" />
                                  <span className="truncate">{item.topSuggestion.consultantName}</span>
                                </span>
                                <span className="font-mono text-indigo-700 shrink-0">
                                  {item.topSuggestion.matchPercent}%
                                </span>
                              </div>
                              <div className="text-[10px] text-zinc-500">
                                Students: {item.topSuggestion.activeStudents} ·{' '}
                                {item.topSuggestion.rating} ★
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-zinc-400 italic">
                              No active consultants
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          <select
                            value={selectedConsultants[item.studentId] || ''}
                            onChange={(e) =>
                              setSelectedConsultants((prev) => ({
                                ...prev,
                                [item.studentId]: e.target.value,
                              }))
                            }
                            aria-label={`Select consultant for ${item.name}`}
                            className="w-full min-w-[175px] rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800"
                          >
                            {item.allConsultantOptions.length === 0 ? (
                              <option value="">No consultants available</option>
                            ) : (
                              item.allConsultantOptions.map((opt) => (
                                <option key={opt.consultantId} value={opt.consultantId}>
                                  {opt.consultantName} ({opt.matchPercent}% match)
                                </option>
                              ))
                            )}
                          </select>
                        </td>

                        <td className="py-3.5 px-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleAssign(item.studentId, item.name)}
                              disabled={
                                assigningStudentId === item.studentId ||
                                !selectedConsultants[item.studentId]
                              }
                              className="rounded-full bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50 transition-all"
                            >
                              {assigningStudentId === item.studentId ? 'Assigning...' : 'Assign'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setViewMoreStudentId(item.studentId)}
                              className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                              title="View student details"
                            >
                              <Eye className="h-3.5 w-3.5 text-indigo-600" />
                              <span>View</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-zinc-100">
                {queue.map((item) => (
                  <div key={item.studentId} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm text-zinc-950">{item.name}</div>
                        <div className="text-xs text-zinc-500 font-mono">{item.phone}</div>
                      </div>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700 uppercase">
                        {item.level}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600">
                      <span className="font-medium text-zinc-800">
                        {item.level === 'PG'
                          ? item.pgDegree || 'PG Track'
                          : item.stream || 'Stream not set'}
                      </span>
                      {item.reportReady ? (
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Report Ready{item.riasecCode ? ` · ${item.riasecCode}` : ''}
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          Test Pending
                        </span>
                      )}
                    </div>

                    {item.topSuggestion && (
                      <div className="rounded-2xl bg-indigo-50/60 border border-indigo-100 p-3 text-xs space-y-1">
                        <div className="flex items-center justify-between text-indigo-900 font-semibold">
                          <span className="flex items-center gap-1">
                            <Sparkles className="h-3 w-3 text-indigo-600" />
                            Smart Suggestion
                          </span>
                          <span className="font-mono text-indigo-700 font-bold">
                            {item.topSuggestion.matchPercent}% Match
                          </span>
                        </div>
                        <p className="text-zinc-800 font-bold">{item.topSuggestion.consultantName}</p>
                      </div>
                    )}

                    <select
                      value={selectedConsultants[item.studentId] || ''}
                      onChange={(e) =>
                        setSelectedConsultants((prev) => ({
                          ...prev,
                          [item.studentId]: e.target.value,
                        }))
                      }
                      aria-label={`Select consultant for ${item.name}`}
                      className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-800"
                    >
                      {item.allConsultantOptions.map((opt) => (
                        <option key={opt.consultantId} value={opt.consultantId}>
                          {opt.consultantName} ({opt.matchPercent}% match)
                        </option>
                      ))}
                    </select>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleAssign(item.studentId, item.name)}
                        disabled={
                          assigningStudentId === item.studentId ||
                          !selectedConsultants[item.studentId]
                        }
                        className="flex-1 rounded-full bg-indigo-600 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {assigningStudentId === item.studentId ? 'Assigning...' : 'Confirm Assignment'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMoreStudentId(item.studentId)}
                        className="inline-flex items-center justify-center gap-1 rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                      >
                        <Eye className="h-3.5 w-3.5 text-indigo-600" />
                        <span>View</span>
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
                  <strong className="text-zinc-950">{pagination.totalCount}</strong> queued students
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

      {/* View More Modal */}
      <AdminStudentDetailModal
        studentId={viewMoreStudentId}
        onClose={() => setViewMoreStudentId(null)}
        onAssigned={() => {
          triggerReload();
          onAssigned();
        }}
      />
    </div>
  );
}
