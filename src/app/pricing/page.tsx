'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  Check,
  X,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { PRICING_PLANS, REFUND_POLICY } from '@/config/pricing';
import { BrandLogo } from '@/components/common/BrandLogo';
import { useRazorpay } from '@/hooks/useRazorpay';

export default function PricingPage() {
  const router = useRouter();
  const { initiatePayment, loading: rzpLoading, error: rzpError } = useRazorpay();

  const [internalLoading, setInternalLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [isPaid, setIsPaid] = useState(false);

  React.useEffect(() => {
    fetch('/api/auth/session')
      .then((res) => res.json())
      .then((data) => {
        if (data?.user?.plan === 'paid') {
          setIsPaid(true);
        }
      })
      .catch(() => { });
  }, []);

  const freePlan = PRICING_PLANS.free;
  const careerPlan = PRICING_PLANS.career_plan;
  const loading = internalLoading || rzpLoading;

  const handleCheckout = async () => {
    setInternalLoading(true);
    setErrorMessage(null);

    try {
      // 1. Verify user session
      const sessionRes = await fetch('/api/auth/session');
      const sessionData = await sessionRes.json();
      if (!sessionData?.user) {
        router.push(`/auth?redirect=${encodeURIComponent('/pricing')}`);
        return;
      }

      setInternalLoading(false);

      // 2. Open Razorpay checkout via multi-tenant backend (amount: 1499)
      const result = await initiatePayment({
        amount: 1499,
        currency: 'INR',
        productName: 'CareerChecks - Career Plan',
        description: 'Complete Career Recommendations, College Shortlists & 1-on-1 Mentor Strategy Session',
        prefill: {
          name: sessionData.user.name || undefined,
          contact: sessionData.user.phone || undefined,
        },
        notes: {
          plan: 'career_plan',
          userId: sessionData.user.id,
        },
        themeColor: '#4f46e5',
      });

      if (result.status === 'success') {
        setPaymentSuccess(true);
        setTimeout(() => {
          router.push('/report');
        }, 1500);
      } else if (result.error && result.error !== 'Payment cancelled by user') {
        setErrorMessage(result.error);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Payment didn't go through. You haven't been charged.";
      setErrorMessage(msg);
      setInternalLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50/60 pb-20">
      {/* Header */}
      <header className="border-b border-zinc-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 h-16">
          <BrandLogo href="/" size="sm" />
          <div className="flex items-center gap-3 text-xs">
            <Link href="/report" className="font-semibold text-zinc-600 hover:text-zinc-900">
              View My Report
            </Link>
            <Link
              href="/dashboard"
              className="rounded-full bg-zinc-100 px-3.5 py-1.5 font-semibold text-zinc-800 hover:bg-zinc-200"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Headline */}
      <div className="mx-auto max-w-4xl px-4 sm:px-6 pt-12 pb-8 text-center space-y-3">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200/60 px-3 py-1 text-xs font-bold text-indigo-700">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Simple, Honest Pricing</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-950">
          Invest in lifelong clarity, not guesswork.
        </h1>
        <p className="text-xs sm:text-sm text-zinc-600 max-w-xl mx-auto leading-relaxed">
          Start for free to discover your interests and aptitude. Unlock expert guidance, custom roadmaps, and full career recommendations when you are ready.
        </p>
      </div>

      {/* Failure State Banner */}
      {(errorMessage || rzpError) && (
        <div className="mx-auto max-w-4xl px-4 sm:px-6 mb-6">
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-red-800">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
              <span>
                <strong>Payment issue: </strong> {errorMessage || rzpError}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCheckout}
              className="rounded-full bg-red-600 px-4 py-1.5 font-semibold text-white hover:bg-red-700 shrink-0 flex items-center gap-1.5"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Try Again</span>
            </button>
          </div>
        </div>
      )}

      {/* Success State Banner */}
      {paymentSuccess && (
        <div className="mx-auto max-w-4xl px-4 sm:px-6 mb-6">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center text-xs font-bold text-emerald-800">
            Payment confirmed! Unlocking your full Career Plan report now...
          </div>
        </div>
      )}

      {/* Comparison Cards */}
      <div className="mx-auto max-w-5xl px-4 sm:px-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        {/* Free Plan */}
        <div className="rounded-3xl border border-zinc-200/90 bg-white p-7 flex flex-col justify-between shadow-xs space-y-6">
          <div className="space-y-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-zinc-600">
                {freePlan.name}
              </div>
              <div className="text-3xl font-black text-zinc-950 font-mono mt-1">
                {freePlan.priceFormatted}
              </div>
              <p className="text-xs text-zinc-600 mt-1">{freePlan.description}</p>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-zinc-100 text-xs text-zinc-700">
              {freePlan.features.map((f, i) => (
                <div key={i} className="flex items-center gap-2">
                  {f.included ? (
                    <Check className="h-4 w-4 text-indigo-600 shrink-0" />
                  ) : (
                    <X className="h-4 w-4 text-zinc-300 shrink-0" />
                  )}
                  <span className={f.included ? 'font-medium' : 'text-zinc-600 line-through'}>
                    {f.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <Link
            href="/report"
            className="rounded-full border border-zinc-200 py-3 text-center text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            Access Free Report
          </Link>
        </div>

        {/* Paid Plan */}
        <div className="relative rounded-3xl border-2 border-indigo-600 bg-white p-7 flex flex-col justify-between shadow-md space-y-6">
          <div className="absolute -top-3.5 right-6 rounded-full bg-indigo-600 px-3.5 py-1 text-[11px] font-bold text-white shadow-xs">
            Most Popular
          </div>

          <div className="space-y-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                {careerPlan.name}
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl sm:text-4xl font-black text-zinc-950 font-mono">
                  {careerPlan.priceFormatted}
                </span>
                <span className="text-xs font-semibold text-zinc-600">one-time</span>
              </div>
              <p className="text-xs text-zinc-600 mt-1">{careerPlan.description}</p>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-zinc-100 text-xs text-zinc-800">
              {careerPlan.features.map((f, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span className="font-semibold">{f.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            {isPaid ? (
              <div className="space-y-3">
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-center">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                    <Check className="h-4 w-4 text-emerald-600" />
                    <span>You already own Career Plan (Active)</span>
                  </div>
                  <p className="text-[11px] text-emerald-700 mt-1">
                    Your account has lifetime access to full career reports, college shortlists, and 1-on-1 counselor guidance.
                  </p>
                </div>
                <div className="flex gap-2.5">
                  <Link
                    href="/dashboard"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-indigo-600 py-3 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition-all text-center"
                  >
                    <span>Dashboard</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href="/report"
                    className="flex-1 inline-flex items-center justify-center rounded-full border border-indigo-600 py-3 text-xs font-bold text-indigo-700 hover:bg-indigo-50 transition-all text-center"
                  >
                    <span>View Report</span>
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleCheckout}
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-indigo-600 py-3.5 text-sm font-bold text-white shadow-xs hover:bg-indigo-700 active:scale-95 transition-all disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Processing secure test payment...</span>
                    </>
                  ) : (
                    <>
                      <span>Unlock Career Plan · {careerPlan.priceFormatted}</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>

                <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-600 text-center">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Razorpay Test Mode · 14-day full refund guarantee</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Refund Policy FAQ */}
      <div className="mx-auto max-w-4xl px-4 sm:px-6 pt-16 space-y-6">
        <div className="text-center space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Transparency First
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-zinc-950">Frequently Asked Questions</h2>
        </div>

        <div className="rounded-3xl border border-zinc-200/90 bg-white p-6 sm:p-8 divide-y divide-zinc-100">
          {REFUND_POLICY.faqs.map((faq, i) => (
            <div key={i} className="py-4 first:pt-0 last:pb-0 space-y-1">
              <div className="flex items-start gap-2">
                <HelpCircle className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                <h3 className="text-xs sm:text-sm font-bold text-zinc-900">{faq.q}</h3>
              </div>
              <p className="text-xs text-zinc-600 pl-6 leading-relaxed">{faq.a}</p>
            </div>
          ))}
        </div>
      </div>

      {/* FOOTER */}
      <footer className="mt-20 border-t border-zinc-200 bg-white py-10 text-xs text-zinc-600">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" href="/" />
            <span className="text-zinc-300">|</span>
            <span className="text-zinc-500 font-medium">www.careerchecks.com</span>
          </div>

          <div className="flex items-center gap-2.5 text-zinc-500 text-[11px]">
            <span>Platform & Payments powered by</span>
            <Image
              src="/adx-logo.png"
              alt="ADX - AI Precision. Human Strategy."
              width={100}
              height={25}
              className="h-5 w-auto object-contain opacity-90 hover:opacity-100 transition-opacity"
            />
          </div>

          <div className="text-zinc-500 text-[11px]">
            © 2026 CareerChecks. Razorpay Verified Merchant.
          </div>
        </div>
      </footer>
    </div>
  );
}
