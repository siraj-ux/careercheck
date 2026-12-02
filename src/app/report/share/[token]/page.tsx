'use client';

import React, { useState, useEffect, use, Suspense } from 'react';
import Link from 'next/link';
import {
  Clock,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { RiasecRadarChart } from '@/components/report/RiasecRadarChart';
import { AptitudeBars } from '@/components/report/AptitudeBars';
import { PersonalitySpectrums } from '@/components/report/PersonalitySpectrums';
import { CourseCards } from '@/components/report/CourseCards';
import { CollegeCards } from '@/components/report/CollegeCards';
import { ConsultantCollegeNotice } from '@/components/report/ConsultantCollegeNotice';
import { BrandLogo } from '@/components/common/BrandLogo';
import { LanguageDropdown } from '@/components/common/LanguageDropdown';
import { useLanguage } from '@/components/common/LanguageProvider';
import { UI_TRANSLATIONS, getLocalizedHeadlineInsight } from '@/lib/i18n/ui';
import { ReportPayload } from '@/server/scoring/service';
import { RiasecLetter } from '@/config/scoring';
import { FEATURES } from '@/config/features';

interface SharePageProps {
  params: Promise<{ token: string }>;
}

function SharedReportContent({ token }: { token: string }) {
  const { language } = useLanguage();
  const t = UI_TRANSLATIONS[language].report;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isExpired, setIsExpired] = useState(false);
  const [studentName, setStudentName] = useState<string>('Student');
  const [report, setReport] = useState<ReportPayload | null>(null);

  useEffect(() => {
    let ignore = false;
    if (!token) return;

    fetch(`/api/results/share?token=${encodeURIComponent(token)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!ignore) {
          if (!data.success) {
            if (data.isExpired) setIsExpired(true);
            setError(data.error || 'Unable to open shared report');
          } else {
            setReport(data.report);
            setStudentName(data.studentName || 'Student');
          }
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!ignore) {
          const msg = err instanceof Error ? err.message : 'Something went wrong';
          setError(msg);
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [token]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
        <div className="text-center space-y-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent mx-auto" />
          <p className="text-xs font-semibold text-zinc-600">{t.shared.loading}</p>
        </div>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
        <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-7 text-center space-y-4 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            {isExpired ? <Clock className="h-6 w-6" /> : <AlertTriangle className="h-6 w-6" />}
          </div>
          <h2 className="text-lg font-bold text-zinc-950">
            {isExpired ? t.shared.expiredTitle : t.shared.unavailableTitle}
          </h2>
          <p className="text-xs text-zinc-600 leading-relaxed">
            {error || t.shared.unavailableDesc}
          </p>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-indigo-600 px-6 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
            >
              <span>{t.shared.goHome}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const topLetters = report.riasecCode.split('') as RiasecLetter[];
  const isPaid = report.plan === 'paid';
  const localizedHeadline = getLocalizedHeadlineInsight(topLetters, language, report.headlineInsight);

  return (
    <div className="min-h-screen bg-zinc-50/60 pb-20">
      {/* Top Read-Only Notice Banner */}
      <div className="bg-indigo-900 text-white px-4 py-2 text-center text-xs font-medium">
        <span>{t.shared.readOnlyBanner(studentName)}</span>
      </div>

      {/* Header */}
      <header className="border-b border-zinc-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-6 h-16">
          <div className="flex items-center gap-2">
            <BrandLogo href="/" size="sm" />
            <span className="text-xs text-zinc-600 font-medium">{t.shared.studentResults}</span>
          </div>

          <div className="flex items-center gap-3 text-xs text-zinc-600">
            <LanguageDropdown />
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span className="hidden sm:inline">{t.shared.verifiedLink}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Report View */}
      <main className="mx-auto max-w-5xl px-4 sm:px-6 pt-8 space-y-8">
        {/* Profile Headline */}
        <div className="rounded-3xl border border-zinc-200/90 bg-white p-6 sm:p-8 shadow-xs space-y-4">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
            <span>{t.shared.interestHollandCode(report.riasecCode)}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-950">
            {t.shared.discoveryTitle(studentName)}
          </h1>

          <p className="text-sm text-zinc-700 leading-relaxed max-w-3xl">
            {localizedHeadline}
          </p>
        </div>

        {/* Section 1: Interests */}
        <RiasecRadarChart
          scores={report.radarScores}
          topLetters={topLetters}
        />

        {/* Section 2: Aptitude */}
        <AptitudeBars scores={report.aptitudeScores} />

        {/* Section 3: Personality */}
        {isPaid && report.personalitySpectrums && (
          <PersonalitySpectrums spectrums={report.personalitySpectrums} />
        )}

        {/* Section 4: Suggested Courses (Strictly from Database Table 'courses') */}
        {isPaid && report.courses && (
          <section id="courses" className="space-y-4">
            <CourseCards courses={report.courses} />
          </section>
        )}

        {/* Section 5: Colleges (Hidden by default; consultant will share colleges) */}
        {isPaid && (
          <section id="colleges" className="space-y-4">
            {FEATURES.SHOW_COLLEGES_ON_REPORT && report.colleges ? (
              <CollegeCards colleges={report.colleges} />
            ) : (
              <ConsultantCollegeNotice isSharedView />
            )}
          </section>
        )}
      </main>
    </div>
  );
}

function SharedReportParamsWrapper({ params }: SharePageProps) {
  const resolvedParams = use(params);
  return <SharedReportContent token={resolvedParams.token} />;
}

export default function SharedReportPage({ params }: SharePageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-zinc-50">
          <div className="text-center space-y-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent mx-auto" />
            <div className="text-sm font-medium text-zinc-600">Loading shared report...</div>
          </div>
        </div>
      }
    >
      <SharedReportParamsWrapper params={params} />
    </Suspense>
  );
}
