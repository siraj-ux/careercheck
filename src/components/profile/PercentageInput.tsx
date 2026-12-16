'use client';

import React, { useState } from 'react';

interface PercentageInputProps {
  value: number;
  onChange: (nextValue: number) => void;
  ariaLabel?: string;
}

/**
 * Mobile-friendly percentage input (`inputMode="decimal"`) that preserves partial
 * typing/backspacing without snapping to `0` or losing decimal points on Android/iOS.
 */
export function PercentageInput({
  value,
  onChange,
  ariaLabel = 'Marks percentage',
}: PercentageInputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const displayValue = isFocused ? draft : String(value);

  const handleFocus = () => {
    setDraft(value === 0 ? '' : String(value));
    setIsFocused(true);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/,/g, '.');
    const digitsAndDots = raw.replace(/[^0-9.]/g, '');
    const parts = digitsAndDots.split('.');
    const normalized =
      parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : digitsAndDots;

    if (normalized === '' || normalized === '.') {
      setDraft(normalized);
      return;
    }

    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) {
      return;
    }

    if (parsed > 100) {
      setDraft('100');
      onChange(100);
      return;
    }

    setDraft(normalized);
    onChange(Math.max(0, Math.round(parsed * 100) / 100));
  };

  const handleBlur = () => {
    const trimmed = draft.trim();
    if (trimmed === '' || trimmed === '.') {
      onChange(0);
    } else {
      const parsed = Number(trimmed);
      if (Number.isFinite(parsed)) {
        const clamped = Math.min(100, Math.max(0, Math.round(parsed * 100) / 100));
        onChange(clamped);
      }
    }
    setIsFocused(false);
  };

  return (
    <div className="relative w-24 sm:w-28 shrink-0">
      <input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-label={ariaLabel}
        placeholder="0"
        value={displayValue}
        onFocus={handleFocus}
        onChange={handleChange}
        onBlur={handleBlur}
        className="w-full rounded-xl border border-zinc-300 bg-white pl-3 pr-7 py-2 text-sm sm:text-xs font-mono text-zinc-800 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none"
      />
      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-zinc-500">
        %
      </span>
    </div>
  );
}
