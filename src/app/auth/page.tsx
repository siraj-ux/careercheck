'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowLeft,
  Lock,
  Smartphone,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { AuthReassurancePanel } from '@/components/auth/AuthReassurancePanel';
import { OtpVerifyStep } from '@/components/auth/OtpVerifyStep';
import { BrandLogo } from '@/components/common/BrandLogo';
import {
  extractTenDigitPhone,
  needsStudentIdentityPrompt,
} from '@/lib/auth/signupSchema';
import { formatOtpCountdown } from '@/lib/auth/otpCooldown';

function AuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const explicitRedirect = searchParams.get('redirect');
  const redirectParam = explicitRedirect || '/onboarding/profile';
  const prefillPhoneParam = searchParams.get('phone') || '';
  const alreadyExistsNotice = searchParams.get('alreadyExists') === '1';

  // Step state: 'phone' or 'otp'
  const [step, setStep] = useState<'phone' | 'otp'>('phone');

  // Phone state
  const countryCode = '+91';
  const [phoneNumber, setPhoneNumber] = useState(() =>
    extractTenDigitPhone(prefillPhoneParam)
  );

  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mockNotice, setMockNotice] = useState<string | null>(null);
  const [initialCooldownSeconds, setInitialCooldownSeconds] = useState(30);
  const [sendCooldown, setSendCooldown] = useState(0);

  useEffect(() => {
    if (sendCooldown <= 0) return;
    const interval = setInterval(() => {
      setSendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [sendCooldown]);

  // Check if user is already logged in on mount
  useEffect(() => {
    fetch('/api/auth/session')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.user) {
          if (data.user.role === 'admin') {
            router.replace('/admin');
          } else if (data.user.role === 'consultant') {
            router.replace('/consultant');
          } else if (data.user.role === 'setter') {
            router.replace('/setter');
          } else if (needsStudentIdentityPrompt(data.user)) {
            router.replace(`/auth/consent?redirect=${encodeURIComponent(redirectParam)}`);
          } else {
            router.replace(redirectParam);
          }
        }
      })
      .catch(() => {});
  }, [redirectParam, router]);

  // Clean and format phone number
  const fullPhone = `${countryCode}${phoneNumber.replace(/\D/g, '')}`;
  const signupHref = explicitRedirect
    ? `/signup?redirect=${encodeURIComponent(explicitRedirect)}`
    : '/signup';

  // Handle Send OTP
  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setMockNotice(null);

    const digitsOnly = phoneNumber.replace(/\D/g, '');
    if (digitsOnly.length < 10) {
      setError('Please enter a valid 10-digit WhatsApp number.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send',
          phone: fullPhone,
        }),
      });
      const data = await res.json();

      if (res.status === 404 || data.notRegistered) {
        const query = new URLSearchParams({
          phone: digitsOnly.slice(-10),
          notRegistered: '1',
        });
        if (explicitRedirect) {
          query.set('redirect', explicitRedirect);
        }
        router.replace(`/signup?${query.toString()}`);
        return;
      }

      if (!res.ok || !data.success) {
        if (typeof data.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0) {
          setSendCooldown(data.retryAfterSeconds);
        }
        setError(data.error || 'Failed to send verification code. Please try again.');
        setLoading(false);
        return;
      }

      if (data.mockCode) {
        setMockNotice(`Development mode: your verification code is ${data.mockCode}`);
      }

      setInitialCooldownSeconds(
        typeof data.cooldownSeconds === 'number' && data.cooldownSeconds > 0
          ? data.cooldownSeconds
          : 30
      );
      setStep('otp');
    } catch {
      setError('A network error occurred while connecting to the server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50/70 flex flex-col justify-between">
      {/* Header Bar */}
      <header className="border-b border-zinc-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 h-16">
          <BrandLogo href="/" size="md" />

          <Link
            href="/"
            className="text-xs font-semibold text-zinc-600 hover:text-zinc-900 flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
          </Link>
        </div>
      </header>

      {/* Main Split Section (Desktop 3c Layout) */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: Reassurance Panel */}
          <AuthReassurancePanel />

          {/* Right: Form Card (Variant 1d separate screens) */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-zinc-200/90 p-6 sm:p-10 shadow-xl shadow-zinc-200/40 flex flex-col justify-between">
            {step === 'phone' ? (
              /* SCREEN 1: Phone Entry */
              <div>
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200/70">
                    <Smartphone className="h-3.5 w-3.5" />
                    <span>WhatsApp Verification</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-950">
                    Sign in or Create Account
                  </h1>
                  <p className="text-sm text-zinc-600 leading-relaxed">
                    Enter your WhatsApp number to get a 6-digit WhatsApp verification code. No passwords required.
                  </p>
                </div>

                {alreadyExistsNotice && !error && (
                  <div className="mt-6 flex items-start gap-3 rounded-2xl bg-indigo-50 p-4 border border-indigo-200 text-indigo-900 text-xs sm:text-sm">
                    <CheckCircle2 className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
                    <div>
                      You already have an account with this WhatsApp number. Verify with WhatsApp OTP to sign in.
                    </div>
                  </div>
                )}

                {error && (
                  <div className="mt-6 flex items-start gap-3 rounded-2xl bg-red-50 p-4 border border-red-200 text-red-800 text-xs sm:text-sm">
                    <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                    <div>{error}</div>
                  </div>
                )}

                {mockNotice && (
                  <div className="mt-4 flex items-start gap-3 rounded-2xl bg-indigo-50 p-3.5 border border-indigo-200 text-indigo-900 text-xs">
                    <CheckCircle2 className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div>{mockNotice}</div>
                  </div>
                )}

                <form onSubmit={handleSendOtp} className="mt-8 space-y-6">
                  <div>
                    <label htmlFor="phone-input" className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-2">
                      WhatsApp Number
                    </label>
                    <div className="flex rounded-2xl border border-zinc-300 focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-100 overflow-hidden shadow-2xs transition-all">
                      <div className="flex items-center gap-1 bg-zinc-50 px-3.5 border-r border-zinc-200 text-sm font-semibold text-zinc-700 select-none">
                        <span>🇮🇳</span>
                        <span>{countryCode}</span>
                      </div>
                      <input
                        id="phone-input"
                        type="tel"
                        inputMode="numeric"
                        autoFocus
                        value={phoneNumber}
                        onChange={(e) => {
                          setPhoneNumber(e.target.value);
                          if (sendCooldown > 0) setSendCooldown(0);
                        }}
                        placeholder="98765 43210"
                        maxLength={14}
                        className="w-full px-4 py-3.5 text-base sm:text-lg font-medium text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                      />
                    </div>
                    <p className="mt-2 text-xs text-zinc-500">
                      Enter your 10-digit WhatsApp number. We will send a 6-digit verification code on WhatsApp.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || sendCooldown > 0 || phoneNumber.replace(/\D/g, '').length < 10}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-indigo-600 py-3.5 px-6 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 active:scale-98 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <span>Sending WhatsApp Code...</span>
                      </>
                    ) : sendCooldown > 0 ? (
                      <span className="font-mono">Wait {formatOtpCountdown(sendCooldown)} to resend</span>
                    ) : (
                      <>
                        <span>Send WhatsApp OTP</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-8 pt-6 border-t border-zinc-100 space-y-3 text-center sm:text-left">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-center justify-center sm:justify-start gap-2 text-zinc-500">
                      <Lock className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Your WhatsApp number is strictly private and never sold.</span>
                    </div>
                    <Link
                      href={signupHref}
                      className="font-semibold text-indigo-600 hover:text-indigo-800 shrink-0"
                    >
                      New student? Sign up
                    </Link>
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    By signing in, you agree to our Terms of Service and Privacy Policy.
                  </p>
                </div>
              </div>
            ) : (
              <OtpVerifyStep
                fullPhone={fullPhone}
                explicitRedirect={explicitRedirect}
                redirectParam={redirectParam}
                initialMockNotice={mockNotice}
                initialCooldownSeconds={initialCooldownSeconds}
                onBack={() => {
                  setStep('phone');
                  setError(null);
                }}
              />
            )}
          </div>
        </div>
      </main>

      {/* Footer copyright */}
      <footer className="border-t border-zinc-200/80 py-4 text-center text-xs text-zinc-400">
        © 2026 CareerChecks. Calm, independent student guidance.
      </footer>
    </div>
  );
}

function AuthSkeleton() {
  return (
    <div className="min-h-screen bg-zinc-50/70 flex items-center justify-center p-6">
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
        <span className="text-sm font-medium text-zinc-600">Loading secure sign in...</span>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <AuthContent />
    </Suspense>
  );
}
