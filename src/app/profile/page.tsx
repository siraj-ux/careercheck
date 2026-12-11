'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Edit3,
  GraduationCap,
  MapPin,
  Phone,
  RefreshCw,
  Save,
  ShieldCheck,
  User,
  Users,
  AlertCircle,
  FileText,
  ExternalLink,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import {
  EducationLevel,
  MarklistMeta,
  RegisteringAs,
  SCHOOL_STANDARDS,
  TermMarkEntry,
  TermMarksType,
  UG_COURSES,
  UG_YEARS,
  UgCourse,
  formatEducationSummary,
  formatTermMarksSummary,
  signupDataSchema,
} from '@/lib/auth/signupSchema';

interface ProfileUser {
  id: string;
  phone: string;
  role: string;
  name: string | null;
  level: 'UG' | 'PG' | null;
  plan: 'free' | 'paid';
  dob: string | null;
  place: string | null;
  registeringAs: RegisteringAs | null;
  educationLevel: EducationLevel | null;
  currentClass: number | null;
}

interface StudentProfileData {
  board?: string | null;
  stream?: string | null;
  marksPercent?: number | null;
  academicCompleted?: boolean | null;
  termMarksType?: TermMarksType | null;
  termMarks?: TermMarkEntry[];
  marklists?: MarklistMeta[];
  marklist?: MarklistMeta | null;
  pgDegree?: string | null;
  pgSpecialisation?: string | null;
  pgCgpaOrPercent?: string | null;
  interests?: string[];
  preferredCities?: string[];
  budgetBand?: string | null;
}

