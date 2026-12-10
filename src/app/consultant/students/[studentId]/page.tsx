'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

interface MilestoneItem {
  id?: string;
  yearNumber?: number;
  stageLabel?: string | null;
  title: string;
  type: string;
  deadline: string;
  status?: string;
  description?: string | null;
  expectedOutcome?: string | null;
  estimatedCostBand?: string | null;
}
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Lock,
  Globe,
  Plus,
  Trash2,
  MessageSquare,
  Sparkles,
  Table as TableIcon,
  PieChart,
  Compass,
} from 'lucide-react';
import { ChatDrawer } from '@/components/chat/ChatDrawer';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { AcademicTermMarksSection } from '@/components/profile/UploadedMarklistsSection';
import { formatEducationSummary, MarklistMeta } from '@/lib/auth/signupSchema';
import {
  MILESTONE_TYPE_OPTIONS,
  MilestoneTypeValue,
  POST_DEGREE_TRACK_LABELS,
  PostDegreeTrack,
  STUDY_GEOGRAPHY_LABELS,
  StudyGeography,
  getPhaseLabelForYear,
  splitCommaTags,
} from '@/lib/roadmaps/careerPlanSchema';

interface Student360Data {
  student: {
    id: string;
    name: string;
    phone: string;
    dob: string | null;
    level: string | null;
    educationLevel?: string | null;
    currentClass?: number | null;
    plan: string;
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
  } | null;
  result: {
    id: string;
    riasecCode: string;
    radarScores: Record<string, number>;
    aptitudeScores: { logical: number; verbal: number; spatial: number; overall: number };
    personalitySpectrums: Record<string, number>;
    topValues: string[];
    completedAt: string;
  } | null;
  careerMatches: {
    id: string;
    cluster: string;
    title: string;
    fitPercent: number;
    reasons: string[];
    consultantStatus: 'pending' | 'accepted' | 'edited' | 'overridden';
    consultantNotes: string | null;
  }[];
  notes: {
    id: string;
    visibility: 'private' | 'shared';
    body: string;
    createdAt: string;
  }[];
  consultantPlanInput?: {
    id: string;
    targetCareer: string;
    backupCareer: string | null;
    studyGeography: StudyGeography;
    postDegreeTrack: PostDegreeTrack;
    targetExams: string[];
    skillGaps: string[];
    familyConstraints: string | null;
    consultantSummary: string | null;
    updatedAt: string;
  } | null;
  roadmap: {
    primary: {
      roadmapId: string | null;
      horizonYears?: number;
      title?: string | null;
      visionSummary?: string | null;
      isPublished: boolean;
      publishedAt: string | null;
      milestones: MilestoneItem[];
    };
    backup: {
      roadmapId: string | null;
      horizonYears?: number;
      title?: string | null;
      visionSummary?: string | null;
      isPublished: boolean;
      publishedAt: string | null;
      milestones: MilestoneItem[];
    };
  };
  session: {
    id: string;
    consultantId?: string;
    scheduledAt: string;
    durationMinutes: number;
    status: string;
    joinLink: string | null;
  } | null;
  consultant?: {
    id: string;
    userId: string;
    title: string;
  };
}

