'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  Clock,
  UserCheck,
  LifeBuoy,
  CheckCircle2,
  AlertCircle,
  Send,
  Sparkles,
  MapPin,
} from 'lucide-react';
import { PhoneActionMenu } from './PhoneActionMenu';
import {
  ASSESSMENT_MODES,
  ASSESSMENT_MODE_LABELS,
  ASSESSMENT_SUPPORT_PLAYBOOK,
  LEAD_STAGES,
  LEAD_STAGE_META,
  SUPPORT_CATEGORIES,
  SUPPORT_CATEGORY_LABELS,
  AssessmentMode,
  LeadPriorityTier,
  LeadStage,
  SupportCategory,
  SupportLogStatus,
} from '@/lib/setter/setterSchema';

export interface SetterLeadItem {
  studentId: string;
  name: string;
  phone: string;
  place: string | null;
  registeringAs: string;
  dob: string | null;
  level: string | null;
  educationLevel: string | null;
  currentClass: number | null;
  plan: string;
  createdAt: string;
  academic: {
    board: string | null;
    stream: string | null;
    marksPercent: number | null;
    course: string | null;
    specialisation: string | null;
    interests: string[];
    preferredCities: string[];
  };
  priority: {
    tier: LeadPriorityTier;
    academicTier: LeadPriorityTier;
    isOverridden: boolean;
    score: number;
    isPlusTwo: boolean;
    isThirdYearCollege: boolean;
    badgeLabel: string;
    reason: string;
    educationSummary: string;
  };
  stage: LeadStage;
  stageLabel: string;
  tracking: {
    stage: LeadStage;
    priorityOverride: LeadPriorityTier | null;
    lastContactedAt: string | null;
    nextFollowUpAt: string | null;
    notes: string | null;
    updatedAt: string;
  } | null;
  testProgress: {
    status: 'completed' | 'in_progress' | 'abandoned' | 'not_started';
    sessionId: string | null;
    currentSection: string | null;
    currentSectionName: string | null;
    answeredCount: number;
    totalExpectedQuestions: number;
    progressPct: number;
    reportReady: boolean;
    riasecCode: string | null;
    lastActiveAt: string | null;
  };
  assessmentSchedule: {
    id: string;
    scheduledAt: string;
    mode: AssessmentMode;
    status: string;
    meetingOrSupportLink: string | null;
    notes: string | null;
  } | null;
  assignedConsultant: {
    consultantId: string;
    name: string;
    title: string;
  } | null;
  consultantSession: {
    id: string;
    consultantId: string;
    consultantName: string;
    scheduledAt: string;
    durationMinutes: number;
    status: string;
    joinLink: string | null;
  } | null;
  consultantOptions: {
    consultantId: string;
    name: string;
    title: string;
    rating: number;
    studentCount: number;
    matchPercent: number;
  }[];
  support: {
    needsSupport: boolean;
    openCount: number;
    totalLogsCount: number;
    latestLog: {
      id: string;
      category: string;
      status: string;
      summary: string;
      createdAt: string;
    } | null;
  };
}

interface BookingSlotOption {
  scheduledAtIso: string;
  dateString: string;
  timeIst: string;
}

