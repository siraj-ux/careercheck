'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Users,
  Sparkles,
  Calendar,
  UserCheck,
  LifeBuoy,
  Search,
  RefreshCw,
  LogOut,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
  Table as TableIcon,
  LayoutGrid,
  MapPin,
  SlidersHorizontal,
} from 'lucide-react';
import { PhoneActionMenu } from '@/components/setter/PhoneActionMenu';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { BrandLogo } from '@/components/common/BrandLogo';
import {
  ASSESSMENT_MODE_LABELS,
  LEAD_STAGES,
  LEAD_STAGE_META,
  AssessmentMode,
  LeadPriorityTier,
  LeadStage,
} from '@/lib/setter/setterSchema';
import {
  AssessmentSupportPanel,
  AssignConsultantScheduleModal,
  LeadDetailStageModal,
  ScheduleAssessmentModal,
  SetterLeadItem,
  formatIst,
} from '@/components/setter/SetterActionModals';

interface SummaryMetrics {
  totalLeads: number;
  highPriorityCount: number;
  plusTwoCount: number;
  thirdYearUgCount: number;
  assessmentsScheduledCount: number;
  consultantSessionsScheduledCount: number;
  needsAssessmentSupportCount: number;
}

interface AssessmentScheduleRow {
  id: string;
  studentId: string;
  studentName: string;
  studentPhone: string;
  educationSummary: string;
  priorityTier: LeadPriorityTier;
  priorityBadge: string;
  scheduledAt: string;
  mode: AssessmentMode;
  status: string;
  meetingOrSupportLink: string | null;
  notes: string | null;
}

interface PaginationInfo {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
}

interface DashboardPayload {
  success: boolean;
  setterUser: {
    id: string;
    name: string | null;
    phone: string;
    role: string;
  };
  summary: SummaryMetrics;
  leads: SetterLeadItem[];
  assessmentSchedules: AssessmentScheduleRow[];
  supportQueue: SetterLeadItem[];
  pagination: PaginationInfo;
}

