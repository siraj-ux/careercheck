'use client';

import { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { SignupData } from '@/lib/auth/signupSchema';
import { formatOtpCountdown, formatOtpWaitLabel } from '@/lib/auth/otpCooldown';

interface OtpVerifyStepProps {
  fullPhone: string;
  explicitRedirect?: string | null;
  redirectParam: string;
  initialMockNotice?: string | null;
  initialCooldownSeconds?: number;
  editLabel?: string;
  signupData?: SignupData;
  onBack: () => void;
}

export function OtpVerifyStep({
  fullPhone,
  explicitRedirect = null,
  redirectParam,
  initialMockNotice = null,
  initialCooldownSeconds = 30,
  editLabel = 'Wrong WhatsApp number? Edit',
  signupData,
  onBack,
}: OtpVerifyStepProps) {
  const [otp, setOtp] = useState<string[]>(['', '', '', '', '', '']);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const isVerifyingRef = useRef(false);

  const [resendTimer, setResendTimer] = useState(initialCooldownSeconds);
  const canResend = resendTimer <= 0;
  const [resending, setResending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mockNotice, setMockNotice] = useState<string | null>(initialMockNotice);

  useEffect(() => {
    const timer = setTimeout(() => {
      otpRefs.current[0]?.focus();
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  const handleResendOtp = async () => {
    if (!canResend || resending) return;
    setError(null);
    setResending(true);
    try {
      const res = await fetch('/api/auth/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send',
          phone: fullPhone,
          ...(signupData ? { signupData } : {}),
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        if (typeof data.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0) {
          setResendTimer(data.retryAfterSeconds);
          setError(
            `Please wait ${formatOtpWaitLabel(data.retryAfterSeconds)} before requesting another OTP.`
          );
        } else {
          setError(data.error || 'Please wait before requesting another code.');
        }
        return;
      }

      if (data.mockCode) {
        setMockNotice(`Development mode: new verification code is ${data.mockCode}`);
      }

      const nextCooldown =
        typeof data.cooldownSeconds === 'number' && data.cooldownSeconds > 0
          ? data.cooldownSeconds
          : 60;
      setResendTimer(nextCooldown);
      setOtp(['', '', '', '', '', '']);
      otpRefs.current[0]?.focus();
    } catch {
      setError('Failed to resend verification code. Please check your connection.');
    } finally {
      setResending(false);
    }
  };

  const triggerVerify = async (codeToVerify?: string) => {
    const code = codeToVerify || otp.join('');
    if (code.length !== 6 || isVerifyingRef.current) return;

    isVerifyingRef.current = true;
    setError(null);
    setVerifying(true);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const res = await fetch('/api/auth/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify',
          phone: fullPhone,
          code,
          ...(signupData ? { signupData } : {}),
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || 'Incorrect code. Please try again.');
        setVerifying(false);
        isVerifyingRef.current = false;
        return;
      }

      let targetUrl: string;
      if (data.user?.role === 'admin') {
        targetUrl = '/admin';
      } else if (data.user?.role === 'consultant') {
        targetUrl = '/consultant';
      } else if (data.user?.role === 'setter') {
        targetUrl = '/setter';
      } else if (data.requiresConsent) {
        targetUrl = `/auth/consent?redirect=${encodeURIComponent(redirectParam)}`;
      } else if (explicitRedirect) {
        targetUrl = explicitRedirect;
      } else if (data.redirectUrl) {
        targetUrl = data.redirectUrl;
      } else {
        targetUrl = redirectParam || '/onboarding/profile';
      }

      window.location.assign(targetUrl);
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      setError(
        isAbort
          ? 'Verification request timed out. Please check your internet connection and try again.'
          : 'A connection issue prevented verification. Please try again.'
      );
      setVerifying(false);
      isVerifyingRef.current = false;
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    setError(null);
    const cleaned = value.replace(/\D/g, '');

    if (cleaned.length > 1) {
      const pastedDigits = cleaned.slice(0, 6).split('');
      const newOtp = [...otp];
      pastedDigits.forEach((digit, i) => {
        if (i < 6) newOtp[i] = digit;
      });
      setOtp(newOtp);

      const nextFocus = Math.min(pastedDigits.length, 5);
      otpRefs.current[nextFocus]?.focus();

      if (pastedDigits.length === 6) {
        triggerVerify(pastedDigits.join(''));
      }
      return;
    }

    const newOtp = [...otp];
    newOtp[index] = cleaned;
    setOtp(newOtp);

    if (cleaned && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }

    const currentCode = newOtp.join('');
    if (currentCode.length === 6) {
      triggerVerify(currentCode);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      triggerVerify();
    } else if (e.key === 'Backspace') {
      if (!otp[index] && index > 0) {
        otpRefs.current[index - 1]?.focus();
        const newOtp = [...otp];
        newOtp[index - 1] = '';
        setOtp(newOtp);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  return (
    <div>
      <div className="space-y-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {editLabel}
        </button>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-950">
          Enter Verification Code
        </h1>
        <p className="text-sm text-zinc-600 leading-relaxed">
          We sent a 6-digit WhatsApp verification code to{' '}
          <span className="font-semibold text-zinc-900 font-mono">{fullPhone}</span>.
        </p>
      </div>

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

      <div className="mt-8 space-y-6">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-3 text-center sm:text-left">
            6-Digit Security Code
          </label>
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            {otp.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => {
                  otpRefs.current[idx] = el;
                }}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={1}
                value={digit}
                onChange={(e) => handleOtpChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                className="w-12 h-14 sm:w-14 sm:h-16 text-center text-xl sm:text-2xl font-bold font-mono rounded-2xl border-2 border-zinc-200 bg-white text-zinc-900 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-100 focus:outline-none transition-all shadow-2xs"
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs sm:text-sm pt-2">
          <span className="text-zinc-500">Didn&apos;t get the code?</span>
          {canResend ? (
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resending}
              className="font-semibold text-indigo-600 hover:text-indigo-800 underline transition-colors"
            >
              Resend OTP
            </button>
          ) : (
            <span className="font-medium text-zinc-500 font-mono">
              Resend in {formatOtpCountdown(resendTimer)}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => triggerVerify()}
          disabled={verifying || otp.join('').length !== 6}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-indigo-600 py-3.5 px-6 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 active:scale-98 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {verifying ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin" />
              <span>Verifying...</span>
            </>
          ) : (
            <>
              <span>Verify & Continue</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </div>

      <div className="mt-8 pt-6 border-t border-zinc-100 flex items-center justify-between text-xs text-zinc-500">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span>Auto-saves your test progress</span>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="text-zinc-600 hover:text-zinc-900 underline"
        >
          Back
        </button>
      </div>
    </div>
  );
}
