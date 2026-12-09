'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { needsStudentIdentityPrompt } from '@/lib/auth/signupSchema';
import { useAuthSession } from '@/hooks/useAuthSession';

interface TakeFreeTestCtaProps {
  className?: string;
  variant?: 'hero' | 'pricing' | 'footer';
  label?: string;
}

export function TakeFreeTestCta({
  className,
  variant = 'hero',
  label = 'Take the free test',
}: TakeFreeTestCtaProps) {
  const { user } = useAuthSession();

  if (user?.hasCompletedTest) {
    return null;
  }

  let targetHref = '/auth?redirect=/onboarding/profile';
  let buttonLabel = label;

  if (user) {
    if (user.plan === 'paid') {
      targetHref = '/dashboard';
      if (label === 'Take the free test') {
        buttonLabel = 'Go to Dashboard';
      }
    } else if (needsStudentIdentityPrompt(user)) {
      targetHref = '/auth/consent?redirect=/onboarding/profile';
    } else {
      targetHref = '/onboarding/profile';
    }
  }

  if (variant === 'pricing') {
    return (
      <Link
        href={targetHref}
        className={
          className ||
          'w-full inline-flex items-center justify-center gap-2 rounded-full border-2 border-[#004C99] bg-white px-6 py-3.5 text-sm font-bold text-[#004C99] hover:bg-[#EBF3FB] transition-colors shadow-2xs'
        }
      >
        {buttonLabel}
      </Link>
    );
  }

  return (
    <Link
      href={targetHref}
      className={
        className ||
        'w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full bg-[#6ABF4E] hover:bg-[#54A03A] px-8 py-4 text-base font-bold text-white shadow-md hover:shadow-lg active:scale-98 transition-all'
      }
    >
      <span>{buttonLabel}</span>
      <ArrowRight className="h-5 w-5" />
    </Link>
  );
}
