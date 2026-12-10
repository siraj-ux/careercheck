'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Compass,
  Sparkles,
  Table as TableIcon,
  Calendar,
} from 'lucide-react';
import {
  POST_DEGREE_TRACK_LABELS,
  PostDegreeTrack,
  STUDY_GEOGRAPHY_LABELS,
  StudyGeography,
  getPhaseLabelForYear,
} from '@/lib/roadmaps/careerPlanSchema';

export interface TimelineMilestone {
  id: string;
  yearNumber?: number | null;
  stageLabel?: string | null;
  type: string;
  title: string;
  description?: string | null;
  expectedOutcome?: string | null;
  estimatedCostBand?: string | null;
  deadline: string;
  status: string;
}

export interface TimelinePlanMeta {
  title?: string | null;
  visionSummary?: string | null;
  horizonYears?: number | null;
}

export interface ConsultantPlanSummary {
  targetCareer?: string | null;
  backupCareer?: string | null;
  studyGeography?: string | null;
  postDegreeTrack?: string | null;
  targetExams?: string[];
  skillGaps?: string[];
  consultantSummary?: string | null;
}

interface TenYearCareerPlanTimelineProps {
  primary: TimelineMilestone[];
  backup: TimelineMilestone[];
  primaryMeta?: TimelinePlanMeta | null;
  backupMeta?: TimelinePlanMeta | null;
  consultantSummary?: ConsultantPlanSummary | null;
  allowStatusUpdate?: boolean;
  onMilestoneStatusChange?: (milestoneId: string, status: 'pending' | 'in_progress' | 'completed') => void;
  isPaid?: boolean;
  emptyUnlockHref?: string;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

export function TenYearCareerPlanTimeline({
  primary,
  backup,
  primaryMeta,
  backupMeta,
  consultantSummary,
  allowStatusUpdate = false,
  onMilestoneStatusChange,
  isPaid = true,
  emptyUnlockHref = '/pricing',
}: TenYearCareerPlanTimelineProps) {
  const [planTab, setPlanTab] = useState<'primary' | 'backup'>('primary');
  const [viewAsTable, setViewAsTable] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const milestones = planTab === 'primary' ? primary : backup;
  const activeMeta = planTab === 'primary' ? primaryMeta : backupMeta;
  const sortedMilestones = [...milestones].sort(
    (a, b) => (a.yearNumber ?? 1) - (b.yearNumber ?? 1)
  );
  const completedCount = sortedMilestones.filter((m) => m.status === 'completed').length;

  const handleStatusToggle = async (
    m: TimelineMilestone,
    nextStatus: 'pending' | 'in_progress' | 'completed'
  ) => {
    if (!allowStatusUpdate) return;
    setUpdatingId(m.id);
    try {
      const res = await fetch('/api/dashboard/roadmap-milestone', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ milestoneId: m.id, status: nextStatus }),
      });
      if (res.ok && onMilestoneStatusChange) {
        onMilestoneStatusChange(m.id, nextStatus);
      }
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="rounded-3xl border border-zinc-200/90 bg-white p-6 sm:p-7 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 flex items-center gap-1.5">
            <Compass className="h-3.5 w-3.5" />
            <span>10-Year Career Plan</span>
          </div>
          <h3 className="text-lg font-bold text-zinc-950 mt-0.5">
            {activeMeta?.title || 'Year 1–10 Strategy Roadmap'}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {sortedMilestones.length > 0 && (
            <button
              type="button"
              onClick={() => setViewAsTable(!viewAsTable)}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              {viewAsTable ? <Calendar className="h-3.5 w-3.5" /> : <TableIcon className="h-3.5 w-3.5" />}
              <span>{viewAsTable ? 'Timeline View' : 'View as Table'}</span>
            </button>
          )}

