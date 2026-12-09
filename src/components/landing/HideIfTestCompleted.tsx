'use client';

import React from 'react';
import { useAuthSession } from '@/hooks/useAuthSession';

interface HideIfTestCompletedProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function HideIfTestCompleted({
  children,
  fallback = null,
}: HideIfTestCompletedProps) {
  const { user } = useAuthSession();

  if (user?.hasCompletedTest) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
