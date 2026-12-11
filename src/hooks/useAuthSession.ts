'use client';

import { useState, useEffect } from 'react';

export interface ClientSessionUser {
  id: string;
  name: string | null;
  phone: string;
  role: 'visitor' | 'student' | 'consultant' | 'setter' | 'admin';
  plan: 'free' | 'paid';
  dob: string | null;
  educationLevel?: string | null;
  hasCompletedTest?: boolean;
}

let inFlightSessionPromise: Promise<ClientSessionUser | null> | null = null;

function fetchSessionOnce(): Promise<ClientSessionUser | null> {
  if (!inFlightSessionPromise) {
    inFlightSessionPromise = fetch('/api/auth/session')
      .then((res) => res.json())
      .then((data) => (data?.success && data.user ? (data.user as ClientSessionUser) : null))
      .catch(() => null)
      .finally(() => {
        // Allow fresh fetches on subsequent page mounts after current tick
        setTimeout(() => {
          inFlightSessionPromise = null;
        }, 500);
      });
  }
  return inFlightSessionPromise;
}

export function useAuthSession() {
  const [user, setUser] = useState<ClientSessionUser | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetchSessionOnce().then((resolvedUser) => {
      if (active) {
        setUser(resolvedUser);
        setLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return { user, loaded };
}