function Student360Content() {
  const router = useRouter();
  const params = useParams();
  const studentId = params?.studentId as string;

  const [data, setData] = useState<Student360Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Accessible Chart Table View Toggle
  const [viewChartsAsTable, setViewChartsAsTable] = useState(false);

  // Career Matches state
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);
  const [editNotes, setEditNotes] = useState('');
  const [savingMatch, setSavingMatch] = useState(false);

  // Notes state
  const [noteBody, setNoteBody] = useState('');
  const [noteVisibility, setNoteVisibility] = useState<'private' | 'shared'>('private');
  const [savingNote, setSavingNote] = useState(false);

  // 10-Year Career Plan Additional Details (Consultant Discovery)
  const [targetCareer, setTargetCareer] = useState('');
  const [backupCareer, setBackupCareer] = useState('');
  const [studyGeography, setStudyGeography] = useState<StudyGeography>('india');
  const [postDegreeTrack, setPostDegreeTrack] = useState<PostDegreeTrack>('job');
  const [targetExamsText, setTargetExamsText] = useState('');
  const [skillGapsText, setSkillGapsText] = useState('');
  const [familyConstraints, setFamilyConstraints] = useState('');
  const [consultantPlanSummary, setConsultantPlanSummary] = useState('');
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [planGenMessage, setPlanGenMessage] = useState<string | null>(null);
  const [planGenError, setPlanGenError] = useState<string | null>(null);

  // Roadmap Builder state
  const [roadmapPlanType, setRoadmapPlanType] = useState<'primary' | 'backup'>('primary');
  const [planTitle, setPlanTitle] = useState('');
  const [visionSummary, setVisionSummary] = useState('');
  const [milestones, setMilestones] = useState<MilestoneItem[]>([]);
  const [newYearNumber, setNewYearNumber] = useState<number>(1);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<MilestoneTypeValue>('exam');
  const [newDeadline, setNewDeadline] = useState('');
  const [newExpectedOutcome, setNewExpectedOutcome] = useState('');
  const [publishingRoadmap, setPublishingRoadmap] = useState(false);
  const [publishSuccess, setPublishSuccess] = useState<string | null>(null);

  // Chat Drawer state
  const [chatOpen, setChatOpen] = useState(false);

  const fetch360 = useCallback(() => {
    fetch(`/api/consultant/students/${studentId}`)
      .then((res) => {
        if (res.status === 401) {
          router.replace('/auth');
          return null;
        }
        if (res.status === 403) {
          setError('Access Denied: You are not assigned to this student.');
          setLoading(false);
          return null;
        }
        return res.json();
      })
      .then((resData) => {
        if (resData && resData.success) {
          setData(resData);
          const activeR =
            roadmapPlanType === 'primary'
              ? resData.roadmap?.primary
              : resData.roadmap?.backup;
          setMilestones((prev) =>
            prev.length > 0 ? prev : activeR?.milestones || []
          );
          setPlanTitle((prev) => prev || activeR?.title || '');
          setVisionSummary((prev) => prev || activeR?.visionSummary || '');

          const pi = resData.consultantPlanInput;
          if (pi) {
            setTargetCareer((prev) => prev || pi.targetCareer || '');
            setBackupCareer((prev) => prev || pi.backupCareer || '');
            setStudyGeography(pi.studyGeography || 'india');
            setPostDegreeTrack(pi.postDegreeTrack || 'job');
            setTargetExamsText((prev) => prev || (pi.targetExams || []).join(', '));
            setSkillGapsText((prev) => prev || (pi.skillGaps || []).join(', '));
            setFamilyConstraints((prev) => prev || pi.familyConstraints || '');
            setConsultantPlanSummary((prev) => prev || pi.consultantSummary || '');
          } else if (resData.careerMatches?.length > 0) {
            setTargetCareer((prev) => prev || resData.careerMatches[0]?.title || '');
            setBackupCareer((prev) => prev || resData.careerMatches[1]?.title || '');
          }
        } else if (resData?.error) {
          setError(resData.error);
        }
        setLoading(false);
      })
      .catch(() => {
        setError('Network error fetching Student 360 data.');
        setLoading(false);
      });
  }, [studentId, router, roadmapPlanType]);

  useEffect(() => {
    if (studentId) fetch360();
  }, [fetch360, studentId]);

  const handleSwitchRoadmapTab = (type: 'primary' | 'backup') => {
    setRoadmapPlanType(type);
    if (data) {
      const activeRoadmap = type === 'primary' ? data.roadmap.primary : data.roadmap.backup;
      setMilestones(activeRoadmap.milestones || []);
      setPlanTitle(activeRoadmap.title || '');
      setVisionSummary(activeRoadmap.visionSummary || '');
    }
  };

  // Handle Career Decision (Accept / Edit / Override)
  const handleUpdateMatch = async (
    matchId: string,
    consultantStatus: 'accepted' | 'edited' | 'overridden',
    consultantNotes?: string
  ) => {
    setSavingMatch(true);
    try {
      const res = await fetch(`/api/consultant/students/${studentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          matchId,
          consultantStatus,
          consultantNotes: consultantNotes || undefined,
        }),
      });
      if (res.ok) {
        setEditingMatchId(null);
        setEditNotes('');
        fetch360();
      }
    } finally {
      setSavingMatch(false);
    }
  };

  // Handle Adding Note
  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteBody.trim() || savingNote) return;
    setSavingNote(true);

    try {
      const res = await fetch(`/api/consultant/students/${studentId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visibility: noteVisibility,
          body: noteBody.trim(),
        }),
      });
      if (res.ok) {
        setNoteBody('');
        fetch360();
      }
    } finally {
      setSavingNote(false);
    }
  };

  // Handle Generate 10-Year Career Plan Draft from Consultant Additional Details
  const handleGenerateTenYearPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlanGenError(null);
    setPlanGenMessage(null);

    if (!targetCareer.trim()) {
      setPlanGenError('Please enter the primary target career.');
      return;
    }

    setGeneratingPlan(true);
    try {
      const res = await fetch(`/api/consultant/students/${studentId}/career-plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetCareer: targetCareer.trim(),
          backupCareer: backupCareer.trim() || null,
          studyGeography,
          postDegreeTrack,
          targetExams: splitCommaTags(targetExamsText),
          skillGaps: splitCommaTags(skillGapsText),
          familyConstraints: familyConstraints.trim() || null,
          consultantSummary: consultantPlanSummary.trim() || null,
          publish: false,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setPlanGenError(json.error || 'Failed to generate 10-year plan draft.');
        return;
      }

      const activeDraft = roadmapPlanType === 'primary' ? json.primary : json.backup;
      setMilestones(activeDraft.milestones || []);
      setPlanTitle(activeDraft.title || '');
      setVisionSummary(activeDraft.visionSummary || '');
      setPlanGenMessage(
        'Generated Year 1–10 Primary & Backup career plan drafts! Review below and publish when ready.'
      );
      fetch360();
    } catch {
      setPlanGenError('Network error while generating 10-year plan.');
    } finally {
      setGeneratingPlan(false);
    }
  };

  // Handle Roadmap Milestone Actions
  const handleAddMilestone = () => {
    if (!newTitle.trim() || !newDeadline.trim()) return;
    const yr = Math.min(10, Math.max(1, Number(newYearNumber) || 1));
    const newM: MilestoneItem = {
      id: `local-${Date.now()}`,
      yearNumber: yr,
      stageLabel: getPhaseLabelForYear(yr),
      type: newType,
      title: newTitle.trim(),
      expectedOutcome: newExpectedOutcome.trim() || null,
      deadline: newDeadline,
      status: 'pending',
    };
    setMilestones((prev) =>
      [...prev, newM].sort((a, b) => (a.yearNumber ?? 1) - (b.yearNumber ?? 1))
    );
    setNewTitle('');
    setNewDeadline('');
    setNewExpectedOutcome('');
  };

  const handleRemoveMilestone = (idx: number) => {
    setMilestones(milestones.filter((_, i) => i !== idx));
  };

  const handleSaveOrPublishRoadmap = async (publish: boolean) => {
    setPublishingRoadmap(true);
    setPublishSuccess(null);

    try {
      const res = await fetch(`/api/consultant/students/${studentId}/roadmap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planType: roadmapPlanType,
          publish,
          horizonYears: 10,
          title: planTitle.trim() || null,
          visionSummary: visionSummary.trim() || null,
          milestones: milestones.map((m) => ({
            yearNumber: m.yearNumber ?? 1,
            stageLabel: m.stageLabel || getPhaseLabelForYear(m.yearNumber ?? 1),
            type: m.type,
            title: m.title,
            description: m.description || null,
            expectedOutcome: m.expectedOutcome || null,
            estimatedCostBand: m.estimatedCostBand || null,
            deadline: m.deadline,
            status: m.status || 'pending',
          })),
        }),
      });

      if (res.ok) {
        setPublishSuccess(
          publish
            ? '10-Year Career Plan published to Student Dashboard & Report!'
            : '10-Year Career Plan draft saved.'
        );
        fetch360();
        setTimeout(() => setPublishSuccess(null), 3500);
      }
    } finally {
      setPublishingRoadmap(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
        <div className="text-center space-y-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent mx-auto" />
          <p className="text-xs font-semibold text-zinc-600">Loading Student 360 Diagnostic...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
        <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-6 text-center space-y-4 shadow-sm">
          <AlertCircle className="h-8 w-8 text-red-600 mx-auto" />
          <h2 className="text-base font-bold text-zinc-950">Student Access Restricted</h2>
          <p className="text-xs text-zinc-600 leading-relaxed">{error}</p>
          <Link
            href="/consultant/dashboard"
            className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-6 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Return to Dashboard</span>
          </Link>
        </div>
      </div>
    );
  }

  const student = data.student;
  const profile = data.profile;
  const result = data.result;
  const activeRoadmap =
    roadmapPlanType === 'primary' ? data.roadmap.primary : data.roadmap.backup;

  return (
    <div className="min-h-screen bg-zinc-50/70 pb-20">
      <OfflineBanner />

      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 h-16">
          <div className="flex items-center gap-3">
            <Link
              href="/consultant/dashboard"
              className="flex items-center gap-1.5 text-xs font-bold text-zinc-600 hover:text-zinc-950 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Dashboard</span>
            </Link>
            <span className="text-zinc-300">/</span>
            <span className="text-xs font-bold text-zinc-900">{student.name}</span>
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
              {student.level || 'UG'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 shadow-2xs"
            >
              <MessageSquare className="h-3.5 w-3.5 text-indigo-600" />
              <span>Chat</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Three-Pane Grid (Variant 2h) */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ========================================================
              LEFT PANE (4 Cols): Student Summary & Psychometric Charts
             ======================================================== */}
          <div className="lg:col-span-4 space-y-6">
            {/* Student Profile Card */}
            <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-lg font-extrabold text-zinc-950">{student.name}</h2>
                  <p className="text-xs text-zinc-500 font-mono mt-0.5">{student.phone}</p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                  Career Plan
                </span>
              </div>

              {/* Upcoming Session Badge */}
              {data.session && (
                <div className="rounded-2xl bg-indigo-50/80 border border-indigo-200/60 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                    <Calendar className="h-3.5 w-3.5 text-indigo-600" />
                    <span>Session: {new Date(data.session.scheduledAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} IST</span>
                  </div>
                </div>
              )}

              {/* Academic & Intake Summary */}
              {profile && (
                <div className="space-y-2 text-xs divide-y divide-zinc-100 pt-1">
                  <div className="flex justify-between py-1.5">
                    <span className="text-zinc-500">Education Stage</span>
                    <span className="font-semibold text-zinc-900">
                      {formatEducationSummary({
                        educationLevel: student.educationLevel,
                        currentClass: student.currentClass,
                        course: profile.pgDegree,
                        level: student.level,
                      }) || student.level || 'UG'}
                    </span>
                  </div>
                  {student.level === 'PG' ? (
                    <>
                      <div className="flex justify-between py-1.5">
                        <span className="text-zinc-500">UG Degree</span>
                        <span className="font-semibold text-zinc-900">
                          {profile.pgDegree || '—'}
                          {profile.pgSpecialisation ? ` (${profile.pgSpecialisation})` : ''}
                        </span>
                      </div>
                      <div className="flex justify-between py-1.5">
                        <span className="text-zinc-500">Marks / CGPA</span>
                        <span className="font-semibold text-zinc-900">
                          {profile.marksPercent != null
                            ? `${profile.marksPercent}%`
                            : profile.pgCgpaOrPercent || 'N/A'}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between py-1.5">
                        <span className="text-zinc-500">Board &amp; Stream</span>
                        <span className="font-semibold text-zinc-900">
                          {profile.board || '—'} · {profile.stream || '—'}
                        </span>
                      </div>
                      <div className="flex justify-between py-1.5">
                        <span className="text-zinc-500">Marks %</span>
                        <span className="font-semibold text-zinc-900">
                          {profile.marksPercent != null
                            ? `${profile.marksPercent}%`
                            : profile.pgCgpaOrPercent || 'N/A'}
                        </span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between py-1.5">
                    <span className="text-zinc-500">Annual Budget</span>
                    <span className="font-semibold text-zinc-900">{profile.budgetBand || '—'}</span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-zinc-500">Open to Relocating</span>
                    <span className="font-semibold text-zinc-900">{profile.relocate ? 'Yes' : 'No'}</span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-zinc-500">Loan Openness</span>
                    <span className="font-semibold text-zinc-900">{profile.loanOpenness ? 'Yes' : 'No'}</span>
                  </div>
                  <AcademicTermMarksSection
                    termMarksType={profile.termMarksType}
                    termMarks={profile.termMarks}
                    marklists={profile.marklists}
                    legacyMarklist={profile.marklist}
                    studentId={student.id}
                    showEmptyMarklistNotice
                  />
                </div>
              )}
            </div>

            {/* Diagnostic Psychometrics */}
            <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                    Psychometric Diagnostic
                  </div>
                  <h3 className="text-sm font-bold text-zinc-950">RIASEC & Aptitude Scores</h3>
                </div>

                {/* Accessible View as Table Toggle */}
                <button
                  type="button"
                  onClick={() => setViewChartsAsTable(!viewChartsAsTable)}
                  className="inline-flex items-center gap-1 rounded-full border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold text-zinc-600 hover:bg-zinc-50"
                  aria-label="Toggle chart accessible table representation"
                >
                  {viewChartsAsTable ? <PieChart className="h-3 w-3" /> : <TableIcon className="h-3 w-3" />}
                  <span>{viewChartsAsTable ? 'View Chart' : 'View Table'}</span>
                </button>
              </div>

              {result ? (
                viewChartsAsTable ? (
                  /* Accessible Table Representation */
                  <div className="space-y-4 text-xs">
                    <div>
                      <h4 className="font-bold text-zinc-900 mb-1">RIASEC Interest Profile ({result.riasecCode})</h4>
                      <table className="w-full text-left border border-zinc-200 rounded-xl overflow-hidden">
                        <tbody>
                          {Object.entries(result.radarScores).map(([letter, score]) => (
                            <tr key={letter} className="border-b border-zinc-100 last:border-0">
                              <td className="p-2 font-bold text-indigo-600">{letter}</td>
                              <td className="p-2 text-right font-mono">{score}%</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div>
                      <h4 className="font-bold text-zinc-900 mb-1">Aptitude Sub-Scores</h4>
                      <table className="w-full text-left border border-zinc-200 rounded-xl overflow-hidden">
                        <tbody>
                          <tr className="border-b border-zinc-100"><td className="p-2">Logical</td><td className="p-2 text-right font-mono">{result.aptitudeScores.logical}%</td></tr>
                          <tr className="border-b border-zinc-100"><td className="p-2">Verbal</td><td className="p-2 text-right font-mono">{result.aptitudeScores.verbal}%</td></tr>
                          <tr><td className="p-2">Spatial</td><td className="p-2 text-right font-mono">{result.aptitudeScores.spatial}%</td></tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  /* Visual Charts */
                  <div className="space-y-5">
                    {/* RIASEC Highlight */}
                    <div className="flex items-center justify-between p-3 rounded-2xl bg-indigo-50/60 border border-indigo-100">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Interest Code</span>
                        <div className="text-xl font-extrabold font-mono text-indigo-950">{result.riasecCode}</div>
                      </div>
                      <div className="text-right text-[11px] text-zinc-500 font-medium">
                        Top psychometric traits
                      </div>
                    </div>

                    {/* Aptitude Bars */}
                    <div className="space-y-2.5">
                      <div className="text-xs font-bold text-zinc-900">Aptitude Breakdown</div>
                      <div className="space-y-2">
                        <div>
                          <div className="flex justify-between text-[11px] text-zinc-600 mb-1">
                            <span>Logical Reasoning</span>
                            <span className="font-mono font-bold">{result.aptitudeScores.logical}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                            <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${result.aptitudeScores.logical}%` }} />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] text-zinc-600 mb-1">
                            <span>Verbal Ability</span>
                            <span className="font-mono font-bold">{result.aptitudeScores.verbal}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                            <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${result.aptitudeScores.verbal}%` }} />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] text-zinc-600 mb-1">
                            <span>Spatial Awareness</span>
                            <span className="font-mono font-bold">{result.aptitudeScores.spatial}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                            <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${result.aptitudeScores.spatial}%` }} />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Personality Neutral Spectrums */}
                    <div className="space-y-2.5 pt-2 border-t border-zinc-100">
                      <div className="text-xs font-bold text-zinc-900">Personality Spectrums (Neutral)</div>
                      <div className="space-y-3">
                        {Object.entries(result.personalitySpectrums).map(([spectrum, score]) => (
                          <div key={spectrum} className="space-y-1">
                            <div className="flex justify-between text-[10px] text-zinc-500 uppercase tracking-wider font-semibold">
                              <span>Low</span>
                              <span className="text-zinc-800">{spectrum} ({score})</span>
                              <span>High</span>
                            </div>
                            <div className="relative h-2 rounded-full bg-zinc-200">
                              <div
                                className="absolute top-0 bottom-0 w-3 -ml-1.5 rounded-full bg-indigo-600 border border-white shadow-xs"
                                style={{ left: `${score}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )
              ) : (
                <div className="py-8 text-center text-xs text-zinc-500">
                  Assessment results not yet available.
                </div>
              )}
            </div>
          </div>

          {/* ========================================================
              MIDDLE PANE (4 Cols): Engine Recommendations & Decisions
             ======================================================== */}
          <div className="lg:col-span-4 space-y-6">
            <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs space-y-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  Human-in-the-Loop
                </div>
                <h3 className="text-lg font-bold text-zinc-950">Engine Recommendations</h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Review matches computed by the engine. Accept, edit fit rationale, or override with customized advice.
                </p>
              </div>

              {data.careerMatches.length === 0 ? (
                <div className="py-12 text-center text-xs text-zinc-500">
                  No career matches generated yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {data.careerMatches.map((match) => {
                    const isAccepted = match.consultantStatus === 'accepted';
                    const isEdited = match.consultantStatus === 'edited';
                    const isOverridden = match.consultantStatus === 'overridden';

                    return (
                      <div
                        key={match.id}
                        className={`rounded-2xl border p-4 space-y-3 transition-all ${
                          isAccepted
                            ? 'border-emerald-300 bg-emerald-50/20'
                            : isOverridden
                            ? 'border-amber-300 bg-amber-50/20'
                            : isEdited
                            ? 'border-indigo-300 bg-indigo-50/20'
                            : 'border-zinc-200 bg-zinc-50/40'
                        }`}
                      >
                        {/* Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-500">
                              {match.cluster}
                            </span>
                            <h4 className="text-sm font-extrabold text-zinc-950">{match.title}</h4>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-mono font-bold text-indigo-700">
                              {match.fitPercent}% fit
                            </span>
                          </div>
                        </div>

                        {/* Engine Reasons */}
                        <div className="space-y-1">
                          {match.reasons.map((r, i) => (
                            <div key={i} className="text-xs text-zinc-600 flex items-center gap-1.5">
                              <span className="h-1 w-1 rounded-full bg-indigo-600 shrink-0" />
                              <span>{r}</span>
                            </div>
                          ))}
                        </div>

                        {/* Consultant Notes if present */}
                        {match.consultantNotes && (
                          <div className="rounded-xl bg-white border border-zinc-200 p-2 text-xs text-zinc-800 space-y-0.5">
                            <span className="text-[10px] font-bold text-indigo-700">Mentor Remarks:</span>
                            <p>{match.consultantNotes}</p>
                          </div>
                        )}

                        {/* Status Pill & Decision Action Buttons */}
                        <div className="pt-2 border-t border-zinc-200/60 flex items-center justify-between">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              isAccepted
                                ? 'bg-emerald-100 text-emerald-800'
                                : isOverridden
                                ? 'bg-amber-100 text-amber-800'
                                : isEdited
                                ? 'bg-indigo-100 text-indigo-800'
                                : 'bg-zinc-200 text-zinc-700'
                            }`}
                          >
                            {match.consultantStatus.toUpperCase()}
                          </span>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={savingMatch}
                              onClick={() => handleUpdateMatch(match.id, 'accepted')}
                              className={`rounded-full px-3 py-1 text-xs font-bold transition-all ${
                                isAccepted
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                              }`}
                            >
                              Accept
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setEditingMatchId(match.id);
                                setEditNotes(match.consultantNotes || '');
                              }}
                              className={`rounded-full px-3 py-1 text-xs font-bold transition-all ${
                                isEdited
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                              }`}
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              disabled={savingMatch}
                              onClick={() => handleUpdateMatch(match.id, 'overridden', 'Consultant advised alternate focus area')}
                              className={`rounded-full px-3 py-1 text-xs font-bold transition-all ${
                                isOverridden
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                              }`}
                            >
                              Override
                            </button>
                          </div>
                        </div>

                        {/* Inline Edit Form */}
                        {editingMatchId === match.id && (
                          <div className="mt-3 p-3 bg-white rounded-xl border border-indigo-200 space-y-2 animate-in fade-in">
                            <label className="text-[11px] font-bold text-zinc-700 block">
                              Add Personalized Guidance / Edit Notes:
                            </label>
                            <textarea
                              rows={2}
                              value={editNotes}
                              onChange={(e) => setEditNotes(e.target.value)}
                              placeholder="e.g. Focus on product design portfolio rather than standard design school exams..."
                              className="w-full rounded-xl border border-zinc-200 p-2 text-xs focus:outline-hidden focus:border-indigo-600"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingMatchId(null)}
                                className="px-3 py-1 text-xs text-zinc-500 hover:text-zinc-700"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={savingMatch}
                                onClick={() => handleUpdateMatch(match.id, 'edited', editNotes)}
                                className="rounded-full bg-indigo-600 px-4 py-1 text-xs font-bold text-white hover:bg-indigo-700"
                              >
                                Save Decision
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ========================================================
              RIGHT PANE (4 Cols): Notes & Action Roadmap Builder
             ======================================================== */}
          <div className="lg:col-span-4 space-y-6">
            {/* 1. Consultant Notes Section */}
            <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs space-y-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  Advisory Notes
                </div>
                <h3 className="text-base font-bold text-zinc-950">Student Session Notes</h3>
              </div>

              {/* Add Note Form */}
              <form onSubmit={handleSaveNote} className="space-y-3">
                <textarea
                  rows={3}
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  placeholder="Record insights, student strengths, parent concerns..."
                  className="w-full rounded-2xl border border-zinc-200 p-3 text-xs text-zinc-900 focus:outline-hidden focus:border-indigo-600"
                />

                <div className="flex items-center justify-between">
                  {/* Private vs Shared Toggle */}
                  <div className="flex items-center rounded-full bg-zinc-100 p-1 border border-zinc-200">
                    <button
                      type="button"
                      onClick={() => setNoteVisibility('private')}
                      className={`flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition-all ${
                        noteVisibility === 'private'
                          ? 'bg-white text-zinc-900 shadow-xs'
                          : 'text-zinc-500'
                      }`}
                    >
                      <Lock className="h-3 w-3" />
                      <span>Private</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setNoteVisibility('shared')}
                      className={`flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition-all ${
                        noteVisibility === 'shared'
                          ? 'bg-white text-indigo-700 shadow-xs'
                          : 'text-zinc-500'
                      }`}
                    >
                      <Globe className="h-3 w-3" />
                      <span>Shared</span>
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={!noteBody.trim() || savingNote}
                    className="rounded-full bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-40"
                  >
                    Save Note
                  </button>
                </div>
              </form>

              {/* Notes List */}
              <div className="divide-y divide-zinc-100 max-h-56 overflow-y-auto pt-2">
                {data.notes.length === 0 ? (
                  <p className="py-4 text-center text-xs text-zinc-400">No notes recorded yet.</p>
                ) : (
                  data.notes.map((n) => (
                    <div key={n.id} className="py-2.5 space-y-1">
                      <div className="flex items-center justify-between text-[10px]">
                        <span
                          className={`rounded-full px-2 py-0.5 font-bold ${
                            n.visibility === 'shared'
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'bg-zinc-100 text-zinc-600'
                          }`}
                        >
                          {n.visibility === 'shared' ? 'Shared with Student' : 'Private to Mentor'}
                        </span>
                        <span className="text-zinc-400 font-mono">
                          {new Date(n.createdAt).toLocaleDateString('en-IN', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-700 leading-relaxed">{n.body}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* 2. Consultant Additional Details -> 10-Year Plan Generator */}
            <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs space-y-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5" />
                  <span>10-Year Plan Discovery</span>
                </div>
                <h3 className="text-base font-bold text-zinc-950 mt-0.5">
                  Consultant Additional Details
                </h3>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Combines Student Report + Profile Intake + 1-on-1 Session Inputs into a Year 1–10 plan draft.
                </p>
              </div>

              <form onSubmit={handleGenerateTenYearPlan} className="space-y-2.5 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    Target Career Goal
                  </label>
                  <input
                    type="text"
                    value={targetCareer}
                    onChange={(e) => setTargetCareer(e.target.value)}
                    placeholder="e.g. Software & AI Engineer"
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-900 focus:border-indigo-600 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    Backup Career Option
                  </label>
                  <input
                    type="text"
                    value={backupCareer}
                    onChange={(e) => setBackupCareer(e.target.value)}
                    placeholder="e.g. Product Analytics / Data Science"
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-900 focus:border-indigo-600 outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                      Study Geography
                    </label>
                    <select
                      value={studyGeography}
                      onChange={(e) => setStudyGeography(e.target.value as StudyGeography)}
                      className="w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs text-zinc-800"
                    >
                      {Object.entries(STUDY_GEOGRAPHY_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                      Post-Degree Track
                    </label>
                    <select
                      value={postDegreeTrack}
                      onChange={(e) => setPostDegreeTrack(e.target.value as PostDegreeTrack)}
                      className="w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs text-zinc-800"
                    >
                      {Object.entries(POST_DEGREE_TRACK_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    Target Entrance Exams (comma separated)
                  </label>
                  <input
                    type="text"
                    value={targetExamsText}
                    onChange={(e) => setTargetExamsText(e.target.value)}
                    placeholder="e.g. JEE Main, CUET, KCET / GATE"
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-900 focus:border-indigo-600 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    Observed Skill / Subject Gaps (comma separated)
                  </label>
                  <input
                    type="text"
                    value={skillGapsText}
                    onChange={(e) => setSkillGapsText(e.target.value)}
                    placeholder="e.g. Quantitative Math, Coding Portfolio, English"
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-900 focus:border-indigo-600 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    Family / Relocation / Financial Notes
                  </label>
                  <input
                    type="text"
                    value={familyConstraints}
                    onChange={(e) => setFamilyConstraints(e.target.value)}
                    placeholder="e.g. Prefer South India + scholarship focus"
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-900 focus:border-indigo-600 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">
                    10-Year Strategy Summary for Report
                  </label>
                  <textarea
                    rows={2}
                    value={consultantPlanSummary}
                    onChange={(e) => setConsultantPlanSummary(e.target.value)}
                    placeholder="Summarize the student's 10-year progression strategy..."
                    className="w-full rounded-xl border border-zinc-200 p-2.5 text-xs text-zinc-900 focus:border-indigo-600 outline-none"
                  />
                </div>

                {planGenError && (
                  <p className="text-xs font-semibold text-red-600">{planGenError}</p>
                )}
                {planGenMessage && (
                  <p className="text-xs font-semibold text-emerald-700">{planGenMessage}</p>
                )}

                <button
                  type="submit"
                  disabled={generatingPlan}
                  className="w-full rounded-full bg-zinc-900 py-2.5 text-xs font-bold text-white hover:bg-black disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {generatingPlan ? 'Generating 10-Year Draft...' : 'Save & Generate 10-Year Plan Draft'}
                  </span>
                </button>
              </form>
            </div>

            {/* 3. Action 10-Year Roadmap Builder Section */}
            <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                    Execution Strategy
                  </div>
                  <h3 className="text-base font-bold text-zinc-950">10-Year Roadmap Builder</h3>
                </div>

                {/* Primary vs Backup Toggle */}
                <div className="flex items-center rounded-full bg-zinc-100 p-1 border border-zinc-200">
                  <button
                    type="button"
                    onClick={() => handleSwitchRoadmapTab('primary')}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition-all ${
                      roadmapPlanType === 'primary' ? 'bg-white text-indigo-700 shadow-xs' : 'text-zinc-500'
                    }`}
                  >
                    Primary
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchRoadmapTab('backup')}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition-all ${
                      roadmapPlanType === 'backup' ? 'bg-white text-indigo-700 shadow-xs' : 'text-zinc-500'
                    }`}
                  >
                    Backup
                  </button>
                </div>
              </div>

              {/* Status Header */}
              <div className="flex items-center justify-between p-3 rounded-2xl bg-zinc-50 text-xs">
                <span className="text-zinc-500">Publication Status:</span>
                <span
                  className={`font-bold ${
                    activeRoadmap.isPublished ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {activeRoadmap.isPublished ? 'Published to Student ✓' : 'Draft (Unpublished)'}
                </span>
              </div>

              {/* Plan Title & Vision */}
              <div className="space-y-2">
                <input
                  type="text"
                  value={planTitle}
                  onChange={(e) => setPlanTitle(e.target.value)}
                  placeholder="Plan Title (e.g. 10-Year Primary Career Plan: Software & AI)"
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-900 focus:border-indigo-600 outline-none"
                />
                <textarea
                  rows={2}
                  value={visionSummary}
                  onChange={(e) => setVisionSummary(e.target.value)}
                  placeholder="10-Year Vision Summary..."
                  className="w-full rounded-xl border border-zinc-200 p-2.5 text-xs text-zinc-800 focus:border-indigo-600 outline-none"
                />
              </div>

              {/* Milestones List */}
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {milestones.length === 0 ? (
                  <p className="py-6 text-center text-xs text-zinc-400">
                    Generate a 10-year draft above or add Year 1–10 milestones below.
                  </p>
                ) : (
                  milestones.map((m, idx) => (
                    <div
                      key={m.id || idx}
                      className="rounded-2xl border border-zinc-100 bg-zinc-50/60 p-3 flex items-start justify-between gap-2"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                            Year {m.yearNumber || 1}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                            {m.type}
                          </span>
                          <span className="text-[11px] font-mono text-zinc-500">
                            {m.deadline}
                          </span>
                        </div>
                        <h5 className="text-xs font-bold text-zinc-900">{m.title}</h5>
                        {m.expectedOutcome && (
                          <p className="text-[11px] text-zinc-600">Outcome: {m.expectedOutcome}</p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveMilestone(idx)}
                        className="text-zinc-400 hover:text-red-600 p-1 shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Add Milestone Form */}
              <div className="p-3 rounded-2xl border border-zinc-200 bg-zinc-50/40 space-y-2">
                <div className="text-[11px] font-bold text-zinc-700">Add / Customize Year Milestone:</div>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={newYearNumber}
                    onChange={(e) => setNewYearNumber(Number(e.target.value))}
                    className="rounded-xl border border-zinc-200 bg-white p-2 text-xs font-semibold text-zinc-700"
                  >
                    {Array.from({ length: 10 }, (_, idx) => idx + 1).map((yr) => (
                      <option key={yr} value={yr}>
                        Year {yr}
                      </option>
                    ))}
                  </select>

                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as MilestoneTypeValue)}
                    className="rounded-xl border border-zinc-200 bg-white p-2 text-xs font-semibold text-zinc-700"
                  >
                    {MILESTONE_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <input
                    type="date"
                    value={newDeadline}
                    onChange={(e) => setNewDeadline(e.target.value)}
                    className="rounded-xl border border-zinc-200 bg-white p-2 text-xs text-zinc-700"
                  />
                </div>

                <input
                  type="text"
                  value={newExpectedOutcome}
                  onChange={(e) => setNewExpectedOutcome(e.target.value)}
                  placeholder="Expected outcome (optional)"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-800"
                />

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Milestone title (e.g. Complete Year 3 Summer Internship)"
                    className="flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900"
                  />
                  <button
                    type="button"
                    onClick={handleAddMilestone}
                    className="rounded-xl bg-zinc-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-black"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Save Draft & Publish CTA Buttons */}
              {publishSuccess && (
                <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 p-2.5 text-xs text-emerald-800 border border-emerald-200 animate-in fade-in">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{publishSuccess}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={milestones.length === 0 || publishingRoadmap}
                  onClick={() => handleSaveOrPublishRoadmap(false)}
                  className="rounded-full border border-zinc-300 bg-white py-2.5 text-xs font-bold text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 transition-all"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={milestones.length === 0 || publishingRoadmap}
                  onClick={() => handleSaveOrPublishRoadmap(true)}
                  className="rounded-full bg-indigo-600 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-40 transition-all flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{publishingRoadmap ? 'Saving...' : 'Publish 10-Yr Plan'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Chat Drawer */}
      <ChatDrawer
        currentUserId={data.consultant?.userId || ''}
        studentId={student.id}
        consultantId={data.consultant?.id || data.session?.consultantId || ''}
        recipientName={student.name}
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
      />
    </div>
  );
}

function Student360Skeleton() {
  return (
    <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
        <span className="text-sm font-medium text-zinc-600">Loading student 360 diagnostic...</span>
      </div>
    </div>
  );
}

export default function Student360Page() {
  return (
    <Suspense fallback={<Student360Skeleton />}>
      <Student360Content />
    </Suspense>
  );
}