          <div className="flex items-center rounded-full bg-zinc-100 p-1 border border-zinc-200/60">
            <button
              type="button"
              onClick={() => setPlanTab('primary')}
              className={`rounded-full px-3.5 py-1 text-xs font-bold transition-all ${
                planTab === 'primary'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Primary Plan
            </button>
            <button
              type="button"
              onClick={() => setPlanTab('backup')}
              className={`rounded-full px-3.5 py-1 text-xs font-bold transition-all ${
                planTab === 'backup'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Backup Plan
            </button>
          </div>
        </div>
      </div>

      {/* Consultant Strategy & Vision Summary */}
      {(activeMeta?.visionSummary || consultantSummary?.targetCareer) && (
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-2 text-xs">
          {activeMeta?.visionSummary && (
            <p className="text-zinc-800 leading-relaxed font-medium">{activeMeta.visionSummary}</p>
          )}
          {consultantSummary && (
            <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
              {consultantSummary.targetCareer && (
                <span className="rounded-full bg-white border border-indigo-200 px-2.5 py-0.5 font-semibold text-indigo-800">
                  Target: {consultantSummary.targetCareer}
                </span>
              )}
              {consultantSummary.studyGeography && (
                <span className="rounded-full bg-white border border-zinc-200 px-2.5 py-0.5 font-medium text-zinc-700">
                  {STUDY_GEOGRAPHY_LABELS[consultantSummary.studyGeography as StudyGeography] ||
                    consultantSummary.studyGeography}
                </span>
              )}
              {consultantSummary.postDegreeTrack && (
                <span className="rounded-full bg-white border border-zinc-200 px-2.5 py-0.5 font-medium text-zinc-700">
                  {POST_DEGREE_TRACK_LABELS[consultantSummary.postDegreeTrack as PostDegreeTrack] ||
                    consultantSummary.postDegreeTrack}
                </span>
              )}
              {consultantSummary.targetExams && consultantSummary.targetExams.length > 0 && (
                <span className="rounded-full bg-white border border-zinc-200 px-2.5 py-0.5 font-medium text-zinc-700">
                  Exams: {consultantSummary.targetExams.join(', ')}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {sortedMilestones.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-200 p-8 text-center space-y-2">
          <div className="text-xs font-bold text-zinc-800">
            No published {planTab} 10-year career plan milestones yet.
          </div>
          <p className="text-xs text-zinc-600 max-w-sm mx-auto">
            {isPaid
              ? 'Your mentor will combine your test report, intake profile, and 1-on-1 discovery details to publish your 10-year plan.'
              : 'Your personalized 10-year career plan is unlocked with Career Plan.'}
          </p>
          {!isPaid && (
            <a
              href={emptyUnlockHref}
              className="inline-flex items-center gap-1.5 rounded-full bg-orange-500 px-5 py-2 text-xs font-bold text-white mt-2 hover:bg-orange-600"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Unlock Career Plan</span>
            </a>
          )}
        </div>
      ) : (
        <>
          {/* Progress indicator */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-zinc-600">
              <span>Plan Progress</span>
              <span className="font-mono font-semibold text-indigo-700">
                {completedCount}/{sortedMilestones.length} completed
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
              <div
                className="h-full bg-indigo-600 rounded-full transition-all"
                style={{
                  width: `${Math.round((completedCount / sortedMilestones.length) * 100)}%`,
                }}
              />
            </div>
          </div>

          {viewAsTable ? (
            <div className="overflow-x-auto rounded-2xl border border-zinc-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-700 font-bold">
                  <tr>
                    <th className="px-3 py-2.5">Year</th>
                    <th className="px-3 py-2.5">Phase / Milestone</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5">Target Date</th>
                    <th className="px-3 py-2.5">Expected Outcome</th>
                    <th className="px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {sortedMilestones.map((m) => (
                    <tr key={m.id} className="hover:bg-zinc-50/60">
                      <td className="px-3 py-2.5 font-mono font-bold text-indigo-700 whitespace-nowrap">
                        Year {m.yearNumber || 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-zinc-900">{m.title}</div>
                        {m.stageLabel && (
                          <div className="text-[11px] text-zinc-500">{m.stageLabel}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 uppercase text-[10px] font-bold text-zinc-600">
                        {m.type}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-zinc-600 whitespace-nowrap">
                        {formatShortDate(m.deadline)}
                      </td>
                      <td className="px-3 py-2.5 text-zinc-600">
                        {m.expectedOutcome || m.description || '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        {allowStatusUpdate ? (
                          <select
                            aria-label={`Status for ${m.title}`}
                            disabled={updatingId === m.id}
                            value={m.status}
                            onChange={(e) =>
                              handleStatusToggle(
                                m,
                                e.target.value as 'pending' | 'in_progress' | 'completed'
                              )
                            }
                            className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-semibold text-zinc-800"
                          >
                            <option value="pending">Pending</option>
                            <option value="in_progress">In Progress</option>
                            <option value="completed">Completed</option>
                          </select>
                        ) : (
                          <span className="capitalize font-semibold text-zinc-700">{m.status}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-4 relative before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-zinc-200">
              {sortedMilestones.map((m) => {
                const isDone = m.status === 'completed';
                const isInProgress = m.status === 'in_progress';
                const yr = m.yearNumber || 1;
                const stage = m.stageLabel || getPhaseLabelForYear(yr);

                return (
                  <div key={m.id} className="relative flex items-start gap-4 pl-1">
                    <div
                      className={`flex h-7 w-7 items-center justify-center rounded-full border-2 bg-white shrink-0 z-10 ${
                        isDone
                          ? 'border-emerald-600 text-emerald-600'
                          : isInProgress
                            ? 'border-indigo-600 text-indigo-600 ring-4 ring-indigo-50'
                            : 'border-zinc-300 text-zinc-400'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Circle className="h-3 w-3 fill-current" />
                      )}
                    </div>

                    <div className="w-full rounded-2xl border border-zinc-100 bg-zinc-50/50 p-4 space-y-2 hover:bg-white hover:border-zinc-200 transition-all">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-bold text-indigo-800">
                            Year {yr}
                          </span>
                          <span className="text-[11px] font-medium text-zinc-600">{stage}</span>
                          <span className="font-semibold text-[10px] uppercase tracking-wider text-indigo-600">
                            · {m.type}
                          </span>
                        </div>
                        <span className="font-mono text-zinc-600 text-[11px]">
                          {formatShortDate(m.deadline)}
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-zinc-950">{m.title}</h4>
                      {m.description && (
                        <p className="text-xs text-zinc-600 leading-relaxed">{m.description}</p>
                      )}
                      {(m.expectedOutcome || m.estimatedCostBand) && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-zinc-600">
                          {m.expectedOutcome && (
                            <span>
                              <strong className="text-zinc-800">Outcome:</strong> {m.expectedOutcome}
                            </span>
                          )}
                          {m.estimatedCostBand && (
                            <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700">
                              {m.estimatedCostBand}
                            </span>
                          )}
                        </div>
                      )}

                      {allowStatusUpdate && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {(
                            [
                              { val: 'pending', label: 'Pending' },
                              { val: 'in_progress', label: 'In Progress' },
                              { val: 'completed', label: 'Completed' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.val}
                              type="button"
                              disabled={updatingId === m.id}
                              onClick={() => handleStatusToggle(m, opt.val)}
                              className={`rounded-full px-2.5 py-1 text-[10px] font-bold border transition-all ${
                                m.status === opt.val
                                  ? opt.val === 'completed'
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-indigo-600 bg-indigo-600 text-white'
                                  : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
