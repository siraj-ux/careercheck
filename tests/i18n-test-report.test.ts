import { describe, it, expect, beforeAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { questions } from '@/server/db/schema/tests';
import { seedDatabase } from '@/server/db/seed';
import { SUPPORTED_LANGUAGES, isSupportedLanguage } from '@/lib/i18n/types';
import {
  UI_TRANSLATIONS,
  getLocalizedHeadlineInsight,
  translateCourseReason,
} from '@/lib/i18n/ui';
import { getLocalizedQuestion } from '@/lib/i18n/questions';

describe('Test & Report Multi-language i18n (en, ml, hi)', () => {
  beforeAll(async () => {
    await seedDatabase();
  }, 60000);

  it('supports exactly English, Malayalam, and Hindi', () => {
    expect(SUPPORTED_LANGUAGES.map((l) => l.code)).toEqual(['en', 'ml', 'hi']);
    expect(isSupportedLanguage('en')).toBe(true);
    expect(isSupportedLanguage('ml')).toBe(true);
    expect(isSupportedLanguage('hi')).toBe(true);
    expect(isSupportedLanguage('ta')).toBe(false);
    expect(isSupportedLanguage(null)).toBe(false);
  });

  it('provides complete UI_TRANSLATIONS top-level sections and keys for en, ml, and hi', () => {
    const enKeys = Object.keys(UI_TRANSLATIONS.en).sort();
    for (const lang of ['ml', 'hi'] as const) {
      expect(Object.keys(UI_TRANSLATIONS[lang]).sort()).toEqual(enKeys);
      for (const sectionKey of enKeys) {
        const enSection = UI_TRANSLATIONS.en[sectionKey as keyof typeof UI_TRANSLATIONS.en];
        const langSection = UI_TRANSLATIONS[lang][sectionKey as keyof typeof UI_TRANSLATIONS.en];
        expect(Object.keys(langSection).sort()).toEqual(Object.keys(enSection).sort());
      }
    }

    // Dynamic formatters return localized non-empty text
    expect(UI_TRANSLATIONS.ml.testIntro.heroTitle(4, 30)).toContain('4');
    expect(UI_TRANSLATIONS.hi.testIntro.heroTitle(4, 30)).toContain('30');
    expect(UI_TRANSLATIONS.ml.testEngine.questionOf(3, 60)).toContain('3');
    expect(UI_TRANSLATIONS.hi.report.profileTitle('Asha')).toContain('Asha');
    expect(UI_TRANSLATIONS.ml.report.shared.readOnlyBanner('Asha')).toContain('Asha');
  });

  it('translates 100% of live seeded test questions and MCQ options into Malayalam and Hindi', async () => {
    const liveQuestions = await db
      .select()
      .from(questions)
      .where(eq(questions.status, 'live'));

    expect(liveQuestions.length).toBeGreaterThanOrEqual(170);

    for (const q of liveQuestions) {
      const parsedOptions = q.optionsJson
        ? (JSON.parse(q.optionsJson) as { key: string; text: string }[])
        : null;

      const enResult = getLocalizedQuestion(
        { id: q.id, section: q.section, stemText: q.stemText, options: parsedOptions },
        'en'
      );
      expect(enResult.stemText).toBe(q.stemText);

      for (const lang of ['ml', 'hi'] as const) {
        const localized = getLocalizedQuestion(
          { id: q.id, section: q.section, stemText: q.stemText, options: parsedOptions },
          lang
        );

        expect(localized.stemText).toBeTruthy();
        expect(localized.stemText).not.toBe(q.stemText);

        if (parsedOptions && parsedOptions.length > 0) {
          expect(localized.options).toHaveLength(parsedOptions.length);
          for (let i = 0; i < parsedOptions.length; i++) {
            expect(localized.options![i].key).toBe(parsedOptions[i].key);
            expect(localized.options![i].text).toBeTruthy();
            // Natural-language prose options (excluding English verbal grammar/vocabulary options) should be translated
            if (!q.id.startsWith('q-apt-verb-') && /[a-z]{4,}/.test(parsedOptions[i].text)) {
              expect(localized.options![i].text).not.toBe(parsedOptions[i].text);
            }
          }
        }
      }
    }

    // Verify specific MCQ questions with prose options are translated in both ml and hi
    const sampleMcq = liveQuestions.find((q) => q.id === 'q-apt-log-2');
    expect(sampleMcq).toBeDefined();
    const sampleOptions = JSON.parse(sampleMcq!.optionsJson!) as { key: string; text: string }[];
    for (const lang of ['ml', 'hi'] as const) {
      const res = getLocalizedQuestion(
        { id: sampleMcq!.id, section: sampleMcq!.section, stemText: sampleMcq!.stemText, options: sampleOptions },
        lang
      );
      expect(res.options![0].text).not.toBe(sampleOptions[0].text);
    }
  });

  it('localizes report headline insights and course recommendation reasons', () => {
    const fallback = 'English fallback insight';
    const mlHeadline = getLocalizedHeadlineInsight(['I', 'A', 'R'], 'ml', fallback);
    const hiHeadline = getLocalizedHeadlineInsight(['I', 'A', 'R'], 'hi', fallback);
    const enHeadline = getLocalizedHeadlineInsight(['I', 'A', 'R'], 'en', fallback);

    expect(enHeadline).toBe(fallback);
    expect(mlHeadline).toBeTruthy();
    expect(mlHeadline).not.toBe(fallback);
    expect(hiHeadline).toBeTruthy();
    expect(hiHeadline).not.toBe(fallback);

    const exactReason = 'Exceptional fit for your logical deduction and algorithmic problem-solving ability.';
    expect(translateCourseReason(exactReason, 'en')).toBe(exactReason);
    expect(translateCourseReason(exactReason, 'ml')).not.toBe(exactReason);
    expect(translateCourseReason(exactReason, 'hi')).not.toBe(exactReason);

    const dynamicReason = 'Directly matches your stated interest in Data Science.';
    expect(translateCourseReason(dynamicReason, 'ml')).toContain('Data Science');
    expect(translateCourseReason(dynamicReason, 'hi')).toContain('Data Science');
  });
});
