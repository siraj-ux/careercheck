'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  GraduationCap,
  Lock,
  MapPin,
  RefreshCw,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import { AuthReassurancePanel } from '@/components/auth/AuthReassurancePanel';
import { OtpVerifyStep } from '@/components/auth/OtpVerifyStep';
import { BrandLogo } from '@/components/common/BrandLogo';
import {
  EducationLevel,
  RegisteringAs,
  SCHOOL_STANDARDS,
  SignupData,
  UG_COURSES,
  UG_YEARS,
  UgCourse,
  extractTenDigitPhone,
  needsStudentIdentityPrompt,
  signupDataSchema,
} from '@/lib/auth/signupSchema';
import { formatOtpCountdown } from '@/lib/auth/otpCooldown';

function SignupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const explicitRedirect = searchParams.get('redirect');
  const redirectParam = explicitRedirect || '/onboarding/profile';
  const prefillPhoneParam = searchParams.get('phone') || '';
  const notRegisteredNotice = searchParams.get('notRegistered') === '1';

  const [step, setStep] = useState<'form' | 'otp'>('form');

  // Form fields
  const [registeringAs, setRegisteringAs] = useState<RegisteringAs>('student');
  const [name, setName] = useState('');
  const countryCode = '+91';
  const [phoneNumber, setPhoneNumber] = useState(() =>
    extractTenDigitPhone(prefillPhoneParam)
  );
  const [dob, setDob] = useState('');
  const [educationLevel, setEducationLevel] = useState<EducationLevel | ''>('');
  const [standard, setStandard] = useState<string>('');
  const [ugCourse, setUgCourse] = useState<UgCourse | ''>('');
  const [ugYear, setUgYear] = useState<string>('');
  const [showAdditionalDetails, setShowAdditionalDetails] = useState(false);
  const [place, setPlace] = useState('');

  const [validatedSignup, setValidatedSignup] = useState<SignupData | null>(null);
  const [maxDate, setMaxDate] = useState<string | undefined>(undefined);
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

  useEffect(() => {
    fetch('/api/auth/session')
      .then((res) => res.json())
      .then((data) => {
        setMaxDate(new Date().toISOString().split('T')[0]);
        if (data.success && data.user) {
          if (data.user.role === 'admin') {
            router.replace('/admin');
          } else if (data.user.role === 'consultant') {
            router.replace('/consultant');
          } else if (data.user.role === 'setter') {
            router.replace('/setter');
          } else if (!needsStudentIdentityPrompt(data.user)) {
            router.replace(redirectParam);
          }
        }
      })
      .catch(() => {
        setMaxDate(new Date().toISOString().split('T')[0]);
      });
  }, [redirectParam, router]);

  const minDate = '1950-01-01';
  const fullPhone = `${countryCode}${phoneNumber.replace(/\D/g, '')}`;

  const handleEducationLevelChange = (val: EducationLevel | '') => {
    setEducationLevel(val);
    setStandard('');
    setUgCourse('');
    setUgYear('');
    setError(null);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMockNotice(null);

    const digitsOnly = phoneNumber.replace(/\D/g, '');
    if (digitsOnly.length < 10) {
      setError('Please enter a valid 10-digit WhatsApp number.');
      return;
    }

    const rawSignupPayload = {
      name,
      dob: dob.trim() || undefined,
      registeringAs,
      educationLevel: educationLevel || undefined,
      currentClass:
        educationLevel === 'School'
          ? Number(standard)
          : educationLevel === 'UG'
            ? Number(ugYear)
            : 0,
      course: educationLevel === 'UG' && ugCourse ? ugCourse : undefined,
      place: place.trim() || undefined,
    };

    const parsed = signupDataSchema.safeParse(rawSignupPayload);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setError(firstIssue?.message || 'Please complete all required signup fields.');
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
          signupData: parsed.data,
        }),
      });
      const data = await res.json();

      if (res.status === 409 || data.alreadyExists) {
        const query = new URLSearchParams({
          phone: digitsOnly.slice(-10),
          alreadyExists: '1',
        });
        if (explicitRedirect) {
          query.set('redirect', explicitRedirect);
        }
        router.replace(`/auth?${query.toString()}`);
        return;
      }

      if (!res.ok || !data.success) {
        if (typeof data.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0) {
          setSendCooldown(data.retryAfterSeconds);
        }
        setError(data.error || 'Failed to send verification code. Please try again.');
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
      setValidatedSignup(parsed.data);
      setStep('otp');
    } catch {
      setError('A network error occurred while connecting to the server.');
    } finally {
      setLoading(false);
    }
  };

  const loginHref = redirectParam
    ? `/auth?redirect=${encodeURIComponent(redirectParam)}`
    : '/auth';

  return (
    <div className="min-h-screen bg-zinc-50/70 flex flex-col justify-between">
      {/* Header Bar */}
      <header className="border-b border-zinc-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 h-16">
          <BrandLogo href="/" size="md" />

          <div className="flex items-center gap-4">
            <Link
              href={loginHref}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors"
            >
              Already have an account? Log in
            </Link>
            <Link
              href="/"
              className="hidden sm:flex text-xs font-semibold text-zinc-600 hover:text-zinc-900 items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
            </Link>
          </div>
        </div>
      </header>

      {/* Main Split Section */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <AuthReassurancePanel />

          <div className="lg:col-span-7 bg-white rounded-3xl border border-zinc-200/90 p-6 sm:p-10 shadow-xl shadow-zinc-200/40 flex flex-col justify-between">
            {step === 'form' ? (
              <div>
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Create Student Account</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-950">
                    Sign up for CareerChecks
                  </h1>
                  <p className="text-sm text-zinc-600 leading-relaxed">
                    Tell us a few details, verify your WhatsApp number with an OTP, and start right away.
                  </p>
                </div>

                {notRegisteredNotice && !error && (
                  <div className="mt-6 flex items-start gap-3 rounded-2xl bg-indigo-50 p-4 border border-indigo-200 text-indigo-900 text-xs sm:text-sm">
                    <CheckCircle2 className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
                    <div>
                      No account was found with this mobile number. Please complete your signup details below.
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

                <form onSubmit={handleSubmitForm} className="mt-7 space-y-5">
                  {/* Registering As Toggle */}
                  <div>
                    <span className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-2">
                      I am registering as
                    </span>
                    <div
                      role="radiogroup"
                      aria-label="I am registering as"
                      className="grid grid-cols-2 gap-2.5 rounded-2xl bg-zinc-100/80 p-1.5 border border-zinc-200/80"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={registeringAs === 'student'}
                        onClick={() => setRegisteringAs('student')}
                        className={`flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-xs sm:text-sm font-semibold transition-all ${
                          registeringAs === 'student'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-zinc-700 hover:bg-white/70'
                        }`}
                      >
                        <User className="h-4 w-4" />
                        <span>Student</span>
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={registeringAs === 'parent'}
                        onClick={() => setRegisteringAs('parent')}
                        className={`flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-xs sm:text-sm font-semibold transition-all ${
                          registeringAs === 'parent'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-zinc-700 hover:bg-white/70'
                        }`}
                      >
                        <Users className="h-4 w-4" />
                        <span>Parent</span>
                      </button>
                    </div>
                  </div>

                  {/* Full Name */}
                  <div>
                    <label
                      htmlFor="signup-name-input"
                      className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5"
                    >
                      {registeringAs === 'parent' ? "Student's Full Name" : 'Full Name'}
                    </label>
                    <div className="relative">
                      <input
                        id="signup-name-input"
                        type="text"
                        required
                        minLength={2}
                        maxLength={100}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={
                          registeringAs === 'parent'
                            ? "Enter student's full name"
                            : 'Enter your full name'
                        }
                        className="w-full px-4 py-3 pr-10 text-sm sm:text-base font-medium rounded-2xl border border-zinc-300 text-zinc-900 bg-white placeholder:text-zinc-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none transition-all shadow-2xs"
                      />
                      <User className="absolute right-3.5 top-3.5 h-4 w-4 text-zinc-400 pointer-events-none" />
                    </div>
                  </div>

                  {/* WhatsApp Number */}
                  <div>
                    <label
                      htmlFor="signup-phone-input"
                      className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5"
                    >
                      WhatsApp Number
                    </label>
                    <div className="flex rounded-2xl border border-zinc-300 focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-100 overflow-hidden shadow-2xs transition-all">
                      <div className="flex items-center gap-1 bg-zinc-50 px-3.5 border-r border-zinc-200 text-xs sm:text-sm font-semibold text-zinc-700 select-none">
                        <span>🇮🇳</span>
                        <span>{countryCode}</span>
                      </div>
                      <input
                        id="signup-phone-input"
                        type="tel"
                        inputMode="numeric"
                        required
                        value={phoneNumber}
                        onChange={(e) => {
                          setPhoneNumber(e.target.value);
                          if (sendCooldown > 0) setSendCooldown(0);
                        }}
                        placeholder="98765 43210"
                        maxLength={14}
                        className="w-full px-4 py-3 text-sm sm:text-base font-medium text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-zinc-500">
                      We will send your 6-digit verification code on WhatsApp.
                    </p>
                  </div>

                  {/* Education Level */}
                  <div className="space-y-4">
                    <div>
                      <label
                        htmlFor="signup-education-level"
                        className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5"
                      >
                        Education Level
                      </label>
                      <div className="relative">
                        <select
                          id="signup-education-level"
                          required
                          value={educationLevel}
                          onChange={(e) =>
                            handleEducationLevelChange(e.target.value as EducationLevel | '')
                          }
                          className="w-full appearance-none px-4 py-3 pr-10 text-sm sm:text-base font-medium rounded-2xl border border-zinc-300 text-zinc-900 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none transition-all shadow-2xs"
                        >
                          <option value="">Select Education Level</option>
                          <option value="School">School</option>
                          <option value="UG">UG</option>
                        </select>
                        <GraduationCap className="absolute right-3.5 top-3.5 h-4 w-4 text-zinc-400 pointer-events-none" />
                      </div>
                    </div>

                    {educationLevel === 'School' && (
                      <div>
                        <label
                          htmlFor="signup-standard"
                          className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5"
                        >
                          Standard / Class
                        </label>
                        <select
                          id="signup-standard"
                          required
                          value={standard}
                          onChange={(e) => setStandard(e.target.value)}
                          className="w-full px-4 py-3 text-sm sm:text-base font-medium rounded-2xl border border-zinc-300 text-zinc-900 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none transition-all shadow-2xs"
                        >
                          <option value="">Select Standard / Class</option>
                          {SCHOOL_STANDARDS.map((item) => (
                            <option key={item.value} value={item.value}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {educationLevel === 'UG' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="signup-ug-course"
                            className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5"
                          >
                            Course
                          </label>
                          <select
                            id="signup-ug-course"
                            required
                            value={ugCourse}
                            onChange={(e) => setUgCourse(e.target.value as UgCourse | '')}
                            className="w-full px-4 py-3 text-sm sm:text-base font-medium rounded-2xl border border-zinc-300 text-zinc-900 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none transition-all shadow-2xs"
                          >
                            <option value="">Select Course</option>
                            {UG_COURSES.map((courseName) => (
                              <option key={courseName} value={courseName}>
                                {courseName}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="signup-ug-year"
                            className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5"
                          >
                            Current Year
                          </label>
                          <select
                            id="signup-ug-year"
                            required
                            value={ugYear}
                            onChange={(e) => setUgYear(e.target.value)}
                            className="w-full px-4 py-3 text-sm sm:text-base font-medium rounded-2xl border border-zinc-300 text-zinc-900 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none transition-all shadow-2xs"
                          >
                            <option value="">Select Current Year</option>
                            {UG_YEARS.map((item) => (
                              <option key={item.value} value={item.value}>
                                {item.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Additional Details (Optional Dropdown) -> Place */}
                  <div className="rounded-2xl border border-zinc-200/90 bg-zinc-50/50 overflow-hidden">
                    <button
                      type="button"
                      aria-expanded={showAdditionalDetails}
                      onClick={() => setShowAdditionalDetails((prev) => !prev)}
                      className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-100/70 transition-colors"
                    >
                      <span>Additional Details (Optional)</span>
                      <ChevronDown
                        className={`h-4 w-4 text-zinc-500 transition-transform duration-200 ${
                          showAdditionalDetails ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {showAdditionalDetails && (
                      <div className="px-4 pb-4 pt-3 border-t border-zinc-200/70 bg-white grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="signup-place-input"
                            className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5"
                          >
                            Place
                          </label>
                          <div className="relative">
                            <input
                              id="signup-place-input"
                              type="text"
                              maxLength={120}
                              value={place}
                              onChange={(e) => setPlace(e.target.value)}
                              placeholder="City, town, or district"
                              className="w-full px-4 py-2.5 pr-10 text-sm font-medium rounded-xl border border-zinc-300 text-zinc-900 bg-white placeholder:text-zinc-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none transition-all"
                            />
                            <MapPin className="absolute right-3.5 top-3 h-4 w-4 text-zinc-400 pointer-events-none" />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="signup-dob-input"
                            className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5"
                          >
                            Date of Birth
                          </label>
                          <div className="relative">
                            <input
                              id="signup-dob-input"
                              type="date"
                              min={minDate}
                              max={maxDate}
                              value={dob}
                              onChange={(e) => setDob(e.target.value)}
                              className="w-full px-3.5 py-2.5 text-sm font-medium rounded-xl border border-zinc-300 text-zinc-900 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none transition-all"
                            />
                            <Calendar className="hidden sm:block absolute right-3.5 top-3 h-4 w-4 text-zinc-400 pointer-events-none" />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loading || sendCooldown > 0}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-indigo-600 py-3.5 px-6 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 active:scale-98 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <span>Sending WhatsApp Verification Code...</span>
                      </>
                    ) : sendCooldown > 0 ? (
                      <span className="font-mono">Wait {formatOtpCountdown(sendCooldown)} to resend</span>
                    ) : (
                      <>
                        <span>Verify WhatsApp & Create Account</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-6 pt-5 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-zinc-500">
                  <div className="flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    <span>Your details are kept private and never sold.</span>
                  </div>
                  <Link
                    href={loginHref}
                    className="font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    Already registered? Log in
                  </Link>
                </div>
              </div>
            ) : (
              <OtpVerifyStep
                fullPhone={fullPhone}
                explicitRedirect={explicitRedirect}
                redirectParam={redirectParam}
                initialMockNotice={mockNotice}
                initialCooldownSeconds={initialCooldownSeconds}
                editLabel="Edit signup details or WhatsApp number"
                signupData={validatedSignup ?? undefined}
                onBack={() => {
                  setStep('form');
                  setError(null);
                }}
              />
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-zinc-200/80 py-4 text-center text-xs text-zinc-400">
        © 2026 CareerChecks. Calm, independent student guidance.
      </footer>
    </div>
  );
}

function SignupSkeleton() {
  return (
    <div className="min-h-screen bg-zinc-50/70 flex items-center justify-center p-6">
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
        <span className="text-sm font-medium text-zinc-600">Loading signup form...</span>
      </div>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<SignupSkeleton />}>
      <SignupContent />
    </Suspense>
  );
}