export default function SetterDashboardPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'leads' | 'assessments' | 'support'>('leads');

  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Filters & pagination
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'high' | 'medium' | 'standard'>('all');
  const [academicFocus, setAcademicFocus] = useState<
    'all' | 'plus2_and_ug3' | 'plus2' | 'ug3' | 'school' | 'ug'
  >('all');
  const [stageFilter, setStageFilter] = useState<'all' | LeadStage>('all');
  const [testStatusFilter, setTestStatusFilter] = useState<
    'all' | 'completed' | 'in_progress' | 'abandoned' | 'not_started'
  >('all');
  const [sortBy, setSortBy] = useState<'priority' | 'newest' | 'scheduled'>('priority');
  const [page, setPage] = useState(1);

  // Assessment schedules tab state
  const [scheduleViewMode, setScheduleViewMode] = useState<'cards' | 'table'>('cards');
  const [scheduleStatusFilter, setScheduleStatusFilter] = useState<string>('all');
  const [updatingScheduleId, setUpdatingScheduleId] = useState<string | null>(null);

  // Support tab selected student
  const [selectedSupportStudentId, setSelectedSupportStudentId] = useState<string | null>(null);

  // Action Modals
  const [stageModalLead, setStageModalLead] = useState<SetterLeadItem | null>(null);
  const [consultantModalLead, setConsultantModalLead] = useState<SetterLeadItem | null>(null);
  const [scheduleModalState, setScheduleModalState] = useState<{
    lead: SetterLeadItem;
    existingScheduleId?: string;
  } | null>(null);
  const [supportModalLead, setSupportModalLead] = useState<SetterLeadItem | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;

    const qs = new URLSearchParams({
      page: String(page),
      pageSize: '12',
      search: debouncedSearch,
      priority: priorityFilter,
      stage: stageFilter,
      academicFocus,
      testStatus: testStatusFilter,
      sortBy,
    });

    fetch(`/api/setter/dashboard?${qs.toString()}`)
      .then((res) => {
        if (!active) return null;
        if (res.status === 401) {
          router.replace('/auth?redirect=/setter');
          return null;
        }
        if (res.status === 403) {
          setError('Access restricted to verified Setter coordinators and administrators.');
          setLoading(false);
          return null;
        }
        return res.json();
      })
      .then((resJson) => {
        if (!active || !resJson) return;
        if (resJson.success) {
          setError(null);
          setData(resJson);
          setSelectedSupportStudentId((prev) =>
            prev || resJson.supportQueue?.[0]?.studentId || null
          );
        } else {
          setError(resJson.error || 'Failed to load setter workspace.');
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError('Network error loading Setter dashboard.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    page,
    debouncedSearch,
    priorityFilter,
    stageFilter,
    academicFocus,
    testStatusFilter,
    sortBy,
    reloadTick,
    router,
  ]);

  const refreshAll = useCallback(() => {
    setLoading(true);
    setReloadTick((prev) => prev + 1);
  }, []);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/auth');
  };

  const handleUpdateScheduleStatus = async (scheduleId: string, status: string) => {
    setUpdatingScheduleId(scheduleId);
    try {
      const res = await fetch('/api/setter/assessments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scheduleId, status }),
      });
      if (res.ok) refreshAll();
    } finally {
      setUpdatingScheduleId(null);
    }
  };

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setPriorityFilter('all');
    setAcademicFocus('all');
    setStageFilter('all');
    setTestStatusFilter('all');
    setSortBy('priority');
    setPage(1);
  };

  if (loading && !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
        <div className="text-center space-y-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent mx-auto" />
          <p className="text-xs font-semibold text-zinc-600">Loading Setter Workspace...</p>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
        <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-6 text-center space-y-4 shadow-sm">
          <AlertCircle className="h-8 w-8 text-red-600 mx-auto" />
          <h2 className="text-base font-bold text-zinc-950">Setter Access Required</h2>
          <p className="text-xs text-zinc-600">{error}</p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => router.replace('/auth')}
              className="rounded-full bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  const summary = data?.summary;
  const leads = data?.leads || [];
  const allSchedules = data?.assessmentSchedules || [];
  const filteredSchedules = allSchedules.filter((s) =>
    scheduleStatusFilter === 'all' ? true : s.status === scheduleStatusFilter
  );
  const supportQueue = data?.supportQueue || [];
  const activeSupportLead =
    supportQueue.find((l) => l.studentId === selectedSupportStudentId) || supportQueue[0] || null;

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 flex flex-col">
      <OfflineBanner />

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 h-16 gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" href="/" />
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-3 py-1 text-[11px] font-bold text-indigo-700">
              <Sparkles className="h-3 w-3" />
              <span>Setter Dashboard</span>
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {data?.setterUser && (
              <div className="hidden md:flex items-center gap-2 rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-700">
                <span>{data.setterUser.name || data.setterUser.phone}</span>
                <span className="text-[10px] uppercase font-bold text-indigo-600">
                  {data.setterUser.role}
                </span>
              </div>
            )}
            <NotificationBell />
            <button
              type="button"
              onClick={refreshAll}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
              title="Refresh workspace"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Title & Academic Prioritization Highlight */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-950 tracking-tight">
              Lead & Assessment Operations
            </h1>
            <p className="text-xs sm:text-sm text-zinc-600 mt-1">
              Track student leads, prioritize <strong>+2 (12th Std)</strong> and{' '}
              <strong>3rd-Year College</strong> students, schedule assessments, and assign consultants.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('leads');
                setAcademicFocus('plus2_and_ug3');
                setPriorityFilter('all');
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-all ${
                academicFocus === 'plus2_and_ug3'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Focus +2 & 3rd-Yr College ({(summary?.plusTwoCount ?? 0) + (summary?.thirdYearUgCount ?? 0)})</span>
            </button>
          </div>
        </div>

        {/* 5 KPI Summary Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="rounded-3xl border border-zinc-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-zinc-500">
              <span>Total Leads</span>
              <Users className="h-4 w-4 text-zinc-400" />
            </div>
            <div className="text-2xl font-extrabold text-zinc-950 mt-2">
              {summary?.totalLeads ?? 0}
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">Active student pipeline</div>
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveTab('leads');
              setPriorityFilter('high');
              setAcademicFocus('all');
              setPage(1);
            }}
            className="text-left rounded-3xl border border-indigo-200 bg-indigo-50/70 p-4 shadow-xs hover:bg-indigo-50 transition-colors"
          >
            <div className="flex items-center justify-between text-xs font-bold text-indigo-700">
              <span>High Priority</span>
              <Sparkles className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="text-2xl font-extrabold text-indigo-950 mt-2">
              {summary?.highPriorityCount ?? 0}
            </div>
            <div className="text-[11px] text-indigo-700 mt-0.5">
              {summary?.plusTwoCount ?? 0} in +2 · {summary?.thirdYearUgCount ?? 0} in 3rd-Yr UG
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('assessments')}
            className="text-left rounded-3xl border border-zinc-200 bg-white p-4 shadow-xs hover:border-indigo-200 transition-colors"
          >
            <div className="flex items-center justify-between text-xs font-bold text-zinc-500">
              <span>Assessments Scheduled</span>
              <Calendar className="h-4 w-4 text-indigo-500" />
            </div>
            <div className="text-2xl font-extrabold text-zinc-950 mt-2">
              {summary?.assessmentsScheduledCount ?? 0}
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">Upcoming guided / timed</div>
          </button>

          <div className="rounded-3xl border border-zinc-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-zinc-500">
              <span>Consultants Scheduled</span>
              <UserCheck className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-extrabold text-zinc-950 mt-2">
              {summary?.consultantSessionsScheduledCount ?? 0}
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">1-on-1 counseling booked</div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('support')}
            className="col-span-2 sm:col-span-1 text-left rounded-3xl border border-amber-200 bg-amber-50/60 p-4 shadow-xs hover:bg-amber-50 transition-colors"
          >
            <div className="flex items-center justify-between text-xs font-bold text-amber-800">
              <span>Assessment Support</span>
              <LifeBuoy className="h-4 w-4 text-amber-600" />
            </div>
            <div className="text-2xl font-extrabold text-amber-950 mt-2">
              {summary?.needsAssessmentSupportCount ?? 0}
            </div>
            <div className="text-[11px] text-amber-800 mt-0.5">Need check-in / test help</div>
          </button>
        </div>

        {/* Workspace Tab Switcher */}
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('leads')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all ${
              activeTab === 'leads'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>1. Lead Pipeline & Priority Queue</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('assessments')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all ${
              activeTab === 'assessments'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>2. Assessment Scheduling ({allSchedules.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('support')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all ${
              activeTab === 'support'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            <LifeBuoy className="h-3.5 w-3.5" />
            <span>3. Assessment Support Desk ({supportQueue.length})</span>
          </button>
        </div>

        {/* ============================================================
            TAB 1: LEAD MANAGEMENT, PRIORITIZATION & SCHEDULING ACTIONS
           ============================================================ */}
        {activeTab === 'leads' && (
          <section className="space-y-4">
            {/* Filters Toolbar */}
            <div className="rounded-3xl border border-zinc-200 bg-white p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all', label: 'All Academic Levels' },
                  { id: 'plus2_and_ug3', label: 'Priority Focus (+2 & 3rd-Yr College)' },
                  { id: 'plus2', label: '+2 (12th Standard)' },
                  { id: 'ug3', label: '3rd-Year College (UG Yr 3)' },
                  { id: 'school', label: 'All School' },
                  { id: 'ug', label: 'All College / UG' },
                ].map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => {
                      setAcademicFocus(chip.id as typeof academicFocus);
                      setPage(1);
                    }}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                      academicFocus === chip.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200/70'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                <div className="lg:col-span-2 relative">
                  <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search name, phone, city, stream..."
                    className="w-full rounded-full border border-zinc-200 bg-zinc-50/50 pl-9 pr-3.5 py-2 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <select
                  value={priorityFilter}
                  onChange={(e) => {
                    setPriorityFilter(e.target.value as typeof priorityFilter);
                    setPage(1);
                  }}
                  aria-label="Filter by priority"
                  className="rounded-full border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-800"
                >
                  <option value="all">All Priorities</option>
                  <option value="high">High (+2 & 3rd-Yr)</option>
                  <option value="medium">Medium Priority</option>
                  <option value="standard">Standard Priority</option>
                </select>

                <select
                  value={stageFilter}
                  onChange={(e) => {
                    setStageFilter(e.target.value as typeof stageFilter);
                    setPage(1);
                  }}
                  aria-label="Filter by lead stage"
                  className="rounded-full border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-800"
                >
                  <option value="all">All Lead Stages</option>
                  {LEAD_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {LEAD_STAGE_META[st].label}
                    </option>
                  ))}
                </select>

                <select
                  value={testStatusFilter}
                  onChange={(e) => {
                    setTestStatusFilter(e.target.value as typeof testStatusFilter);
                    setPage(1);
                  }}
                  aria-label="Filter by test status"
                  className="rounded-full border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-800"
                >
                  <option value="all">All Test Statuses</option>
                  <option value="not_started">Not Started</option>
                  <option value="in_progress">In Progress</option>
                  <option value="abandoned">Stopped / Abandoned</option>
                  <option value="completed">Completed</option>
                </select>

                <div className="flex items-center gap-1.5">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    aria-label="Sort leads"
                    className="flex-1 rounded-full border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-800"
                  >
                    <option value="priority">Sort: Priority First</option>
                    <option value="scheduled">Sort: Nearest Schedule</option>
                    <option value="newest">Sort: Newest Signups</option>
                  </select>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-full border border-zinc-200 p-2 text-zinc-600 hover:bg-zinc-50"
                    title="Reset filters"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {leads.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-zinc-300 bg-white p-10 text-center space-y-2">
                <Users className="h-8 w-8 text-zinc-400 mx-auto" />
                <h3 className="text-sm font-bold text-zinc-900">No leads match these filters</h3>
                <p className="text-xs text-zinc-500">Try clearing search terms or adjusting stage filters.</p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-2 rounded-full bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <>
                {/* Desktop Table View */}
                <div className="hidden lg:block rounded-3xl border border-zinc-200 bg-white shadow-xs overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[10px] uppercase tracking-wider text-zinc-500">
                        <th className="py-3 px-4 font-bold">Priority & Academic Level</th>
                        <th className="py-3 px-4 font-bold">Lead Details</th>
                        <th className="py-3 px-4 font-bold">Stage & Assessment</th>
                        <th className="py-3 px-4 font-bold">Assessment Slot</th>
                        <th className="py-3 px-4 font-bold">Consultant & Session</th>
                        <th className="py-3 px-4 font-bold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {leads.map((lead) => {
                        const stageMeta = LEAD_STAGE_META[lead.stage];
                        return (
                          <tr key={lead.studentId} className="hover:bg-zinc-50/60 align-top">
                            <td className="py-3.5 px-4 space-y-1.5 min-w-[190px]">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                                  lead.priority.tier === 'high'
                                    ? 'bg-indigo-600 text-white border-indigo-600'
                                    : lead.priority.tier === 'medium'
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                                }`}
                              >
                                {lead.priority.tier === 'high' && <Sparkles className="h-2.5 w-2.5" />}
                                <span>{lead.priority.badgeLabel}</span>
                              </span>
                              <div className="font-semibold text-zinc-900">
                                {lead.priority.educationSummary}
                              </div>
                              <div className="text-[11px] text-zinc-500">
                                {lead.academic.stream || lead.academic.course || 'Stream not specified'}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 space-y-1 min-w-[180px]">
                              <div className="font-bold text-zinc-950 flex items-center gap-1.5">
                                <span>{lead.name}</span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    lead.plan === 'paid'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-zinc-100 text-zinc-600'
                                  }`}
                                >
                                  {lead.plan}
                                </span>
                              </div>
                              <div className="text-[11px] text-zinc-600 flex items-center gap-1">
                                <PhoneActionMenu
                                  phone={lead.phone}
                                  studentName={lead.name}
                                  classLabel={lead.priority.educationSummary}
                                  compact
                                />
                              </div>
                              <div className="text-[11px] text-zinc-500 flex items-center gap-1">
                                <MapPin className="h-3 w-3 text-zinc-400" />
                                <span>
                                  {lead.place || 'City not set'} · {lead.registeringAs}
                                </span>
                              </div>
                            </td>

                            <td className="py-3.5 px-4 space-y-2 min-w-[190px]">
                              <span
                                className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${stageMeta.badgeClass}`}
                              >
                                {stageMeta.label}
                              </span>
                              <div className="space-y-1">
                                <div className="flex items-center justify-between text-[11px] text-zinc-600">
                                  <span>
                                    Test: <strong>{lead.testProgress.status.replace('_', ' ')}</strong>
                                  </span>
                                  <span>{lead.testProgress.progressPct}%</span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                                  <div
                                    className="h-full bg-indigo-600 rounded-full"
                                    style={{ width: `${lead.testProgress.progressPct}%` }}
                                  />
                                </div>
                                {lead.testProgress.currentSectionName && lead.testProgress.status !== 'completed' && (
                                  <div className="text-[10px] text-zinc-500">
                                    On {lead.testProgress.currentSectionName} ({lead.testProgress.answeredCount}/
                                    {lead.testProgress.totalExpectedQuestions})
                                  </div>
                                )}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 space-y-1 min-w-[175px]">
                              {lead.assessmentSchedule ? (
                                <>
                                  <div className="font-semibold text-zinc-900">
                                    {formatIst(lead.assessmentSchedule.scheduledAt)} IST
                                  </div>
                                  <div className="text-[11px] text-indigo-700 font-medium">
                                    {ASSESSMENT_MODE_LABELS[lead.assessmentSchedule.mode]}
                                  </div>
                                  <span className="inline-block rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold uppercase text-zinc-600">
                                    {lead.assessmentSchedule.status.replace('_', ' ')}
                                  </span>
                                </>
                              ) : (
                                <span className="text-[11px] text-zinc-400">Not scheduled</span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 space-y-1 min-w-[180px]">
                              {lead.assignedConsultant ? (
                                <>
                                  <div className="font-semibold text-zinc-900">
                                    {lead.assignedConsultant.name}
                                  </div>
                                  {lead.consultantSession ? (
                                    <div className="text-[11px] text-emerald-700 font-medium">
                                      {formatIst(lead.consultantSession.scheduledAt)} IST
                                    </div>
                                  ) : (
                                    <div className="text-[11px] text-amber-700">
                                      Assigned · date pending
                                    </div>
                                  )}
                                </>
                              ) : (
                                <span className="text-[11px] text-zinc-400">Unassigned</span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 text-right min-w-[230px]">
                              <div className="flex flex-wrap justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setStageModalLead(lead)}
                                  className="rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50"
                                >
                                  Stage / Notes
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setScheduleModalState({ lead })}
                                  className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                                >
                                  Schedule Test
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConsultantModalLead(lead)}
                                  className="rounded-full bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                                >
                                  Assign Consultant
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSupportModalLead(lead)}
                                  className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                                >
                                  Assist {lead.support.openCount > 0 ? `(${lead.support.openCount})` : ''}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card List View */}
                <div className="lg:hidden space-y-3">
                  {leads.map((lead) => {
                    const stageMeta = LEAD_STAGE_META[lead.stage];
                    return (
                      <div
                        key={lead.studentId}
                        className="rounded-3xl border border-zinc-200 bg-white p-4 shadow-xs space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold border mb-1.5 ${
                                lead.priority.tier === 'high'
                                  ? 'bg-indigo-600 text-white border-indigo-600'
                                  : lead.priority.tier === 'medium'
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                              }`}
                            >
                              {lead.priority.badgeLabel}
                            </span>
                            <h3 className="font-bold text-sm text-zinc-950">{lead.name}</h3>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-600 mt-1">
                              <PhoneActionMenu
                                phone={lead.phone}
                                studentName={lead.name}
                                classLabel={lead.priority.educationSummary}
                                compact
                              />
                              <span>· {lead.priority.educationSummary}</span>
                            </div>
                          </div>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${stageMeta.badgeClass}`}
                          >
                            {stageMeta.label}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] bg-zinc-50 rounded-2xl p-3">
                          <div>
                            <div className="text-zinc-500">Assessment Slot</div>
                            <div className="font-semibold text-zinc-900">
                              {lead.assessmentSchedule
                                ? `${formatIst(lead.assessmentSchedule.scheduledAt)} IST`
                                : 'Not scheduled'}
                            </div>
                          </div>
                          <div>
                            <div className="text-zinc-500">Consultant</div>
                            <div className="font-semibold text-zinc-900">
                              {lead.assignedConsultant
                                ? `${lead.assignedConsultant.name}${
                                    lead.consultantSession
                                      ? ` (${formatIst(lead.consultantSession.scheduledAt)})`
                                      : ''
                                  }`
                                : 'Unassigned'}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setStageModalLead(lead)}
                            className="rounded-full border border-zinc-200 px-3 py-1.5 text-[11px] font-semibold text-zinc-700"
                          >
                            Stage / Details
                          </button>
                          <button
                            type="button"
                            onClick={() => setScheduleModalState({ lead })}
                            className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-[11px] font-semibold text-indigo-700"
                          >
                            Schedule Test
                          </button>
                          <button
                            type="button"
                            onClick={() => setConsultantModalLead(lead)}
                            className="rounded-full bg-indigo-600 px-3 py-1.5 text-[11px] font-semibold text-white"
                          >
                            Assign Consultant
                          </button>
                          <button
                            type="button"
                            onClick={() => setSupportModalLead(lead)}
                            className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-800"
                          >
                            Assist
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Pagination */}
                {data && (
                  <div className="flex items-center justify-between pt-2 text-xs text-zinc-600">
                    <span>
                      Showing page <strong>{data.pagination.page}</strong> of{' '}
                      <strong>{data.pagination.totalPages}</strong> ({data.pagination.totalCount} leads)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!data.pagination.hasPrev}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-zinc-50"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" /> Prev
                      </button>
                      <button
                        type="button"
                        disabled={!data.pagination.hasNext}
                        onClick={() => setPage((p) => p + 1)}
                        className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1.5 font-semibold disabled:opacity-40 hover:bg-zinc-50"
                      >
                        Next <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* ============================================================
            TAB 2: ASSESSMENT SCHEDULING
           ============================================================ */}
        {activeTab === 'assessments' && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-3xl border border-zinc-200 bg-white p-4 shadow-xs">
              <div>
                <h2 className="text-sm font-bold text-zinc-950">Scheduled Student Assessments</h2>
                <p className="text-xs text-zinc-500">
                  Manage assessment slots with specific dates, times, guidance links, and completion tracking.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={scheduleStatusFilter}
                  onChange={(e) => setScheduleStatusFilter(e.target.value)}
                  className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800"
                >
                  <option value="all">All Statuses</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="missed">Missed</option>
                  <option value="rescheduled">Rescheduled</option>
                </select>

                <button
                  type="button"
                  onClick={() =>
                    setScheduleViewMode((m) => (m === 'cards' ? 'table' : 'cards'))
                  }
                  className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                >
                  {scheduleViewMode === 'cards' ? (
                    <>
                      <TableIcon className="h-3.5 w-3.5" />
                      <span>View as Table</span>
                    </>
                  ) : (
                    <>
                      <LayoutGrid className="h-3.5 w-3.5" />
                      <span>View as Cards</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {filteredSchedules.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-zinc-300 bg-white p-10 text-center space-y-2">
                <Calendar className="h-8 w-8 text-zinc-400 mx-auto" />
                <h3 className="text-sm font-bold text-zinc-900">No assessment schedules yet</h3>
                <p className="text-xs text-zinc-500">
                  Go to the Lead Pipeline tab and click &ldquo;Schedule Test&rdquo; on any student to book a date and time.
                </p>
              </div>
            ) : scheduleViewMode === 'table' ? (
              <div className="rounded-3xl border border-zinc-200 bg-white shadow-xs overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[10px] uppercase tracking-wider text-zinc-500">
                      <th className="py-3 px-4 font-bold">Date & Time (IST)</th>
                      <th className="py-3 px-4 font-bold">Student & Priority</th>
                      <th className="py-3 px-4 font-bold">Mode</th>
                      <th className="py-3 px-4 font-bold">Status</th>
                      <th className="py-3 px-4 font-bold">Notes</th>
                      <th className="py-3 px-4 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {filteredSchedules.map((sch) => (
                      <tr key={sch.id} className="hover:bg-zinc-50/60">
                        <td className="py-3 px-4 font-semibold text-zinc-900">
                          {formatIst(sch.scheduledAt)} IST
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-zinc-950">{sch.studentName}</div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500 mt-0.5">
                            <PhoneActionMenu
                              phone={sch.studentPhone}
                              studentName={sch.studentName}
                              classLabel={sch.educationSummary}
                              compact
                            />
                            <span>· {sch.priorityBadge}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-zinc-700">
                          {ASSESSMENT_MODE_LABELS[sch.mode] || sch.mode}
                        </td>
                        <td className="py-3 px-4">
                          <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-zinc-700">
                            {sch.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-zinc-600 max-w-xs truncate">
                          {sch.notes || '—'}
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                          {sch.status === 'scheduled' && (
                            <button
                              type="button"
                              disabled={updatingScheduleId === sch.id}
                              onClick={() => handleUpdateScheduleStatus(sch.id, 'in_progress')}
                              className="rounded-full border border-indigo-200 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
                            >
                              Start
                            </button>
                          )}
                          {(sch.status === 'scheduled' || sch.status === 'in_progress') && (
                            <>
                              <button
                                type="button"
                                disabled={updatingScheduleId === sch.id}
                                onClick={() => handleUpdateScheduleStatus(sch.id, 'completed')}
                                className="rounded-full border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50"
                              >
                                Complete
                              </button>
                              <button
                                type="button"
                                disabled={updatingScheduleId === sch.id}
                                onClick={() => handleUpdateScheduleStatus(sch.id, 'missed')}
                                className="rounded-full border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                              >
                                Missed
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredSchedules.map((sch) => (
                  <div
                    key={sch.id}
                    className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-xs space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            sch.priorityTier === 'high'
                              ? 'bg-indigo-600 text-white'
                              : 'bg-zinc-100 text-zinc-700'
                          }`}
                        >
                          {sch.priorityBadge}
                        </span>
                        <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-zinc-700">
                          {sch.status.replace('_', ' ')}
                        </span>
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-zinc-950">{sch.studentName}</h3>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 mt-1">
                          <PhoneActionMenu
                            phone={sch.studentPhone}
                            studentName={sch.studentName}
                            classLabel={sch.educationSummary}
                            compact
                          />
                          <span>· {sch.educationSummary}</span>
                        </div>
                      </div>
                      <div className="rounded-2xl bg-indigo-50/70 border border-indigo-100 p-3 text-xs space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-indigo-900">
                          <Clock className="h-3.5 w-3.5 text-indigo-600" />
                          <span>{formatIst(sch.scheduledAt)} IST</span>
                        </div>
                        <div className="text-[11px] text-indigo-700">
                          {ASSESSMENT_MODE_LABELS[sch.mode] || sch.mode}
                        </div>
                      </div>
                      {sch.notes && <p className="text-xs text-zinc-600">{sch.notes}</p>}
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-zinc-100">
                      {sch.status === 'scheduled' && (
                        <button
                          type="button"
                          disabled={updatingScheduleId === sch.id}
                          onClick={() => handleUpdateScheduleStatus(sch.id, 'in_progress')}
                          className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          Mark In Progress
                        </button>
                      )}
                      {(sch.status === 'scheduled' || sch.status === 'in_progress') && (
                        <>
                          <button
                            type="button"
                            disabled={updatingScheduleId === sch.id}
                            onClick={() => handleUpdateScheduleStatus(sch.id, 'completed')}
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Completed
                          </button>
                          <button
                            type="button"
                            disabled={updatingScheduleId === sch.id}
                            onClick={() => handleUpdateScheduleStatus(sch.id, 'missed')}
                            className="rounded-full border border-rose-200 px-3 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            Missed
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ============================================================
            TAB 3: ASSESSMENT SUPPORT DESK
           ============================================================ */}
        {activeTab === 'support' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Queue */}
            <div className="lg:col-span-4 rounded-3xl border border-zinc-200 bg-white p-4 shadow-xs space-y-3">
              <div>
                <h2 className="text-sm font-bold text-zinc-950">Students Needing Assessment Guidance</h2>
                <p className="text-[11px] text-zinc-500">
                  Sorted by live test support urgency and +2 / 3rd-year academic priority.
                </p>
              </div>
              {supportQueue.length === 0 ? (
                <div className="py-8 text-center text-xs text-zinc-500">
                  All students have completed their assessments cleanly!
                </div>
              ) : (
                <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                  {supportQueue.map((item) => {
                    const isSelected = activeSupportLead?.studentId === item.studentId;
                    return (
                      <button
                        key={item.studentId}
                        type="button"
                        onClick={() => setSelectedSupportStudentId(item.studentId)}
                        className={`w-full text-left rounded-2xl border p-3 transition-all space-y-1 ${
                          isSelected
                            ? 'border-indigo-500 bg-indigo-50/70'
                            : 'border-zinc-200 bg-white hover:bg-zinc-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-xs text-zinc-950">{item.name}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              item.priority.tier === 'high'
                                ? 'bg-indigo-600 text-white'
                                : 'bg-zinc-100 text-zinc-600'
                            }`}
                          >
                            {item.priority.badgeLabel}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {item.priority.educationSummary} ·{' '}
                          {item.testProgress.status.replace('_', ' ')} ({item.testProgress.progressPct}%)
                        </div>
                        {item.support.openCount > 0 && (
                          <div className="text-[10px] font-bold text-amber-700">
                            {item.support.openCount} open support follow-up
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Support Desk Panel */}
            <div className="lg:col-span-8 rounded-3xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-xs">
              {activeSupportLead ? (
                <AssessmentSupportPanel
                  key={activeSupportLead.studentId}
                  studentId={activeSupportLead.studentId}
                  leadName={activeSupportLead.name}
                  onUpdated={refreshAll}
                />
              ) : (
                <div className="py-12 text-center text-xs text-zinc-500">
                  Select a student on the left to view section progress and provide assessment guidance.
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Modals */}
      {stageModalLead && (
        <LeadDetailStageModal
          lead={stageModalLead}
          onClose={() => setStageModalLead(null)}
          onSaved={refreshAll}
        />
      )}

      {consultantModalLead && (
        <AssignConsultantScheduleModal
          lead={consultantModalLead}
          onClose={() => setConsultantModalLead(null)}
          onSaved={refreshAll}
        />
      )}

      {scheduleModalState && (
        <ScheduleAssessmentModal
          lead={scheduleModalState.lead}
          existingScheduleId={scheduleModalState.existingScheduleId}
          onClose={() => setScheduleModalState(null)}
          onSaved={refreshAll}
        />
      )}

      {supportModalLead && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Student Assessment Support"
        >
          <div className="w-full max-w-2xl rounded-3xl border border-zinc-200 bg-white p-6 shadow-xl my-auto">
            <AssessmentSupportPanel
              studentId={supportModalLead.studentId}
              leadName={supportModalLead.name}
              onUpdated={refreshAll}
              onClose={() => setSupportModalLead(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
