'use client';

import React from 'react';
import { Globe } from 'lucide-react';
import { SUPPORTED_LANGUAGES, SupportedLanguage, isSupportedLanguage } from '@/lib/i18n/types';
import { useLanguage } from '@/components/common/LanguageProvider';

interface LanguageDropdownProps {
  className?: string;
}

export function LanguageDropdown({ className = '' }: LanguageDropdownProps) {
  const { language, setLanguage } = useLanguage();

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (isSupportedLanguage(val)) {
      setLanguage(val as SupportedLanguage);
    }
  };

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-700 shadow-2xs hover:border-indigo-300 transition-colors ${className}`}
    >
      <Globe className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
      <select
        value={language}
        onChange={handleChange}
        aria-label="Select language"
        className="bg-transparent text-xs font-semibold text-zinc-800 focus:outline-none cursor-pointer pr-1"
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.code === 'en' ? lang.nativeLabel : `${lang.nativeLabel} (${lang.label})`}
          </option>
        ))}
      </select>
    </div>
  );
}
