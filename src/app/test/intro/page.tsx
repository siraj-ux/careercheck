'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  Clock,
  Keyboard,
  CheckCircle2,
  Lock,
  Sparkles,
} from 'lucide-react';
import { LanguageDropdown } from '@/components/common/LanguageDropdown';
import { useLanguage } from '@/components/common/LanguageProvider';
import { UI_TRANSLATIONS } from '@/lib/i18n/ui';
import { needsStudentIdentityPrompt } from '@/lib/auth/signupSchema';

function TestIntroContent() {
  const router = useRouter();
  const { language } = useLanguage();
  const t = UI_TRANSLATIONS[language].testIntro;
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [level, setLevel] = useState<'UG' | 'PG'>('UG');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check authentication first
    fetch('/api/auth/session')
      .then((res) => res.json())
      .then((data) => {
        if (!data.success || !data.user) {
          router.replace('/auth?redirect=/test/intro');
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
          router.replace('/auth/consent?redirect=/test/intro');
          return;
        }
      })
      .catch(() => {});

    // Fetch or resume test session
    fetch('/api/test/session')
      .then((res) => {
        if (res.status === 401) {
          router.replace('/auth?redirect=/test/intro');
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data && data.success && data.state?.session) {
          setSessionId(data.state.session.id);
          setLevel(data.state.session.level || 'UG');
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [router]);

  const handleStart = () => {
    if (sessionId) {
      router.push(`/test/${sessionId}`);
    } else {
      // Create session on the fly
      fetch('/api/test/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ level }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.state?.session?.id) {
            router.push(`/test/${data.state.session.id}`);
          }
        });
    }
  };

  const sectionsUG = [
    {
      num: 1,
      title: t.sections.interests.title,
      desc: t.sections.interests.desc,
      timing: t.sections.interests.timing,
      isTimed: false,
      items: t.sections.interests.items,
    },
    {
      num: 2,
      title: t.sections.aptitude.title,
      desc: t.sections.aptitude.desc,
      timing: t.sections.aptitude.timing,
      isTimed: true,
      items: t.sections.aptitude.items,
    },
    {
      num: 3,
      title: t.sections.personality.title,
      desc: t.sections.personality.desc,
      timing: t.sections.personality.timing,
      isTimed: false,
      items: t.sections.personality.items,
    },
    {
      num: 4,
      title: t.sections.values.title,
      desc: t.sections.values.desc,
      timing: t.sections.values.timing,
      isTimed: false,
      items: t.sections.values.items,
    },
  ];

  const pgSection = {
    num: 5,
    title: t.sections.domain.title,
    desc: t.sections.domain.desc,
    timing: t.sections.domain.timing,
    isTimed: true,
    items: t.sections.domain.items,
  };

  const sections = level === 'PG' ? [...sectionsUG, pgSection] : sectionsUG;

  return (
    <div className="min-h-screen bg-zinc-50/60 pb-16">
      {/* Top Bar */}
      <header className="border-b border-zinc-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 sm:px-6 h-16">
          <Link
            href="/onboarding/profile"
            className="flex items-center gap-2 text-xs font-semibold text-zinc-600 hover:text-zinc-900 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.profileIntake}</span>
          </Link>

          <div className="flex items-center gap-3">
            <LanguageDropdown />
            <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-600">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
              <span>{t.answersPrivateAutosaved}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content (Variant 1j Reassurance-first, desktop 3e) */}
      <main className="mx-auto max-w-4xl px-4 sm:px-6 pt-10 sm:pt-14 space-y-8">
        {/* Intro Hero */}
        <div className="rounded-3xl border border-zinc-200/90 bg-white p-6 sm:p-10 shadow-xs space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              {level === 'UG' ? t.ugBadge : t.pgBadge}
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-950">
              {t.heroTitle(sections.length, level === 'PG' ? 45 : 35)}
            </h1>
            <p className="text-sm sm:text-base text-zinc-600 max-w-2xl leading-relaxed">
              {t.heroDesc}
            </p>
          </div>

          {/* Three Reassurance Badges */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2 border-t border-zinc-100">
            <div className="rounded-2xl bg-zinc-50 p-4 border border-zinc-200/60">
              <Clock className="h-5 w-5 text-indigo-600 mb-1.5" />
              <div className="text-xs font-bold text-zinc-900">{t.pauseTitle}</div>
              <div className="text-[11px] text-zinc-600 mt-0.5">{t.pauseDesc}</div>
            </div>

            <div className="rounded-2xl bg-zinc-50 p-4 border border-zinc-200/60">
              <CheckCircle2 className="h-5 w-5 text-indigo-600 mb-1.5" />
              <div className="text-xs font-bold text-zinc-900">{t.noTrapTitle}</div>
              <div className="text-[11px] text-zinc-600 mt-0.5">{t.noTrapDesc}</div>
            </div>

            <div className="rounded-2xl bg-zinc-50 p-4 border border-zinc-200/60">
              <Lock className="h-5 w-5 text-indigo-600 mb-1.5" />
              <div className="text-xs font-bold text-zinc-900">{t.privateTitle}</div>
              <div className="text-[11px] text-zinc-600 mt-0.5">{t.privateDesc}</div>
            </div>
          </div>

          {/* Section Breakdown List */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-600">
              {t.sectionsOverview}
            </h3>
            <div className="space-y-2.5">
              {sections.map((sec) => (
                <div
                  key={sec.num}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-zinc-200/80 p-4 bg-zinc-50/40 hover:bg-zinc-50 transition-colors"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-indigo-800 font-bold text-xs shrink-0 mt-0.5">
                      {sec.num}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                        <span>{sec.title}</span>
                        {sec.isTimed && (
                          <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-800">
                            {t.timedBadge}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-zinc-600 mt-0.5">{sec.desc}</div>
                    </div>
                  </div>
                  <div className="text-right sm:shrink-0 text-xs text-zinc-600 font-medium pl-10 sm:pl-0">
                    <div>{sec.timing}</div>
                    <div className="text-[11px] text-zinc-600">{sec.items}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Desktop Keyboard Hints */}
          <div className="rounded-2xl border border-dashed border-zinc-300 p-4 bg-zinc-50/50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Keyboard className="h-5 w-5 text-indigo-600 shrink-0" />
              <div className="text-xs text-zinc-700">
                <span className="font-bold">{t.keyboardTitle}</span>{' '}
                <kbd className="rounded bg-white px-1.5 py-0.5 border border-zinc-300 font-mono text-[11px]">1-5</kbd>{' '}
                {t.keyboardRating}{' '}
                <kbd className="rounded bg-white px-1.5 py-0.5 border border-zinc-300 font-mono text-[11px]">A-D</kbd>{' '}
                {t.keyboardAptitude}{' '}
                <kbd className="rounded bg-white px-1.5 py-0.5 border border-zinc-300 font-mono text-[11px]">Enter ↵</kbd>{' '}
                {t.keyboardNext}
              </div>
            </div>
          </div>

          {/* Start CTA */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-zinc-600">{t.guidelinesNote}</div>
            <button
              type="button"
              onClick={handleStart}
              disabled={loading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-indigo-600 px-8 py-4 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 active:scale-98 transition-all disabled:opacity-50"
            >
              <span>{loading ? t.loadingBtn : sessionId ? t.resumeBtn : t.startBtn}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function TestIntroPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-zinc-600">Loading test intro...</div>}>
      <TestIntroContent />
    </Suspense>
  );
}
