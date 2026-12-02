export type SupportedLanguage = 'en' | 'ml' | 'hi';

export interface LanguageOption {
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'ml', label: 'Malayalam', nativeLabel: 'മലയാളം' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
];

export function isSupportedLanguage(val: unknown): val is SupportedLanguage {
  return val === 'en' || val === 'ml' || val === 'hi';
}