export function formatIst(iso: string | null | undefined): string {
  if (!iso) return '—';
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

function toIstDateTimeLocalValue(iso?: string | null, fallbackHoursAhead = 24): string {
  const target = iso ? new Date(iso) : new Date(Date.now() + fallbackHoursAhead * 60 * 60 * 1000);
  if (Number.isNaN(target.getTime())) return '';
  // Format in Asia/Kolkata as YYYY-MM-DDTHH:mm
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(target);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === '24' ? '00' : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

function istDateTimeLocalToIso(localStr: string): string {
  // Append +05:30 explicitly so setter input is always interpreted in IST
  return new Date(`${localStr}:00+05:30`).toISOString();
}

export function LeadDetailStageModal({
  lead,
  onClose,
  onSaved,
}: {
  lead: SetterLeadItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [stage, setStage] = useState<LeadStage>(lead.stage);
  const [priorityOverride, setPriorityOverride] = useState<LeadPriorityTier | 'auto'>(
    lead.tracking?.priorityOverride ?? 'auto'
  );
  const [nextFollowUpLocal, setNextFollowUpLocal] = useState(
    lead.tracking?.nextFollowUpAt ? toIstDateTimeLocalValue(lead.tracking.nextFollowUpAt) : ''
  );
  const [markContacted, setMarkContacted] = useState(false);
  const [notes, setNotes] = useState(lead.tracking?.notes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/setter/leads/${lead.studentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stage,
          priorityOverride: priorityOverride === 'auto' ? null : priorityOverride,
          nextFollowUpAt: nextFollowUpLocal ? istDateTimeLocalToIso(nextFollowUpLocal) : null,
          markContacted,
          notes: notes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to save lead updates');
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError('Network error saving lead updates.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Lead Details & Stage Management"
    >
      <div className="w-full max-w-xl rounded-3xl border border-zinc-200 bg-white p-6 shadow-xl space-y-5 my-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              Lead Management
            </div>
            <h2 className="text-lg font-extrabold text-zinc-950 mt-0.5">{lead.name}</h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 mt-1">
              <PhoneActionMenu
                phone={lead.phone}
                studentName={lead.name}
                classLabel={lead.priority.educationSummary}
                compact
              />
              {lead.place && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {lead.place}
                </span>
              )}
              <span className="capitalize">Registered as: {lead.registeringAs}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-zinc-500 hover:bg-zinc-100"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Academic & Priority Snapshot */}
        <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <div className="text-[10px] font-bold uppercase text-zinc-500">Academic Level</div>
            <div className="font-semibold text-zinc-900 mt-0.5">{lead.priority.educationSummary}</div>
            <div className="text-zinc-500 mt-0.5">
              {lead.academic.stream || lead.academic.course || 'Stream not set'} ·{' '}
              {lead.academic.marksPercent != null ? `${lead.academic.marksPercent}% marks` : 'Marks pending'}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase text-zinc-500">Auto Prioritization</div>
            <div className="font-semibold text-indigo-700 mt-0.5">{lead.priority.badgeLabel}</div>
            <div className="text-zinc-500 mt-0.5">{lead.priority.reason}</div>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">Current Lead Stage</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as LeadStage)}
                className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {LEAD_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {LEAD_STAGE_META[st].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">Priority Override</label>
              <select
                value={priorityOverride}
                onChange={(e) =>
                  setPriorityOverride(e.target.value as LeadPriorityTier | 'auto')
                }
                className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="auto">Automatic ({lead.priority.academicTier.toUpperCase()})</option>
                <option value="high">Force High Priority</option>
                <option value="medium">Force Medium Priority</option>
                <option value="standard">Force Standard Priority</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                Next Follow-up (IST)
              </label>
              <input
                type="datetime-local"
                value={nextFollowUpLocal}
                onChange={(e) => setNextFollowUpLocal(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <label className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-800 cursor-pointer">
              <input
                type="checkbox"
                checked={markContacted}
                onChange={(e) => setMarkContacted(e.target.checked)}
                className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Log contacted just now</span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">Setter Notes</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Capture student goals, parent call notes, objections, or follow-up details..."
              className="w-full rounded-2xl border border-zinc-200 bg-white px-3.5 py-2.5 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Lead Stage'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AssignConsultantScheduleModal({
  lead,
  onClose,
  onSaved,
}: {
  lead: SetterLeadItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const defaultConsultantId =
    lead.assignedConsultant?.consultantId || lead.consultantOptions[0]?.consultantId || '';
  const [consultantId, setConsultantId] = useState(defaultConsultantId);
  const [scheduledLocal, setScheduledLocal] = useState(toIstDateTimeLocalValue(null, 24));
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [joinLink, setJoinLink] = useState('');
  const [notes, setNotes] = useState('');
  const [slots, setSlots] = useState<BookingSlotOption[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!consultantId) {
      return;
    }
    let active = true;
    fetch(`/api/booking/slots?consultantId=${encodeURIComponent(consultantId)}`)
      .then((res) => res.json())
      .then((json) => {
        if (active && json?.success && Array.isArray(json.slots)) {
          setSlots(json.slots.slice(0, 8));
        } else if (active) {
          setSlots([]);
        }
      })
      .catch(() => {
        if (active) setSlots([]);
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [consultantId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consultantId) {
      setError('Please select a consultant.');
      return;
    }
    if (!scheduledLocal) {
      setError('Please pick a consultation date and time.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/setter/assign-consultant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: lead.studentId,
          consultantId,
          scheduledAt: istDateTimeLocalToIso(scheduledLocal),
          durationMinutes,
          joinLink: joinLink.trim() || null,
          notes: notes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Could not assign consultant and schedule session.');
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError('Network error while assigning consultant.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Assign Consultant & Schedule Session"
    >
      <div className="w-full max-w-xl rounded-3xl border border-zinc-200 bg-white p-6 shadow-xl space-y-5 my-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              Consultant Assignment & Booking
            </div>
            <h2 className="text-lg font-extrabold text-zinc-950 mt-0.5">{lead.name}</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              {lead.priority.educationSummary} · {lead.priority.badgeLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-zinc-500 hover:bg-zinc-100"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">
              Select Consultant (Recommended by Match Score)
            </label>
            <select
              value={consultantId}
              onChange={(e) => {
                setLoadingSlots(true);
                setConsultantId(e.target.value);
              }}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-xs font-semibold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {lead.consultantOptions.length === 0 && (
                <option value="">No active consultants available</option>
              )}
              {lead.consultantOptions.map((c) => (
                <option key={c.consultantId} value={c.consultantId}>
                  {c.name} — {c.matchPercent}% match · {c.studentCount} active students ({c.title})
                </option>
              ))}
            </select>
          </div>

          {/* Quick Open Slot Chips */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-zinc-700">Available Open Slots (Quick Fill)</span>
              {loadingSlots && <span className="text-[11px] text-zinc-400">Checking slots...</span>}
            </div>
            {consultantId && slots.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {slots.map((slot) => (
                  <button
                    key={slot.scheduledAtIso}
                    type="button"
                    onClick={() => setScheduledLocal(toIstDateTimeLocalValue(slot.scheduledAtIso))}
                    className="rounded-full border border-indigo-200 bg-indigo-50/70 px-3 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    {slot.dateString} · {slot.timeIst}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-zinc-500">
                Choose any custom date and time below in IST.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                Scheduled Date & Time (IST)
              </label>
              <input
                type="datetime-local"
                required
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                Duration
              </label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes (Standard)</option>
                <option value={60}>60 minutes</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">
              Meeting / Call Link (Optional)
            </label>
            <input
              type="text"
              value={joinLink}
              onChange={(e) => setJoinLink(e.target.value)}
              placeholder="https://meet.google.com/..."
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">
              Handover Notes for Consultant (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Parent priorities, budget context, or academic urgency..."
              className="w-full rounded-2xl border border-zinc-200 bg-white px-3.5 py-2 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !consultantId}
              className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>{saving ? 'Assigning...' : 'Assign & Schedule Session'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ScheduleAssessmentModal({
  lead,
  existingScheduleId,
  onClose,
  onSaved,
}: {
  lead: SetterLeadItem;
  existingScheduleId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [scheduledLocal, setScheduledLocal] = useState(
    toIstDateTimeLocalValue(lead.assessmentSchedule?.scheduledAt, 4)
  );
  const [mode, setMode] = useState<AssessmentMode>(
    lead.assessmentSchedule?.mode || 'guided'
  );
  const [link, setLink] = useState(lead.assessmentSchedule?.meetingOrSupportLink || '');
  const [notes, setNotes] = useState(lead.assessmentSchedule?.notes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduledLocal) {
      setError('Please select a date and time for the assessment.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/setter/assessments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scheduleId: existingScheduleId || undefined,
          studentId: lead.studentId,
          scheduledAt: istDateTimeLocalToIso(scheduledLocal),
          mode,
          meetingOrSupportLink: link.trim() || null,
          notes: notes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to schedule assessment.');
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError('Network error scheduling assessment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Schedule Student Assessment"
    >
      <div className="w-full max-w-lg rounded-3xl border border-zinc-200 bg-white p-6 shadow-xl space-y-5 my-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              Assessment Scheduling
            </div>
            <h2 className="text-lg font-extrabold text-zinc-950 mt-0.5">{lead.name}</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              {lead.priority.educationSummary} · Current Test Status:{' '}
              <span className="font-semibold text-zinc-800">{lead.testProgress.status.replace('_', ' ')}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-zinc-500 hover:bg-zinc-100"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                Assessment Date & Time (IST)
              </label>
              <input
                type="datetime-local"
                required
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                Assessment Mode
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as AssessmentMode)}
                className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {ASSESSMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {ASSESSMENT_MODE_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">
              Guidance / Call Link (Optional)
            </label>
            <input
              type="text"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://meet.google.com/... or support call note"
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">
              Prep Instructions for Student (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Keep 35 uninterrupted minutes and scratch paper ready for Aptitude..."
              className="w-full rounded-2xl border border-zinc-200 bg-white px-3.5 py-2 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>{saving ? 'Scheduling...' : 'Confirm Assessment Schedule'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface LeadDetailSection {
  order: number;
  section: string;
  name: string;
  isTimed: boolean;
  durationMin: number;
  expectedQuestions: number;
  answeredQuestions: number;
  status: 'completed' | 'in_progress' | 'expired' | 'not_started';
}

interface SupportLogEntry {
  id: string;
  setterName: string | null;
  category: string;
  status: SupportLogStatus;
  summary: string;
  actionTaken: string | null;
  createdAt: string;
}

export function AssessmentSupportPanel({
  studentId,
  leadName,
  onUpdated,
  onClose,
}: {
  studentId: string;
  leadName: string;
  onUpdated: () => void;
  onClose?: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [sections, setSections] = useState<LeadDetailSection[]>([]);
  const [currentSection, setCurrentSection] = useState<string>('interests');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [supportLogs, setSupportLogs] = useState<SupportLogEntry[]>([]);
  const [educationSummary, setEducationSummary] = useState('');

  const [category, setCategory] = useState<SupportCategory>('section_guidance');
  const [status, setStatus] = useState<SupportLogStatus>('in_progress');
  const [summary, setSummary] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [sendTip, setSendTip] = useState(true);
  const [guidanceMsg, setGuidanceMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = React.useCallback(() => {
    fetch(`/api/setter/leads/${studentId}`)
      .then((res) => res.json())
      .then((json) => {
        if (json?.success) {
          setSections(json.testProgress?.sections || []);
          const curSec = json.testProgress?.currentSection || 'interests';
          setCurrentSection(curSec);
          setSessionId(json.testProgress?.sessionId || null);
          setSupportLogs(json.supportLogs || []);
          setEducationSummary(json.priority?.educationSummary || '');
          const pb = ASSESSMENT_SUPPORT_PLAYBOOK[curSec] || ASSESSMENT_SUPPORT_PLAYBOOK.interests;
          setGuidanceMsg((prev) => prev || pb.studentPrompt);
        }
      })
      .catch(() => setError('Failed to load assessment progress.'))
      .finally(() => setLoading(false));
  }, [studentId]);

  useEffect(() => {
    let active = true;
    fetch(`/api/setter/leads/${studentId}`)
      .then((res) => res.json())
      .then((json) => {
        if (!active || !json?.success) return;
        setSections(json.testProgress?.sections || []);
        const curSec = json.testProgress?.currentSection || 'interests';
        setCurrentSection(curSec);
        setSessionId(json.testProgress?.sessionId || null);
        setSupportLogs(json.supportLogs || []);
        setEducationSummary(json.priority?.educationSummary || '');
        const pb = ASSESSMENT_SUPPORT_PLAYBOOK[curSec] || ASSESSMENT_SUPPORT_PLAYBOOK.interests;
        setGuidanceMsg(pb.studentPrompt);
      })
      .catch(() => {
        if (active) setError('Failed to load assessment progress.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [studentId]);

  const playbook =
    ASSESSMENT_SUPPORT_PLAYBOOK[currentSection] || ASSESSMENT_SUPPORT_PLAYBOOK.interests;

  const handleCreateLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim()) {
      setError('Please enter a brief support summary.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch('/api/setter/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId,
          sessionId,
          category,
          status,
          summary: summary.trim(),
          actionTaken: actionTaken.trim() || null,
          sendGuidanceNotification: sendTip,
          guidanceMessageToStudent: sendTip ? guidanceMsg.trim() || summary.trim() : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Could not log assessment support.');
        return;
      }
      setSummary('');
      setActionTaken('');
      setFeedback(
        sendTip
          ? 'Support note saved and guidance tip sent directly to the student.'
          : 'Support note recorded.'
      );
      loadDetail();
      onUpdated();
    } catch {
      setError('Network error saving support log.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveLog = async (supportLogId: string) => {
    await fetch('/api/setter/support', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ supportLogId, status: 'resolved' }),
    });
    loadDetail();
    onUpdated();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-600">
            <LifeBuoy className="h-3.5 w-3.5" />
            <span>Assessment Support & Guidance</span>
          </div>
          <h3 className="text-lg font-extrabold text-zinc-950 mt-0.5">{leadName}</h3>
          {educationSummary && <p className="text-xs text-zinc-500">{educationSummary}</p>}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-zinc-500 hover:bg-zinc-100"
            aria-label="Close support panel"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {loading ? (
        <div className="py-8 text-center text-xs text-zinc-500">Loading section progress...</div>
      ) : (
        <>
          {/* Section Breakdown */}
          <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-zinc-800">
              <span>Live Assessment Progress</span>
              <span className="text-[11px] font-medium text-zinc-500">
                Active section: {playbook.title}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {sections.map((sec) => (
                <div
                  key={sec.section}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-semibold text-zinc-900">
                      {sec.order}. {sec.name}
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {sec.answeredQuestions}/{sec.expectedQuestions} answered
                      {sec.isTimed ? ` · Timed (${sec.durationMin}m)` : ' · Untimed'}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      sec.status === 'completed'
                        ? 'bg-emerald-50 text-emerald-700'
                        : sec.status === 'in_progress'
                          ? 'bg-indigo-50 text-indigo-700'
                          : sec.status === 'expired'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-zinc-100 text-zinc-500'
                    }`}
                  >
                    {sec.status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Guidance Playbook */}
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              <span>Setter Guidance Script · {playbook.title}</span>
            </div>
            <p className="text-[11px] font-semibold text-indigo-700">{playbook.timingNote}</p>
            <p className="text-xs text-zinc-700 leading-relaxed">{playbook.setterTip}</p>
          </div>

          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
          {feedback && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-800 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Support Check-in & Live Tip Form */}
          <form onSubmit={handleCreateLog} className="space-y-3 rounded-2xl border border-zinc-200 p-4 bg-white">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">Support Topic</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupportCategory)}
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-900"
                >
                  {SUPPORT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {SUPPORT_CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">Ticket Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as SupportLogStatus)}
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-900"
                >
                  <option value="open">Open · Needs Follow-up</option>
                  <option value="in_progress">Guiding Live / In Progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                What did the student need help with?
              </label>
              <input
                type="text"
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="e.g. Walked through Aptitude timer & checked internet stability"
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                Action Taken (Optional)
              </label>
              <input
                type="text"
                value={actionTaken}
                onChange={(e) => setActionTaken(e.target.value)}
                placeholder="e.g. Guided on Section 2 & scheduled check-in after completion"
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-900"
              />
            </div>

            <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
              <label className="flex items-center gap-2 text-xs font-bold text-zinc-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendTip}
                  onChange={(e) => setSendTip(e.target.checked)}
                  className="rounded border-zinc-300 text-indigo-600"
                />
                <span>Also send live guidance notification to student</span>
              </label>
              {sendTip && (
                <textarea
                  rows={2}
                  value={guidanceMsg}
                  onChange={(e) => setGuidanceMsg(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900"
                />
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{submitting ? 'Saving...' : 'Save Support & Guide Student'}</span>
              </button>
            </div>
          </form>

          {/* Past Support Logs */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-zinc-700">
              Recent Assistance History ({supportLogs.length})
            </div>
            {supportLogs.length === 0 ? (
              <p className="text-xs text-zinc-500 rounded-2xl border border-dashed border-zinc-200 p-4 text-center">
                No support interactions logged yet for this student.
              </p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {supportLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-2xl border border-zinc-200 bg-white p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-zinc-900">
                        {SUPPORT_CATEGORY_LABELS[log.category as SupportCategory] || log.category}
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            log.status === 'resolved'
                              ? 'bg-emerald-50 text-emerald-700'
                              : log.status === 'in_progress'
                                ? 'bg-indigo-50 text-indigo-700'
                                : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {log.status.replace('_', ' ')}
                        </span>
                        {log.status !== 'resolved' && (
                          <button
                            type="button"
                            onClick={() => handleResolveLog(log.id)}
                            className="rounded-full border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-50"
                          >
                            Resolve
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-zinc-700">{log.summary}</p>
                    {log.actionTaken && (
                      <p className="text-[11px] text-zinc-500">Action: {log.actionTaken}</p>
                    )}
                    <div className="text-[10px] text-zinc-400 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      <span>
                        {formatIst(log.createdAt)} IST · {log.setterName || 'Setter'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
