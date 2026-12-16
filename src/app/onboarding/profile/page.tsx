'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  HelpCircle,
  ShieldCheck,
  MapPin,
  Edit3,
  Lock,
  Plus,
  Trash2,
  Upload,
  FileText,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  EducationLevel,
  MARKLIST_MAX_BYTES,
  MARKLIST_MAX_COUNT,
  MarklistMeta,
  RegisteringAs,
  SCHOOL_STANDARDS,
  TermMarkEntry,
  TermMarksType,
  UG_YEARS,
  buildDefaultTermMarks,
  computeTermMarksAverage,
  formatEducationSummary,
  formatTermMarksSummary,
  inferEffectiveEducationLevel,
  needsStudentIdentityPrompt,
  resolveAssessmentLevel,
} from '@/lib/auth/signupSchema';

type LevelType = 'UG' | 'PG';
type Step = 1 | 2 | 3 | 4;

const STEPS = [
  { id: 1, name: 'Academic Background', short: 'Academics' },
  { id: 2, name: 'Aspirations & City', short: 'Aspiration' },
  { id: 3, name: 'Budget & Finances', short: 'Budget' },
  { id: 4, name: 'Review & Confirm', short: 'Review' },
];

const WHY_WE_ASK: Record<Step, { title: string; explanation: string }> = {
  1: {
    title: 'Why we ask for academic background',
    explanation:
      'Helps us categorize colleges into realistic Safe, Target, and Reach tiers. If you are still studying before Class 12 or finishing your UG semesters, class-wise or semester/year-wise marks give a much fairer baseline—and marklist upload is completely optional.',
  },
  2: {
    title: 'Why we ask about interest & location',
    explanation:
      'Ensures your career match report and consultant recommendations highlight courses available in cities you are actually open to living in, with relocation factors accounted for.',
  },
  3: {
    title: 'Why we ask about budget',
    explanation:
      'We never suggest colleges with tuition beyond your realistic family budget (or loan preference). This keeps recommendations practical, grounded, and stress-free.',
  },
  4: {
    title: 'Why we ask you to review',
    explanation:
      'Verifying your preferences before beginning the assessment ensures your psychometric questions, course recommendations, and consultant matching align accurately with your profile.',
  },
};

const INTEREST_CHIPS = [
  'Design & Creative',
  'Software & AI',
  'Media & Journalism',
  'Medicine & Health',
  'Law & Public Policy',
  'Business & Management',
  'Economics & Finance',
  'Psychology & Humanities',
  'Engineering & Hardware',
];

