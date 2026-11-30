'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  Users,
  Calendar,
  Sparkles,
} from 'lucide-react';
import { TakeFreeTestCta } from './TakeFreeTestCta';

interface SessionUser {
  id: string;
  name: string | null;
  phone: string;
  role: string;
  plan: 'free' | 'paid';
}

export function HomePricingSection() {
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    fetch('/api/auth/session')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.user) {
          setUser(data.user);
        } else {
          setUser(null);
        }
      })
      .catch(() => {});
  }, []);

  const isPaid = user?.plan === 'paid';

  return (
    <section id="pricing" className="py-20 bg-zinc-50/50 border-t border-zinc-200/80">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-10">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Transparent Pricing
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-zinc-950">
            {isPaid ? 'Your Active Membership' : 'Start Free. Upgrade for Human Guidance.'}
          </h2>
          <p className="text-base text-zinc-600">
            {isPaid
              ? 'You have unlocked full assessment analytics, college recommendations, and 1-on-1 counseling.'
              : 'No hidden college commissions. No referral bias. 100% independent counselling.'}
          </p>
        </div>

        {/* Active Plan Banner for Paid Students */}
        {isPaid && (
          <div className="max-w-4xl mx-auto mb-10 rounded-3xl border-2 border-emerald-500/40 bg-gradient-to-r from-emerald-50/80 via-white to-emerald-50/60 p-6 shadow-xs">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>Career Plan · Active ✓</span>
                </div>
                <h3 className="text-lg font-bold text-zinc-950">
                  Welcome back, {user.name || 'Student'}!
                </h3>
                <p className="text-xs text-zinc-600">
                  Your account has lifetime access to full career reports, 1-on-1 counselor guidance, and milestone roadmaps.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-full bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition-all"
                >
                  <span>Go to Dashboard</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/report"
                  className="inline-flex items-center gap-2 rounded-full border border-zinc-300 bg-white px-4 py-2.5 text-xs font-bold text-zinc-700 hover:bg-zinc-50 transition-all"
                >
                  <span>My Report</span>
                </Link>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {/* Free Plan */}
          <div className="rounded-3xl border border-zinc-200/90 bg-white p-8 flex flex-col justify-between shadow-xs">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-zinc-900">Free Assessment</h3>
                {isPaid && (
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600">
                    Included
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-zinc-600">Test your natural aptitude and interest profile.</p>

              <div className="mt-6 flex items-baseline gap-1">
                <span className="text-4xl font-extrabold text-zinc-950 font-mono">₹0</span>
                <span className="text-xs text-zinc-600">always free</span>
              </div>

              <ul className="mt-8 space-y-3 text-xs text-zinc-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Full 35-min psychometric & aptitude test
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> 3-Letter RIASEC Interest Code
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Aptitude sub-scores (Logical, Verbal, Spatial)
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> 7-day shareable report link for parents
                </li>
                <li className={`flex items-center gap-2 ${isPaid ? 'text-zinc-700' : 'text-zinc-400'}`}>
                  {isPaid ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                  <span>{isPaid ? 'Unlocked: Full career matches & colleges' : 'Locked: Full career matches & Safe/Target/Reach colleges'}</span>
                </li>
                <li className={`flex items-center gap-2 ${isPaid ? 'text-zinc-700' : 'text-zinc-400'}`}>
                  {isPaid ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                  <span>{isPaid ? 'Unlocked: 45-min consultant session & roadmap' : 'Locked: 45-min consultant session & roadmap'}</span>
                </li>
              </ul>
            </div>

            <div className="mt-8 pt-6 border-t border-zinc-100">
              {isPaid ? (
                <Link
                  href="/report"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-zinc-300 bg-white px-6 py-3 text-xs font-bold text-zinc-800 hover:bg-zinc-50 transition-colors"
                >
                  <span>View Assessment Results</span>
                </Link>
              ) : (
                <TakeFreeTestCta variant="pricing" label="Take Free Test" />
              )}
            </div>
          </div>

          {/* Paid Career Plan */}
          <div
            className={`relative rounded-3xl bg-white p-8 flex flex-col justify-between ${
              isPaid
                ? 'border-2 border-emerald-500 shadow-lg shadow-emerald-50'
                : 'border-2 border-indigo-600 shadow-xl shadow-indigo-100'
            }`}
          >
            {isPaid ? (
              <div className="absolute -top-3.5 right-6 rounded-full bg-emerald-600 px-3.5 py-1 text-[11px] font-bold text-white shadow-xs flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>YOUR ACTIVE PLAN</span>
              </div>
            ) : (
              <div className="absolute -top-3.5 right-6 rounded-full bg-orange-500 px-3.5 py-1 text-[11px] font-bold text-white shadow-xs flex items-center gap-1">
                <Sparkles className="h-3 w-3" />
                <span>MOST POPULAR</span>
              </div>
            )}

            <div>
              <h3 className="text-xl font-bold text-zinc-900">Career Plan</h3>
              <p className="mt-1 text-xs text-zinc-600">Complete report + 1-on-1 human consultant roadmap.</p>

              <div className="mt-6 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold text-indigo-600 font-mono">₹1,499</span>
                <span className="text-xs text-zinc-600">
                  {isPaid ? 'one-time · Active' : 'one-time · incl. GST'}
                </span>
                {isPaid && (
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    Purchased
                  </span>
                )}
              </div>

              <ul className="mt-8 space-y-3 text-xs text-zinc-700">
                <li className="flex items-center gap-2 font-medium text-zinc-900">
                  <CheckCircle2 className="h-4 w-4 text-indigo-600" /> Everything in Free, plus:
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-indigo-600" /> Full personality spectrums (5 dimensions, neutral scoring)
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-indigo-600" /> Top 6 career matches with detailed fit rationales
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-indigo-600" /> Safe, Target & Reach colleges filtered by your budget
                </li>
                <li className="flex items-center gap-2 font-semibold text-indigo-900 bg-indigo-50/70 p-2 rounded-xl">
                  <Users className="h-4 w-4 text-indigo-600 shrink-0" /> 1-on-1 45-minute video session with verified consultant
                </li>
                <li className="flex items-center gap-2 font-semibold text-indigo-900 bg-indigo-50/70 p-2 rounded-xl">
                  <Calendar className="h-4 w-4 text-indigo-600 shrink-0" /> Personalised published roadmap + 30 days chat
                </li>
              </ul>
            </div>

            <div className="mt-8 pt-6 border-t border-zinc-100">
              {isPaid ? (
                /* Do NOT show purchase plan again */
                <div className="space-y-2">
                  <Link
                    href="/dashboard"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-all"
                  >
                    <span>Go to Student Dashboard</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <p className="text-center text-[11px] text-emerald-700 font-medium pt-1">
                    ✓ All features active on your account
                  </p>
                </div>
              ) : (
                <>
                  <Link
                    href="/pricing"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-all"
                  >
                    Unlock with Career Plan
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <p className="mt-2 text-center text-[11px] text-zinc-600">
                    100% full refund if no session is held in 14 days.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