export default function StudentProfilePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<ProfileUser | null>(null);
  const [profile, setProfile] = useState<StudentProfileData | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Edit form state
  const [name, setName] = useState('');
  const [registeringAs, setRegisteringAs] = useState<RegisteringAs>('student');
  const [educationLevel, setEducationLevel] = useState<EducationLevel | ''>('');
  const [standard, setStandard] = useState('');
  const [ugCourse, setUgCourse] = useState<UgCourse | ''>('');
  const [ugYear, setUgYear] = useState('');
  const [place, setPlace] = useState('');
  const [dob, setDob] = useState('');
  const [maxDate, setMaxDate] = useState<string | undefined>(undefined);

  const populateForm = useCallback((u: ProfileUser, p: StudentProfileData | null) => {
    setName(u.name || '');
    setRegisteringAs(u.registeringAs || 'student');
    setEducationLevel(u.educationLevel || '');
    if (u.educationLevel === 'School') {
      setStandard(u.currentClass ? String(u.currentClass) : '');
      setUgCourse('');
      setUgYear('');
    } else if (u.educationLevel === 'UG') {
      const matchedCourse = UG_COURSES.find((c) => c === p?.pgDegree) || '';
      setUgCourse(matchedCourse);
      setUgYear(u.currentClass ? String(u.currentClass) : '');
      setStandard('');
    } else {
      setStandard('');
      setUgCourse('');
      setUgYear('');
    }
    setPlace(u.place || '');
    setDob(u.dob || '');
  }, []);

  const loadProfile = useCallback(() => {
    fetch('/api/profile')
      .then((res) => {
        if (res.status === 401) {
          router.replace('/auth?redirect=/profile');
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!data) return;
        if (!data.success || !data.user) {
          setError('Unable to load your profile right now.');
          setLoading(false);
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
        setUser(data.user);
        setProfile(data.profile || null);
        populateForm(data.user, data.profile || null);
        setMaxDate(new Date().toISOString().split('T')[0]);
        setLoading(false);
      })
      .catch(() => {
        setError('A network error occurred while loading your profile.');
        setLoading(false);
      });
  }, [populateForm, router]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    loadProfile();
  };

  const minDate = '1950-01-01';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaveMessage(null);

    const parsed = signupDataSchema.safeParse({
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
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Please check all required fields.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: parsed.data.name,
          registeringAs: parsed.data.registeringAs,
          educationLevel: parsed.data.educationLevel,
          currentClass: parsed.data.currentClass,
          course: parsed.data.educationLevel === 'UG' ? parsed.data.course ?? null : null,
          place: parsed.data.place ?? null,
          dob: parsed.data.dob ?? null,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setFormError(
          typeof data.error === 'string' ? data.error : 'Failed to update profile details.'
        );
        return;
      }

      if (data.user) {
        setUser(data.user);
      }
      setProfile((prev) => ({
        ...(prev || {}),
        pgDegree: parsed.data.educationLevel === 'UG' ? parsed.data.course ?? null : null,
      }));
      setIsEditing(false);
      setSaveMessage('Profile updated successfully.');
    } catch {
      setFormError('Network error while saving your profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
          <span className="text-xs font-semibold text-zinc-600">Loading your profile...</span>
        </div>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-3xl border border-zinc-200 bg-white p-6 text-center space-y-3 shadow-xs">
          <AlertCircle className="h-7 w-7 text-amber-600 mx-auto" />
          <h1 className="text-base font-bold text-zinc-950">Profile Unavailable</h1>
          <p className="text-xs text-zinc-600">{error || 'Please sign in again to view your profile.'}</p>
          <div className="flex justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={handleRetry}
              className="rounded-full border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              Retry
            </button>
            <Link
              href="/dashboard"
              className="rounded-full bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const educationSummary = formatEducationSummary({
    educationLevel: user.educationLevel,
    currentClass: user.currentClass,
    course: profile?.pgDegree ?? null,
    level: user.level,
  });

  return (
    <div className="min-h-screen bg-zinc-50/70 pb-16">
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-6 h-16">
          <div className="flex items-center gap-3">
            <BrandLogo href="/" size="sm" />
            <span className="text-zinc-300">/</span>
            <span className="text-xs font-semibold text-zinc-700 bg-zinc-100 px-2.5 py-0.5 rounded-full">
              My Profile
            </span>
          </div>

          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-4 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 transition-all"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Dashboard</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 sm:px-6 pt-8 space-y-6">
        {saveMessage && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{saveMessage}</span>
          </div>
        )}

        {/* Primary Signup & Personal Details Card */}
        <section className="rounded-3xl border border-zinc-200/90 bg-white p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 pb-5">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700 font-bold text-lg">
                {user.name ? user.name[0].toUpperCase() : 'S'}
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-zinc-950">
                  {user.name || 'Student Profile'}
                </h1>
                <p className="text-xs text-zinc-600 mt-0.5">
                  Account & signup details used across your assessment and guidance sessions.
                </p>
              </div>
            </div>

            {!isEditing && (
              <button
                type="button"
                onClick={() => {
                  populateForm(user, profile);
                  setMaxDate(new Date().toISOString().split('T')[0]);
                  setFormError(null);
                  setSaveMessage(null);
                  setIsEditing(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-95 transition-all self-start sm:self-auto"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Profile</span>
              </button>
            )}
          </div>

          {!isEditing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/50 p-4 space-y-1">
                <div className="text-zinc-500 font-medium flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Full Name</span>
                </div>
                <div className="text-sm font-bold text-zinc-950">{user.name || 'Not added'}</div>
              </div>

              <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/50 p-4 space-y-1">
                <div className="text-zinc-500 font-medium flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Mobile Number</span>
                </div>
                <div className="text-sm font-bold text-zinc-950 font-mono">{user.phone}</div>
              </div>

              <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/50 p-4 space-y-1">
                <div className="text-zinc-500 font-medium flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Registered As</span>
                </div>
                <div className="text-sm font-bold text-zinc-950 capitalize">
                  {user.registeringAs || 'Student'}
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/50 p-4 space-y-1">
                <div className="text-zinc-500 font-medium flex items-center gap-1.5">
                  <GraduationCap className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Education Level</span>
                </div>
                <div className="text-sm font-bold text-zinc-950">
                  {educationSummary || user.level || 'Not set'}
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/50 p-4 space-y-1">
                <div className="text-zinc-500 font-medium flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Place</span>
                </div>
                <div className="text-sm font-bold text-zinc-950">{user.place || 'Not added'}</div>
              </div>

              <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/50 p-4 space-y-1">
                <div className="text-zinc-500 font-medium flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Date of Birth</span>
                </div>
                <div className="text-sm font-bold text-zinc-950 font-mono">
                  {user.dob || 'Not added'}
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              {formError && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
                  <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-2">
                  I am registering as
                </span>
                <div
                  role="radiogroup"
                  aria-label="I am registering as"
                  className="grid grid-cols-2 gap-2.5 rounded-2xl bg-zinc-100/80 p-1.5 border border-zinc-200/80 max-w-md"
                >
                  {(['student', 'parent'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      role="radio"
                      aria-checked={registeringAs === opt}
                      onClick={() => setRegisteringAs(opt)}
                      className={`flex items-center justify-center gap-2 rounded-xl py-2 px-4 text-xs font-semibold capitalize transition-all ${
                        registeringAs === opt
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-zinc-700 hover:bg-white/70'
                      }`}
                    >
                      <span>{opt}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="profile-name-input"
                    className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="profile-name-input"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm font-medium rounded-xl border border-zinc-300 text-zinc-900 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-education-level"
                    className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5"
                  >
                    Education Level
                  </label>
                  <select
                    id="profile-education-level"
                    required
                    value={educationLevel}
                    onChange={(e) => {
                      const val = e.target.value as EducationLevel | '';
                      setEducationLevel(val);
                      setStandard('');
                      setUgCourse('');
                      setUgYear('');
                    }}
                    className="w-full px-4 py-2.5 text-sm font-medium rounded-xl border border-zinc-300 text-zinc-900 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
                  >
                    <option value="">Select Education Level</option>
                    <option value="School">School</option>
                    <option value="UG">UG</option>
                  </select>
                </div>
              </div>

              {educationLevel === 'School' && (
                <div>
                  <label
                    htmlFor="profile-standard"
                    className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5"
                  >
                    Standard / Class
                  </label>
                  <select
                    id="profile-standard"
                    required
                    value={standard}
                    onChange={(e) => setStandard(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm font-medium rounded-xl border border-zinc-300 text-zinc-900 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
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
                      htmlFor="profile-ug-course"
                      className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5"
                    >
                      Course
                    </label>
                    <select
                      id="profile-ug-course"
                      required
                      value={ugCourse}
                      onChange={(e) => setUgCourse(e.target.value as UgCourse | '')}
                      className="w-full px-4 py-2.5 text-sm font-medium rounded-xl border border-zinc-300 text-zinc-900 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
                    >
                      <option value="">Select Course</option>
                      {UG_COURSES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="profile-ug-year"
                      className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5"
                    >
                      Current Year
                    </label>
                    <select
                      id="profile-ug-year"
                      required
                      value={ugYear}
                      onChange={(e) => setUgYear(e.target.value)}
                      className="w-full px-4 py-2.5 text-sm font-medium rounded-xl border border-zinc-300 text-zinc-900 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="profile-place-input"
                    className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5"
                  >
                    Place (Optional)
                  </label>
                  <input
                    id="profile-place-input"
                    type="text"
                    maxLength={120}
                    value={place}
                    onChange={(e) => setPlace(e.target.value)}
                    placeholder="City, town, or district"
                    className="w-full px-4 py-2.5 text-sm font-medium rounded-xl border border-zinc-300 text-zinc-900 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-dob-input"
                    className="block text-xs font-bold uppercase tracking-wider text-zinc-700 mb-1.5"
                  >
                    Date of Birth (Optional)
                  </label>
                  <input
                    id="profile-dob-input"
                    type="date"
                    min={minDate}
                    max={maxDate}
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm font-medium rounded-xl border border-zinc-300 text-zinc-900 bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => {
                    populateForm(user, profile);
                    setFormError(null);
                    setIsEditing(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 px-5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-6 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-3.5 w-3.5" />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Academic & Onboarding Intake Summary Card */}
        <section className="rounded-3xl border border-zinc-200/90 bg-white p-6 sm:p-8 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-zinc-950">Academic & Career Preferences</h2>
              <p className="text-xs text-zinc-600 mt-0.5">
                Used to match courses, colleges, and counselor recommendations.
              </p>
            </div>
            <Link
              href="/onboarding/profile"
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 self-start sm:self-auto"
            >
              <Edit3 className="h-3.5 w-3.5 text-indigo-600" />
              <span>Edit Intake Preferences</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-2xl bg-zinc-50 border border-zinc-100 p-3.5">
              <div className="text-zinc-500">Assessment Track</div>
              <div className="font-semibold text-zinc-900 mt-0.5">{user.level || 'Not set'}</div>
            </div>
            <div className="rounded-2xl bg-zinc-50 border border-zinc-100 p-3.5">
              <div className="text-zinc-500">Board &amp; Stream / Degree</div>
              <div className="font-semibold text-zinc-900 mt-0.5">
                {profile?.board
                  ? `${profile.board}${profile.stream ? ` · ${profile.stream}` : ''}`
                  : profile?.pgDegree || 'Not set'}
              </div>
              {profile?.termMarks && profile.termMarks.length > 0 ? (
                <div className="text-[11px] text-zinc-600 mt-1">
                  {formatTermMarksSummary(profile.termMarks)}
                </div>
              ) : profile?.marksPercent != null ? (
                <div className="text-[11px] text-zinc-600 mt-1">Marks: {profile.marksPercent}%</div>
              ) : null}
            </div>
            <div className="rounded-2xl bg-zinc-50 border border-zinc-100 p-3.5">
              <div className="text-zinc-500">Top Interests</div>
              <div className="font-semibold text-zinc-900 mt-0.5">
                {profile?.interests && profile.interests.length > 0
                  ? profile.interests.join(', ')
                  : 'Not set'}
              </div>
            </div>
            <div className="rounded-2xl bg-zinc-50 border border-zinc-100 p-3.5">
              <div className="text-zinc-500">Preferred Cities &amp; Budget</div>
              <div className="font-semibold text-zinc-900 mt-0.5">
                {profile?.preferredCities && profile.preferredCities.length > 0
                  ? `${profile.preferredCities.join(', ')}${profile.budgetBand ? ` · ${profile.budgetBand}` : ''}`
                  : 'Not set'}
              </div>
            </div>
          </div>

          {((profile?.marklists && profile.marklists.length > 0) || profile?.marklist) && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-zinc-700">Uploaded Marklists</div>
              {(profile.marklists && profile.marklists.length > 0
                ? profile.marklists
                : profile.marklist
                  ? [profile.marklist]
                  : []
              ).map((m) => (
                <div
                  key={m.id || m.fileName}
                  className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/50 px-4 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 text-emerald-700 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-semibold text-zinc-900 truncate">
                        {m.marklistName || m.fileName}
                      </div>
                      {m.marklistName && m.fileName && (
                        <div className="text-[11px] text-zinc-500 truncate">{m.fileName}</div>
                      )}
                    </div>
                  </div>
                  <a
                    href={
                      m.id
                        ? `/api/profile/marklist?marklistId=${encodeURIComponent(m.id)}`
                        : '/api/profile/marklist'
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline shrink-0"
                  >
                    <span>View</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 flex items-center gap-2 text-[11px] text-zinc-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>Your personal profile is private and shared only with your assigned CareerChecks counselor.</span>
          </div>
        </section>
      </main>
    </div>
  );
}