const POPULAR_CITIES = [
  'Bangalore',
  'Mangalore',
  'Mysore',
  'Chennai',
  'Coimbatore',
  'Kochi',
  'Calicut',
  'Trivandrum',
  'Delhi-NCR',
  'Mumbai',
  'Pune',
  'Hyderabad',
  'Kolkata',
  'Ahmedabad',
];

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function ProfileIntakeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Step state (4 steps: Step 1 Academic Background -> Step 4 Review)
  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  // Academic track derived from `users` (`educationLevel` + `level`), with ?level only as unlinked fallback
  const [level, setLevel] = useState<LevelType>(() => {
    const urlLevel = searchParams.get('level');
    return urlLevel === 'UG' || urlLevel === 'PG' ? urlLevel : 'UG';
  });

  // Academic background state
  const [academicCompleted, setAcademicCompleted] = useState<boolean>(false);
  const [board, setBoard] = useState<string>('CBSE');
  const [stream, setStream] = useState<string>('Science PCM');
  const [marksPercent, setMarksPercent] = useState<number>(85);
  const [pgDegree, setPgDegree] = useState<string>('B.Tech');
  const [pgSpecialisation, setPgSpecialisation] = useState<string>('');
  const [pgGradYear, setPgGradYear] = useState<number>(2027);
  const [pgCgpaOrPercent, setPgCgpaOrPercent] = useState<string>('');

  // Class-wise / Semester-wise / Year-wise mark percentages
  const [termMarksType, setTermMarksType] = useState<TermMarksType>('class');
  const [termMarks, setTermMarks] = useState<TermMarkEntry[]>([
    { label: 'Class 9', percent: 80 },
    { label: 'Class 10', percent: 80 },
  ]);

  // Optional marklists upload state
  const [marklists, setMarklists] = useState<MarklistMeta[]>([]);
  const [pendingMarklistName, setPendingMarklistName] = useState('');
  const [stagedFiles, setStagedFiles] = useState<Array<{ file: File; marklistName: string }>>([]);
  const [uploadingMarklist, setUploadingMarklist] = useState(false);
  const [marklistError, setMarklistError] = useState<string | null>(null);

  // Step 2 & 3 state
  const [interests, setInterests] = useState<string[]>(['Design & Creative', 'Software & AI']);
  const [preferredCities, setPreferredCities] = useState<string[]>(['Bangalore', 'Kochi']);
  const [relocate, setRelocate] = useState<boolean>(true);

  const [budgetBand, setBudgetBand] = useState<string>('5-10L');
  const [budgetAmount, setBudgetAmount] = useState<number>(750000);
  const [loanOpenness, setLoanOpenness] = useState<boolean>(true);
  const [knowledgeLevel, setKnowledgeLevel] = useState<number>(3);

  const [accountSummary, setAccountSummary] = useState<{
    name?: string | null;
    registeringAs?: RegisteringAs | null;
    educationLevel?: EducationLevel | null;
    currentClass?: number | null;
    course?: string | null;
    place?: string | null;
    dob?: string | null;
    level?: LevelType | null;
  } | null>(null);

  useEffect(() => {
    fetch('/api/auth/session')
      .then((res) => res.json())
      .then((data) => {
        if (!data.success || !data.user) {
          router.replace('/auth?redirect=/onboarding/profile');
          return;
        }
        if (data.user.role === 'admin') {
          router.replace('/admin');
          return;
        }
        if (data.user.role === 'consultant') {
          router.replace('/consultant');
          return;
        }
        if (data.user.role === 'setter') {
          router.replace('/setter');
          return;
        }
        if (needsStudentIdentityPrompt(data.user)) {
          router.replace('/auth/consent?redirect=/onboarding/profile');
          return;
        }
      })
      .catch(() => {});

    fetch('/api/profile')
      .then((res) => {
        if (res.status === 401) {
          router.replace('/auth?redirect=/onboarding/profile');
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!data || !data.success) return;

        const u = data.user || {};
        const p = data.profile || null;
        const resolvedTrack: LevelType =
          u.educationLevel || u.level
            ? resolveAssessmentLevel({ educationLevel: u.educationLevel, level: u.level })
            : level;
        const effectiveEdu = inferEffectiveEducationLevel({
          educationLevel: u.educationLevel,
          level: resolvedTrack,
          currentClass: u.currentClass,
        });

        setLevel(resolvedTrack);
        setAccountSummary({
          name: u.name,
          registeringAs: u.registeringAs,
          educationLevel: effectiveEdu || u.educationLevel,
          currentClass: u.currentClass,
          course: p?.pgDegree ?? null,
          place: u.place,
          dob: u.dob,
          level: resolvedTrack,
        });

        // Respect current_class from users table: under 12th (<12) or UG 1st-3rd year (<4) cannot be completed
        const forcedIncompleteSchool =
          resolvedTrack === 'UG' && u.currentClass != null && u.currentClass < 12;
        const forcedIncompleteUg =
          resolvedTrack === 'PG' &&
          effectiveEdu === 'UG' &&
          u.currentClass != null &&
          u.currentClass < 4;

        const inferredCompleted =
          forcedIncompleteSchool || forcedIncompleteUg
            ? false
            : p?.academicCompleted !== null && p?.academicCompleted !== undefined
              ? Boolean(p.academicCompleted)
              : effectiveEdu === 'School'
                ? u.currentClass != null && u.currentClass >= 12
                : effectiveEdu === 'UG'
                  ? false
                  : resolvedTrack === 'PG';
        setAcademicCompleted(inferredCompleted);

        const defaultType: TermMarksType =
          p?.termMarksType || (resolvedTrack === 'UG' ? 'class' : 'semester');
        setTermMarksType(defaultType);

        if (p?.termMarks && Array.isArray(p.termMarks) && p.termMarks.length > 0) {
          setTermMarks(p.termMarks);
        } else {
          setTermMarks(
            buildDefaultTermMarks({
              educationLevel: effectiveEdu || u.educationLevel,
              currentClass: u.currentClass,
              level: resolvedTrack,
              termType: defaultType,
            })
          );
        }

        if (p?.board) setBoard(p.board);
        if (p?.stream) {
          setStream(p.stream);
        } else if (effectiveEdu === 'School' && u.currentClass != null && u.currentClass <= 10) {
          setStream('Undecided');
        }
        if (p?.marksPercent != null) setMarksPercent(p.marksPercent);

        if (p?.pgDegree) {
          setPgDegree(p.pgDegree);
        } else if (effectiveEdu === 'UG') {
          setPgDegree('B.Tech');
        }
        if (p?.pgSpecialisation) setPgSpecialisation(p.pgSpecialisation);
        if (p?.pgGradYear) {
          setPgGradYear(p.pgGradYear);
        } else if (effectiveEdu === 'UG' && u.currentClass) {
          const currentYr = new Date().getFullYear();
          const remaining = Math.max(0, 4 - Number(u.currentClass));
          setPgGradYear(currentYr + remaining);
        }
        if (p?.pgCgpaOrPercent) setPgCgpaOrPercent(p.pgCgpaOrPercent);
        if (Array.isArray(p?.marklists)) {
          setMarklists(p.marklists);
        } else if (p?.marklist) {
          setMarklists([
            {
              id: 'legacy',
              marklistName: p.marklist.marklistName || p.marklist.fileName,
              fileName: p.marklist.fileName,
              mimeType: p.marklist.mimeType || 'application/pdf',
              sizeBytes: p.marklist.sizeBytes || 0,
              uploadedAt: p.marklist.uploadedAt || '',
            },
          ]);
        }

        if (p?.interests?.length) setInterests(p.interests);
        if (p?.preferredCities?.length) setPreferredCities(p.preferredCities);
        if (p?.relocate !== undefined) setRelocate(p.relocate);
        if (p?.budgetBand) setBudgetBand(p.budgetBand);
        if (p?.budgetAmount) setBudgetAmount(p.budgetAmount);
        if (p?.loanOpenness !== undefined) setLoanOpenness(p.loanOpenness);
        if (p?.knowledgeLevel) setKnowledgeLevel(p.knowledgeLevel);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const termAverage = computeTermMarksAverage(termMarks);
  const usingTermMarks = !academicCompleted;
  const effectiveMarksPercent = usingTermMarks ? (termAverage ?? marksPercent) : marksPercent;

  const triggerAutosave = async () => {
    setSaveStatus('saving');
    const cleanTermMarks = usingTermMarks
      ? termMarks
          .map((t) => ({
            label: t.label.trim(),
            percent: Math.min(100, Math.max(0, Number(t.percent) || 0)),
          }))
          .filter((t) => t.label.length > 0)
      : undefined;

    try {
      await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level,
          academicCompleted,
          termMarksType: usingTermMarks
            ? level === 'UG'
              ? 'class'
              : termMarksType
            : undefined,
          termMarks: cleanTermMarks,
          board: level === 'UG' ? board : undefined,
          stream: level === 'UG' ? stream : undefined,
          marksPercent: effectiveMarksPercent,
          pgDegree: level === 'PG' ? pgDegree : undefined,
          pgSpecialisation: level === 'PG' ? pgSpecialisation : undefined,
          pgGradYear: level === 'PG' ? pgGradYear : undefined,
          pgCgpaOrPercent:
            level === 'PG'
              ? academicCompleted
                ? pgCgpaOrPercent
                : termAverage != null
                  ? `${termAverage}% avg (${(cleanTermMarks || []).length} ${
                      termMarksType === 'year' ? 'year(s)' : 'sem(s)'
                    })`
                  : pgCgpaOrPercent
              : undefined,
          interests,
          preferredCities,
          relocate,
          budgetBand,
          budgetAmount,
          loanOpenness,
          knowledgeLevel,
        }),
      });
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
    } catch {
      setSaveStatus('idle');
    }
  };

  const handleTermModeSwitch = (nextType: 'semester' | 'year') => {
    if (nextType === termMarksType) return;
    setTermMarksType(nextType);
    setTermMarks(
      buildDefaultTermMarks({
        educationLevel: accountSummary?.educationLevel,
        currentClass: accountSummary?.currentClass,
        level: 'PG',
        termType: nextType,
      })
    );
  };

  const handleAddTermRow = () => {
    if (termMarks.length >= 16) return;
    const existingLabels = new Set(termMarks.map((t) => t.label.trim().toLowerCase()));

    if (level === 'UG' || termMarksType === 'class') {
      const maxCls =
        accountSummary?.currentClass &&
        accountSummary.currentClass >= 1 &&
        accountSummary.currentClass <= 12
          ? accountSummary.currentClass
          : 12;
      let chosenLabel: string | null = null;
      for (let c = maxCls; c >= 1; c--) {
        const candidate = `Class ${c}`;
        if (!existingLabels.has(candidate.toLowerCase())) {
          chosenLabel = candidate;
          break;
        }
      }
      setTermMarks([
        ...termMarks,
        { label: chosenLabel || `Class ${Math.min(12, termMarks.length + 1)}`, percent: termAverage ?? 80 },
      ]);
      return;
    }

    const prefix = termMarksType === 'year' ? 'Year' : 'Semester';
    const maxUnits = termMarksType === 'year' ? 4 : 8;
    let chosenLabel = `${prefix} ${termMarks.length + 1}`;
    for (let u = 1; u <= maxUnits; u++) {
      const candidate = `${prefix} ${u}`;
      if (!existingLabels.has(candidate.toLowerCase())) {
        chosenLabel = candidate;
        break;
      }
    }
    setTermMarks([...termMarks, { label: chosenLabel, percent: termAverage ?? 75 }]);
  };

  const handleUpdateTermRow = (idx: number, field: 'label' | 'percent', value: string | number) => {
    setTermMarks((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        if (field === 'label') {
          return { ...item, label: String(value) };
        }
        const num = Math.min(100, Math.max(0, Number(value)));
        return { ...item, percent: Number.isFinite(num) ? num : 0 };
      })
    );
  };

  const handleRemoveTermRow = (idx: number) => {
    if (termMarks.length <= 1) return;
    setTermMarks((prev) => prev.filter((_, i) => i !== idx));
  };

  const uploadMarklistItems = async (items: Array<{ file: File; marklistName: string }>) => {
    setMarklistError(null);
    if (items.length === 0) return;

    if (marklists.length + items.length > MARKLIST_MAX_COUNT) {
      setMarklistError(`You can upload up to ${MARKLIST_MAX_COUNT} marklists total.`);
      return;
    }

    for (const item of items) {
      if (!item.marklistName.trim()) {
        setMarklistError('Please enter a name for every marklist before uploading.');
        return;
      }
      if (item.file.size > MARKLIST_MAX_BYTES) {
        setMarklistError(`"${item.file.name}" exceeds the 5 MB file limit.`);
        return;
      }
    }

    setUploadingMarklist(true);
    try {
      const formData = new FormData();
      for (const item of items) {
        formData.append('files', item.file);
        formData.append('marklistNames', item.marklistName.trim());
      }
      const res = await fetch('/api/profile/marklist', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setMarklistError(data.error || 'Failed to upload marklist(s).');
        return;
      }
      if (Array.isArray(data.marklists)) {
        setMarklists(data.marklists);
      }
      setStagedFiles([]);
      setPendingMarklistName('');
    } catch {
      setMarklistError('Network error while uploading marklist(s). Please try again.');
    } finally {
      setUploadingMarklist(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFilesSelected = (fileList: FileList | null) => {
    setMarklistError(null);
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);

    if (marklists.length + stagedFiles.length + files.length > MARKLIST_MAX_COUNT) {
      setMarklistError(`You can upload up to ${MARKLIST_MAX_COUNT} marklists total.`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    for (const f of files) {
      if (f.size > MARKLIST_MAX_BYTES) {
        setMarklistError(`"${f.name}" exceeds the 5 MB limit.`);
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }
    }

    // If user typed a marklist name and selected a single file (with nothing staged yet), upload directly
    if (files.length === 1 && pendingMarklistName.trim() && stagedFiles.length === 0) {
      uploadMarklistItems([{ file: files[0], marklistName: pendingMarklistName.trim() }]);
      return;
    }

    // Otherwise stage files with editable marklist names so user can name each file cleanly
    const nextStaged = files.map((file) => {
      const base = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      return {
        file,
        marklistName:
          files.length === 1 && pendingMarklistName.trim()
            ? pendingMarklistName.trim()
            : base || 'Marklist',
      };
    });
    setStagedFiles((prev) => [...prev, ...nextStaged]);
    setPendingMarklistName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleMarklistRemove = async (marklistId: string) => {
    setMarklistError(null);
    setUploadingMarklist(true);
    try {
      const res = await fetch(
        `/api/profile/marklist?marklistId=${encodeURIComponent(marklistId)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (res.ok && data.success) {
        setMarklists(Array.isArray(data.marklists) ? data.marklists : []);
      } else {
        setMarklistError(data.error || 'Failed to remove marklist.');
      }
    } catch {
      setMarklistError('Failed to remove marklist.');
    } finally {
      setUploadingMarklist(false);
    }
  };

  const handleNext = () => {
    triggerAutosave();
    if (currentStep < 4) {
      setCurrentStep((prev) => (prev + 1) as Step);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      fetch('/api/test/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ level }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.state?.session?.id) {
            router.push(`/test/intro?sessionId=${data.state.session.id}`);
          } else {
            router.push('/test/intro');
          }
        })
        .catch(() => {
          router.push('/test/intro');
        });
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as Step);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const toggleInterest = (chip: string) => {
    if (interests.includes(chip)) {
      setInterests(interests.filter((c) => c !== chip));
    } else if (interests.length < 3) {
      setInterests([...interests, chip]);
    }
  };

  const toggleCity = (city: string) => {
    if (preferredCities.includes(city)) {
      setPreferredCities(preferredCities.filter((c) => c !== city));
    } else if (preferredCities.length < 5) {
      setPreferredCities([...preferredCities, city]);
    }
  };

  const effectiveEduLevel = inferEffectiveEducationLevel({
    educationLevel: accountSummary?.educationLevel,
    level: accountSummary?.level || level,
    currentClass: accountSummary?.currentClass,
  });

  const isUnder12th =
    level === 'UG' &&
    accountSummary?.currentClass != null &&
    accountSummary.currentClass <= 10;

  const canToggle12thCompletion =
    level === 'UG' &&
    (accountSummary?.currentClass == null || accountSummary.currentClass >= 12);

  const canToggleUgCompletion =
    level === 'PG' &&
    (effectiveEduLevel !== 'UG' ||
      accountSummary?.currentClass == null ||
      accountSummary.currentClass >= 4);

  const maxSelectableSchoolClass =
    level === 'UG' &&
    accountSummary?.currentClass != null &&
    accountSummary.currentClass >= 1 &&
    accountSummary.currentClass <= 12
      ? accountSummary.currentClass
      : 12;

  const selectableSchoolClasses = SCHOOL_STANDARDS.filter(
    (s) => s.value <= maxSelectableSchoolClass
  );

  const currentSchoolStandardLabel =
    level === 'UG' && accountSummary?.currentClass != null
      ? SCHOOL_STANDARDS.find((s) => s.value === accountSummary.currentClass)?.label || null
      : null;

  const currentUgYearLabel =
    level === 'PG' && effectiveEduLevel === 'UG' && accountSummary?.currentClass != null
      ? UG_YEARS.find((y) => y.value === accountSummary.currentClass)?.label || null
      : null;

  const educationLabelFromSignup = formatEducationSummary({
    educationLevel: accountSummary?.educationLevel,
    currentClass: accountSummary?.currentClass,
    course: accountSummary?.course,
    level: accountSummary?.level || level,
  });

  const termMarksDisplaySummary = formatTermMarksSummary(termMarks);

  return (
    <div className="min-h-screen bg-zinc-50/60 pb-16">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 w-full border-b border-zinc-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 h-16">
          <Link href="/" className="flex items-center gap-2 text-zinc-600 hover:text-zinc-900 transition-colors">
            <ArrowLeft className="h-4 w-4" />
            <span className="text-sm font-medium">Exit to Home</span>
          </Link>

          <div className="flex items-center gap-3">
            {saveStatus === 'saving' && (
              <span className="text-xs text-zinc-600 animate-pulse">Saving...</span>
            )}
            {saveStatus === 'saved' && (
              <span className="text-xs font-semibold text-emerald-600">Saved ✓</span>
            )}
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              Step {currentStep} of 4: {STEPS[currentStep - 1].short}
            </span>
          </div>
        </div>

        {/* Calm Progress Bar */}
        <div className="h-1 w-full bg-zinc-100">
          <div
            className="h-full bg-indigo-600 transition-all duration-300"
            style={{ width: `${(currentStep / 4) * 100}%` }}
          />
        </div>
      </header>

      {/* Main Container */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Rail: Step Navigation on Desktop */}
          <aside className="hidden lg:block lg:col-span-3 space-y-2">
            <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-2xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-600 mb-4">
                Profile Intake
              </h3>
              <div className="space-y-2">
                {STEPS.map((s) => {
                  const isCurrent = currentStep === s.id;
                  const isDone = currentStep > s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        triggerAutosave();
                        setCurrentStep(s.id as Step);
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition-all ${
                        isCurrent
                          ? 'bg-indigo-50 text-indigo-900 font-bold border border-indigo-200/60'
                          : isDone
                          ? 'text-zinc-800 hover:bg-zinc-50'
                          : 'text-zinc-600 hover:bg-zinc-50'
                      }`}
                    >
                      <div
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                          isCurrent
                            ? 'bg-indigo-600 text-white'
                            : isDone
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-zinc-100 text-zinc-600'
                        }`}
                      >
                        {isDone ? '✓' : s.id}
                      </div>
                      <span>{s.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-2xl bg-zinc-100/70 p-3.5 text-xs text-zinc-600">
              <ShieldCheck className="h-4 w-4 text-indigo-600 shrink-0" />
              <span>We never sell your contact details or academic marks.</span>
            </div>
          </aside>

          {/* Central Main Form Area */}
          <section className="lg:col-span-6 space-y-6">
            <div className="rounded-3xl border border-zinc-200/90 bg-white p-6 sm:p-8 shadow-xs">
              {/* STEP 1: ACADEMIC BACKGROUND */}
              {currentStep === 1 && (
                <div className="space-y-6">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                      Step 1 of 4
                    </span>
                    <h2 className="text-2xl font-bold tracking-tight text-zinc-950 mt-1">
                      Academic Background
                    </h2>
                    <p className="text-xs sm:text-sm text-zinc-600 mt-1">
                      Used strictly to map Safe, Target, and Reach college admission chances.
                    </p>
                  </div>

                  {/* Education Level Banner derived from Signup (users table) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-100 bg-indigo-50/50 px-4 py-3 text-xs">
                    <div>
                      <span className="font-semibold text-indigo-950">
                        {educationLabelFromSignup || (level === 'UG' ? 'School / Undergraduate Track' : 'UG / Postgraduate Track')}
                      </span>
                      <span className="text-indigo-700 ml-2">
                        · {level === 'UG' ? 'UG Test Track (4 sections)' : 'PG Test Track (5 sections)'}
                      </span>
                    </div>
                    <Link
                      href="/profile"
                      className="text-indigo-600 font-semibold hover:underline"
                    >
                      Change in Profile
                    </Link>
                  </div>

                  {level === 'UG' ? (
                    <div className="space-y-5">
                      {/* Only show Class 12 completion toggle when student is in 12th or class unknown */}
                      {canToggle12thCompletion && (
                        <div>
                          <label className="block text-xs font-semibold text-zinc-800 mb-1.5">
                            Have you completed Class 12?
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setAcademicCompleted(true)}
                              className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                                academicCompleted
                                  ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                                  : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                              }`}
                            >
                              Completed Class 12
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAcademicCompleted(false);
                                setTermMarksType('class');
                                if (termMarks.length === 0) {
                                  setTermMarks(
                                    buildDefaultTermMarks({
                                      educationLevel: accountSummary?.educationLevel,
                                      currentClass: accountSummary?.currentClass,
                                      level: 'UG',
                                      termType: 'class',
                                    })
                                  );
                                }
                              }}
                              className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                                !academicCompleted
                                  ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                                  : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                              }`}
                            >
                              Not Completed Yet (Studying)
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Board Selection */}
                      <div>
                        <label className="block text-xs font-semibold text-zinc-800 mb-1.5">
                          Board of Education
                        </label>
                        <div className="grid grid-cols-4 gap-2">
                          {['CBSE', 'ICSE', 'State', 'Other'].map((b) => (
                            <button
                              key={b}
                              type="button"
                              onClick={() => setBoard(b)}
                              className={`py-2 rounded-xl text-xs font-semibold border transition-all ${
                                board === b
                                  ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                                  : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                              }`}
                            >
                              {b}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Stream Selection */}
                      <div>
                        <label className="block text-xs font-semibold text-zinc-800 mb-1.5">
                          {isUnder12th ? 'Preferred / Planned Stream (Optional)' : 'Class 11/12 Stream'}
                        </label>
                        <select
                          value={stream}
                          onChange={(e) => setStream(e.target.value)}
                          className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-xs text-zinc-800 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none"
                        >
                          {isUnder12th && (
                            <option value="Undecided">Undecided / Explore All Streams</option>
                          )}
                          <option value="Science PCM">Science PCM (Physics, Chem, Math)</option>
                          <option value="Science PCB">Science PCB (Physics, Chem, Bio)</option>
                          <option value="PCM + CS">
                            PCM + CS (Physics, Chemistry, Mathematics, Computer Science)
                          </option>
                          <option value="PCB + CS">
                            PCB + CS (Physics, Chemistry, Biology, Computer Science)
                          </option>
                          <option value="Commerce">Commerce with / without Math</option>
                          <option value="Arts/Humanities">Arts / Humanities</option>
                          <option value="Other">Other Vocational Stream</option>
                          {!isUnder12th && <option value="Undecided">Undecided / Explore All</option>}
                        </select>
                      </div>

                      {/* Marks input: Completed 12th slider vs Class-wise marks */}
                      {academicCompleted ? (
                        <div>
                          <div className="flex items-center justify-between text-xs font-semibold text-zinc-800 mb-1.5">
                            <span>Class 12 Marks Percentage</span>
                            <span className="font-mono text-indigo-600 font-bold text-sm">
                              {marksPercent}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={40}
                            max={100}
                            step={1}
                            value={marksPercent}
                            onChange={(e) => setMarksPercent(Number(e.target.value))}
                            className="w-full accent-indigo-600 cursor-pointer"
                          />
                          <div className="flex justify-between text-[10px] text-zinc-600 mt-1">
                            <span>40%</span>
                            <span>70%</span>
                            <span>85%</span>
                            <span>100%</span>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <h3 className="text-xs font-bold text-zinc-900">
                                Class-wise Marks Percentage
                                {currentSchoolStandardLabel ? ` · ${currentSchoolStandardLabel}` : ''}
                              </h3>
                              <p className="text-[11px] text-zinc-600">
                                {currentSchoolStandardLabel
                                  ? `Enter marks for classes up to ${currentSchoolStandardLabel} (used as baseline until 12th results).`
                                  : 'Enter marks for completed or recent classes (used as baseline until 12th results).'}
                              </p>
                            </div>
                            {termAverage !== null && (
                              <span className="rounded-full bg-indigo-100 px-2.5 py-1 text-[11px] font-bold text-indigo-800 shrink-0">
                                Avg: {termAverage}%
                              </span>
                            )}
                          </div>

                          <div className="space-y-2">
                            {termMarks.map((entry, idx) => {
                              const matchesKnownOption = selectableSchoolClasses.some(
                                (s) => `Class ${s.value}` === entry.label
                              );
                              return (
                                <div key={idx} className="flex items-center gap-2">
                                  {matchesKnownOption ? (
                                    <select
                                      value={entry.label}
                                      onChange={(e) => handleUpdateTermRow(idx, 'label', e.target.value)}
                                      className="flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-800 focus:border-indigo-600 outline-none"
                                    >
                                      {selectableSchoolClasses.map((s) => (
                                        <option key={s.value} value={`Class ${s.value}`}>
                                          {s.label} (Class {s.value})
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <input
                                      type="text"
                                      value={entry.label}
                                      onChange={(e) => handleUpdateTermRow(idx, 'label', e.target.value)}
                                      placeholder="e.g. Class 10"
                                      className="flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-800 focus:border-indigo-600 outline-none"
                                    />
                                  )}
                                  <div className="relative w-28">
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      step={0.1}
                                      value={entry.percent}
                                      onChange={(e) =>
                                        handleUpdateTermRow(idx, 'percent', e.target.value)
                                      }
                                      className="w-full rounded-xl border border-zinc-300 bg-white pl-3 pr-7 py-2 text-xs font-mono text-zinc-800 focus:border-indigo-600 outline-none"
                                    />
                                    <span className="absolute right-2.5 top-2 text-xs text-zinc-500">%</span>
                                  </div>
                                  {termMarks.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveTermRow(idx)}
                                      aria-label="Remove class row"
                                      className="p-2 text-zinc-400 hover:text-red-600 transition-colors"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={handleAddTermRow}
                            className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add Class
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {/* Only show UG completion toggle when final year (4th+) or year unknown */}
                      {canToggleUgCompletion && (
                        <div>
                          <label className="block text-xs font-semibold text-zinc-800 mb-1.5">
                            Have you completed your UG degree?
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setAcademicCompleted(true)}
                              className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                                academicCompleted
                                  ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                                  : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                              }`}
                            >
                              Completed UG Degree
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAcademicCompleted(false);
                                const mode = termMarksType === 'year' ? 'year' : 'semester';
                                setTermMarksType(mode);
                                if (termMarks.length === 0) {
                                  setTermMarks(
                                    buildDefaultTermMarks({
                                      educationLevel: accountSummary?.educationLevel,
                                      currentClass: accountSummary?.currentClass,
                                      level: 'PG',
                                      termType: mode,
                                    })
                                  );
                                }
                              }}
                              className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                                !academicCompleted
                                  ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                                  : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                              }`}
                            >
                              Still Studying (Not Completed)
                            </button>
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-semibold text-zinc-800 mb-1">
                          Undergraduate Degree
                        </label>
                        <input
                          type="text"
                          value={pgDegree}
                          onChange={(e) => setPgDegree(e.target.value)}
                          placeholder="e.g. B.Tech, B.Com, B.Sc, B.A."
                          className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-800 focus:border-indigo-600 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-zinc-800 mb-1">
                          Specialisation / Major
                        </label>
                        <input
                          type="text"
                          value={pgSpecialisation}
                          onChange={(e) => setPgSpecialisation(e.target.value)}
                          placeholder="e.g. Computer Science, Finance, Literature"
                          className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-800 focus:border-indigo-600 outline-none"
                        />
                      </div>

                      {academicCompleted ? (
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-zinc-800 mb-1">
                              Graduation Year
                            </label>
                            <input
                              type="number"
                              value={pgGradYear}
                              onChange={(e) => setPgGradYear(Number(e.target.value))}
                              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-800 focus:border-indigo-600 outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-zinc-800 mb-1">
                              CGPA or Percentage
                            </label>
                            <input
                              type="text"
                              value={pgCgpaOrPercent}
                              onChange={(e) => setPgCgpaOrPercent(e.target.value)}
                              placeholder="e.g. 8.4 CGPA or 78%"
                              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-800 focus:border-indigo-600 outline-none"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div>
                            <label className="block text-xs font-semibold text-zinc-800 mb-1">
                              Expected Graduation Year
                            </label>
                            <input
                              type="number"
                              value={pgGradYear}
                              onChange={(e) => setPgGradYear(Number(e.target.value))}
                              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-800 focus:border-indigo-600 outline-none"
                            />
                          </div>

                          <div className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <h3 className="text-xs font-bold text-zinc-900">
                                  UG Marks Percentage
                                  {currentUgYearLabel ? ` · ${currentUgYearLabel}` : ''}
                                </h3>
                                <p className="text-[11px] text-zinc-600">
                                  {currentUgYearLabel
                                    ? `Enter marks for your ${currentUgYearLabel} UG progress semester-wise or year-wise.`
                                    : 'Enter completed marks semester-wise or year-wise.'}
                                </p>
                              </div>
                              <div className="inline-flex rounded-full border border-zinc-200 bg-white p-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleTermModeSwitch('semester')}
                                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                                    termMarksType !== 'year'
                                      ? 'bg-indigo-600 text-white'
                                      : 'text-zinc-600 hover:text-zinc-900'
                                  }`}
                                >
                                  Semester-wise
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleTermModeSwitch('year')}
                                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                                    termMarksType === 'year'
                                      ? 'bg-indigo-600 text-white'
                                      : 'text-zinc-600 hover:text-zinc-900'
                                  }`}
                                >
                                  Year-wise
                                </button>
                              </div>
                            </div>

                            {termAverage !== null && (
                              <div className="inline-block rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
                                Average so far: {termAverage}%
                              </div>
                            )}

                            <div className="space-y-2">
                              {termMarks.map((entry, idx) => (
                                <div key={idx} className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={entry.label}
                                    onChange={(e) => handleUpdateTermRow(idx, 'label', e.target.value)}
                                    placeholder={termMarksType === 'year' ? 'Year 1' : 'Semester 1'}
                                    className="flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-800 focus:border-indigo-600 outline-none"
                                  />
                                  <div className="relative w-28">
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      step={0.1}
                                      value={entry.percent}
                                      onChange={(e) =>
                                        handleUpdateTermRow(idx, 'percent', e.target.value)
                                      }
                                      className="w-full rounded-xl border border-zinc-300 bg-white pl-3 pr-7 py-2 text-xs font-mono text-zinc-800 focus:border-indigo-600 outline-none"
                                    />
                                    <span className="absolute right-2.5 top-2 text-xs text-zinc-500">%</span>
                                  </div>
                                  {termMarks.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveTermRow(idx)}
                                      aria-label="Remove mark row"
                                      className="p-2 text-zinc-400 hover:text-red-600 transition-colors"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={handleAddTermRow}
                              className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                            >
                              <Plus className="h-3.5 w-3.5" />{' '}
                              {termMarksType === 'year' ? 'Add Year' : 'Add Semester'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Optional Multiple Marklists Upload */}
                  <div className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/50 p-4 space-y-3">
                    <div>
                      <div className="text-xs font-bold text-zinc-900">
                        Upload Marklists <span className="font-normal text-zinc-500">(Optional)</span>
                      </div>
                      <p className="text-[11px] text-zinc-600">
                        Upload one or more marklists with a name (e.g. Class 10 Marklist, Semester 1) · PDF, JPG, PNG, or WEBP up to 5 MB each.
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={pendingMarklistName}
                        onChange={(e) => setPendingMarklistName(e.target.value)}
                        placeholder={
                          level === 'UG'
                            ? 'Marklist name (e.g. Class 10 Marklist)'
                            : 'Marklist name (e.g. Semester 1 Marksheet)'
                        }
                        maxLength={100}
                        className="flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-800 focus:border-indigo-600 outline-none"
                      />
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        onChange={(e) => handleFilesSelected(e.target.files)}
                        className="hidden"
                        id="marklist-upload-input"
                      />
                      <label
                        htmlFor="marklist-upload-input"
                        className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-indigo-200 bg-white px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 shrink-0 ${
                          uploadingMarklist ? 'opacity-50 pointer-events-none' : ''
                        }`}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>{uploadingMarklist ? 'Uploading...' : 'Select File(s)'}</span>
                      </label>
                    </div>

                    {marklistError && (
                      <div className="flex items-center gap-1.5 text-xs text-red-600">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{marklistError}</span>
                      </div>
                    )}

                    {/* Staged files awaiting custom names / batch upload */}
                    {stagedFiles.length > 0 && (
                      <div className="space-y-2 rounded-xl border border-indigo-200 bg-white p-3">
                        <div className="text-[11px] font-bold text-indigo-900">
                          Ready to upload ({stagedFiles.length}) — set a name for each marklist:
                        </div>
                        {stagedFiles.map((item, idx) => (
                          <div key={idx} className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <input
                              type="text"
                              value={item.marklistName}
                              onChange={(e) => {
                                const val = e.target.value;
                                setStagedFiles((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, marklistName: val } : row))
                                );
                              }}
                              placeholder="Marklist name"
                              maxLength={100}
                              className="flex-1 rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs text-zinc-800 focus:border-indigo-600 outline-none"
                            />
                            <span className="text-[11px] text-zinc-500 truncate max-w-[160px]">
                              {item.file.name} ({formatBytes(item.file.size)})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setStagedFiles((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-[11px] font-semibold text-zinc-500 hover:text-red-600 self-start sm:self-auto"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setStagedFiles([])}
                            className="rounded-full border border-zinc-200 px-3 py-1 text-xs font-semibold text-zinc-600 hover:bg-zinc-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={uploadingMarklist}
                            onClick={() => uploadMarklistItems(stagedFiles)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            <Upload className="h-3 w-3" />
                            <span>
                              {uploadingMarklist
                                ? 'Uploading...'
                                : `Upload ${stagedFiles.length} Marklist${stagedFiles.length > 1 ? 's' : ''}`}
                            </span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Already uploaded marklists */}
                    {marklists.length > 0 && (
                      <div className="space-y-2">
                        {marklists.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                              <FileText className="h-4 w-4 text-zinc-500 shrink-0" />
                              <div className="min-w-0">
                                <div className="font-semibold text-zinc-900 truncate">
                                  {item.marklistName}
                                </div>
                                <div className="text-[11px] text-zinc-500 truncate">
                                  {item.fileName}
                                  {item.sizeBytes ? ` (${formatBytes(item.sizeBytes)})` : ''}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                              <a
                                href={`/api/profile/marklist?marklistId=${encodeURIComponent(item.id)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                              >
                                <span>View</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                              <button
                                type="button"
                                onClick={() => handleMarklistRemove(item.id)}
                                disabled={uploadingMarklist}
                                className="text-zinc-500 hover:text-red-600 font-semibold"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* STEP 2: ASPIRATIONS & LOCATION */}
              {currentStep === 2 && (
                <div className="space-y-6">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                      Step 2 of 4
                    </span>
                    <h2 className="text-2xl font-bold tracking-tight text-zinc-950 mt-1">
                      Aspirations & Preferred Cities
                    </h2>
                    <p className="text-xs sm:text-sm text-zinc-600 mt-1">
                      Select fields you are drawn to and locations you prefer to study in.
                    </p>
                  </div>

                  {/* Interest Chips (Max 3) */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-semibold text-zinc-800">
                        Top Interest Domains (Choose up to 3)
                      </label>
                      <span className="text-xs text-zinc-600">{interests.length}/3 selected</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {INTEREST_CHIPS.map((chip) => {
                        const isSelected = interests.includes(chip);
                        return (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => toggleInterest(chip)}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-medium border transition-all ${
                              isSelected
                                ? 'border-indigo-600 bg-indigo-600 text-white shadow-2xs'
                                : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
                            }`}
                          >
                            {chip} {isSelected && '✓'}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Preferred Cities */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-semibold text-zinc-800 flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-indigo-600" /> Preferred Cities (Up to 5)
                      </label>
                      <span className="text-xs text-zinc-600">{preferredCities.length}/5 selected</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {POPULAR_CITIES.map((city) => {
                        const isSelected = preferredCities.includes(city);
                        return (
                          <button
                            key={city}
                            type="button"
                            onClick={() => toggleCity(city)}
                            className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-all ${
                              isSelected
                                ? 'border-indigo-600 bg-indigo-50 text-indigo-900 font-semibold'
                                : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                            }`}
                          >
                            {city} {isSelected && '✓'}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Relocate Toggle */}
                  <div className="flex items-center justify-between rounded-2xl bg-zinc-50 p-4 border border-zinc-200/80">
                    <div>
                      <div className="text-xs font-bold text-zinc-900">Open to Relocating?</div>
                      <div className="text-[11px] text-zinc-600">
                        Allow colleges outside your preferred cities if quality is high.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRelocate(!relocate)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        relocate ? 'bg-indigo-600' : 'bg-zinc-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                          relocate ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: BUDGET & KNOWLEDGE */}
              {currentStep === 3 && (
                <div className="space-y-6">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                      Step 3 of 4
                    </span>
                    <h2 className="text-2xl font-bold tracking-tight text-zinc-950 mt-1">
                      Budget & Knowledge Level
                    </h2>
                    <p className="text-xs sm:text-sm text-zinc-600 mt-1">
                      We never suggest courses that exceed your family&apos;s comfortable budget.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-800 mb-2">
                      Annual Tuition Budget Band
                    </label>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {[
                        { key: '<2L', label: '< ₹2L' },
                        { key: '2-5L', label: '₹2-5L' },
                        { key: '5-10L', label: '₹5-10L' },
                        { key: '10-20L', label: '₹10-20L' },
                        { key: '20L+', label: '₹20L+' },
                      ].map((b) => (
                        <button
                          key={b.key}
                          type="button"
                          onClick={() => setBudgetBand(b.key)}
                          className={`py-2 rounded-xl text-xs font-semibold border transition-all ${
                            budgetBand === b.key
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                              : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-zinc-800 mb-1.5">
                      <span>Fine-tune Annual Cap</span>
                      <span className="font-mono text-indigo-600 font-bold text-sm">
                        ₹{(budgetAmount / 100000).toFixed(1)} Lakhs
                      </span>
                    </div>
                    <input
                      type="range"
                      min={50000}
                      max={3000000}
                      step={50000}
                      value={budgetAmount}
                      onChange={(e) => setBudgetAmount(Number(e.target.value))}
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-zinc-600 mt-1">
                      <span>₹50,000</span>
                      <span>₹10L</span>
                      <span>₹20L</span>
                      <span>₹30L</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-2xl bg-zinc-50 p-4 border border-zinc-200/80">
                    <div>
                      <div className="text-xs font-bold text-zinc-900">Open to an Education Loan?</div>
                      <div className="text-[11px] text-zinc-600">
                        Allows up to +30% budget leeway for Tier-1 institutions.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLoanOpenness(!loanOpenness)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        loanOpenness ? 'bg-indigo-600' : 'bg-zinc-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                          loanOpenness ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-800 mb-1.5">
                      How familiar are you with admission options? (1 = Just starting, 5 = Deeply researched)
                    </label>
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setKnowledgeLevel(lvl)}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                            knowledgeLevel === lvl
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 4: REVIEW STEP */}
              {currentStep === 4 && (
                <div className="space-y-6">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                      Step 4 of 4
                    </span>
                    <h2 className="text-2xl font-bold tracking-tight text-zinc-950 mt-1">
                      Review Your Profile
                    </h2>
                    <p className="text-xs sm:text-sm text-zinc-600 mt-1">
                      Everything looks solid. Review your selections or tap edit to adjust.
                    </p>
                  </div>

                  <div className="space-y-3.5 text-xs">
                    {accountSummary && (
                      <div className="flex items-center justify-between rounded-2xl border border-zinc-200 p-4 bg-zinc-50/50">
                        <div>
                          <div className="font-bold text-zinc-900">Student & Academic Level (from Signup)</div>
                          <div className="text-zinc-600 mt-0.5">
                            {[
                              accountSummary.name,
                              accountSummary.registeringAs
                                ? `Registered as ${accountSummary.registeringAs}`
                                : null,
                              educationLabelFromSignup,
                              level === 'UG' ? 'UG Assessment Track' : 'PG Assessment Track',
                              accountSummary.place,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'Not set'}
                          </div>
                        </div>
                        <Link
                          href="/profile"
                          className="text-indigo-600 font-semibold hover:underline flex items-center gap-1 shrink-0"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Edit
                        </Link>
                      </div>
                    )}

                    {/* Academic Background Summary */}
                    <div className="flex items-center justify-between rounded-2xl border border-zinc-200 p-4 bg-zinc-50/50">
                      <div>
                        <div className="font-bold text-zinc-900">Academic Background</div>
                        <div className="text-zinc-600 mt-0.5">
                          {level === 'UG'
                            ? academicCompleted
                              ? `${board} · ${stream} · Class 12: ${marksPercent}%`
                              : `${board} · ${stream} · ${
                                  termMarksDisplaySummary || `Avg ${effectiveMarksPercent}%`
                                }`
                            : academicCompleted
                              ? `${pgDegree}${pgSpecialisation ? ` (${pgSpecialisation})` : ''} · ${pgCgpaOrPercent || 'Completed'}`
                              : `${pgDegree}${pgSpecialisation ? ` (${pgSpecialisation})` : ''} · ${
                                  termMarksDisplaySummary || `Avg ${effectiveMarksPercent}%`
                                }`}
                        </div>
                        {marklists.length > 0 && (
                          <div className="text-emerald-700 font-medium mt-1">
                            Marklists attached ({marklists.length}):{' '}
                            {marklists.map((m) => m.marklistName).join(', ')}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(1)}
                        className="text-indigo-600 font-semibold hover:underline flex items-center gap-1 shrink-0"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </button>
                    </div>

                    {/* Aspirations & Location */}
                    <div className="flex items-center justify-between rounded-2xl border border-zinc-200 p-4 bg-zinc-50/50">
                      <div>
                        <div className="font-bold text-zinc-900">Aspirations & Preferred Cities</div>
                        <div className="text-zinc-600 mt-0.5">
                          {interests.join(', ')} · Cities: {preferredCities.join(', ')} · Relocate:{' '}
                          {relocate ? 'Yes' : 'No'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(2)}
                        className="text-indigo-600 font-semibold hover:underline flex items-center gap-1 shrink-0"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </button>
                    </div>

                    {/* Budget */}
                    <div className="flex items-center justify-between rounded-2xl border border-zinc-200 p-4 bg-zinc-50/50">
                      <div>
                        <div className="font-bold text-zinc-900">Budget & Loan</div>
                        <div className="text-zinc-600 mt-0.5">
                          Band: {budgetBand} (Cap: ₹{(budgetAmount / 100000).toFixed(1)}L) · Loan:{' '}
                          {loanOpenness ? 'Open' : 'No'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(3)}
                        className="text-indigo-600 font-semibold hover:underline flex items-center gap-1 shrink-0"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-indigo-50/70 p-4 border border-indigo-100 text-xs text-indigo-900 space-y-1">
                    <div className="font-bold">
                      Next: {level === 'PG' ? 'The 45-Minute Test (5 Sections)' : 'The 35-Minute Test (4 Sections)'}
                    </div>
                    <div>
                      Interests (untimed), Aptitude (timed 12 min), Personality & Values (untimed)
                      {level === 'PG' ? ', plus Domain Benchmark' : ''}. Pause anytime!
                    </div>
                  </div>
                </div>
              )}

              {/* Bottom Actions */}
              <div className="mt-8 pt-6 border-t border-zinc-100 flex items-center justify-between">
                {currentStep > 1 ? (
                  <button
                    type="button"
                    onClick={handleBack}
                    className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 px-5 py-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                  >
                    <ArrowLeft className="h-4 w-4" /> Back
                  </button>
                ) : (
                  <div />
                )}

                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 rounded-full bg-indigo-600 px-6 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-95 transition-all"
                >
                  {currentStep === 4 ? 'Start My Test' : 'Continue'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>

          {/* Right Rail: "Why We Ask" Panel on Desktop */}
          <aside className="hidden lg:block lg:col-span-3">
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-5 shadow-2xs">
              <div className="flex items-center gap-2 text-indigo-900 font-bold text-xs uppercase tracking-wider mb-2">
                <HelpCircle className="h-4 w-4 text-indigo-600" />
                <span>Why We Ask</span>
              </div>
              <h4 className="text-sm font-bold text-zinc-900">{WHY_WE_ASK[currentStep].title}</h4>
              <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                {WHY_WE_ASK[currentStep].explanation}
              </p>
              <div className="mt-4 pt-3 border-t border-indigo-100/80 text-[11px] text-zinc-600 flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-indigo-600" /> Encrypted & private
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default function ProfileIntakePage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-zinc-600">Loading intake...</div>}>
      <ProfileIntakeContent />
    </Suspense>
  );
}
