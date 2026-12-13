import { CORE_TRANSLATIONS, CoreKey } from './dictCore';
import { SECONDARY_TRANSLATIONS, SecondaryKey } from './dictSecondary';
import { getLanguageMeta, LANGUAGES, LanguageCode, LanguageMeta } from './types';

export { LANGUAGES, getLanguageMeta };
export type { LanguageCode, LanguageMeta };

export type TranslationKey = CoreKey | SecondaryKey;

const MERGED: Record<LanguageCode, Record<TranslationKey, string>> = {
  tr: { ...CORE_TRANSLATIONS.tr, ...SECONDARY_TRANSLATIONS.tr },
  en: { ...CORE_TRANSLATIONS.en, ...SECONDARY_TRANSLATIONS.en },
  de: { ...CORE_TRANSLATIONS.de, ...SECONDARY_TRANSLATIONS.de },
  fr: { ...CORE_TRANSLATIONS.fr, ...SECONDARY_TRANSLATIONS.fr },
  es: { ...CORE_TRANSLATIONS.es, ...SECONDARY_TRANSLATIONS.es },
  it: { ...CORE_TRANSLATIONS.it, ...SECONDARY_TRANSLATIONS.it },
  ru: { ...CORE_TRANSLATIONS.ru, ...SECONDARY_TRANSLATIONS.ru },
  ar: { ...CORE_TRANSLATIONS.ar, ...SECONDARY_TRANSLATIONS.ar },
};

export function translate(
  lang: LanguageCode,
  key: TranslationKey,
  params?: Record<string, string | number>
): string {
  const dict = MERGED[lang] ?? MERGED.tr;
  let template = dict[key] ?? MERGED.tr[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      template = template.replaceAll(`{${k}}`, String(v));
    }
  }
  return template;
}

export function formatLocalizedNumber(
  value: number,
  lang: LanguageCode,
  decimals = 0
): string {
  const locale = getLanguageMeta(lang).locale;
  return value.toLocaleString(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function translateHealthPermission(
  lang: LanguageCode,
  id: string,
  fallback: string
): string {
  const key = `dyn.perm.${id}` as TranslationKey;
  const dict = MERGED[lang] ?? MERGED.tr;
  return dict[key] ?? fallback;
}

export function translateWorkoutType(lang: LanguageCode, type: string): string {
  const key = `dyn.workout.${type}` as TranslationKey;
  const dict = MERGED[lang] ?? MERGED.tr;
  return dict[key] ?? type;
}

export function translateHrContext(lang: LanguageCode, ctx: string): string {
  const key = `dyn.hr.${ctx}` as TranslationKey;
  const dict = MERGED[lang] ?? MERGED.tr;
  return dict[key] ?? ctx;
}

export function translateSleepQuality(lang: LanguageCode, quality: string): string {
  const key = `dyn.sleep.${quality}` as TranslationKey;
  const dict = MERGED[lang] ?? MERGED.tr;
  return dict[key] ?? quality;
}

export function translatePrimaryGoal(lang: LanguageCode, goal: string): string {
  const key = `dyn.goal.${goal}` as TranslationKey;
  const dict = MERGED[lang] ?? MERGED.tr;
  return dict[key] ?? goal;
}

export function translateGender(lang: LanguageCode, gender: string): string {
  if (gender === 'Erkek') return translate(lang, 'ob.male');
  if (gender === 'Kadın') return translate(lang, 'ob.female');
  if (gender === 'Belirtmek İstemiyorum') return translate(lang, 'ob.other');
  return gender;
}

export function translateChallengeLabel(
  lang: LanguageCode,
  type: 'monthly' | 'weekly' | 'daily' | 'custom',
  fallback: string
): string {
  if (type === 'monthly') return translate(lang, 'exp.monthlyLabel');
  if (type === 'weekly') return translate(lang, 'exp.weeklyLabel');
  if (type === 'daily') return translate(lang, 'exp.dailyLabel');
  return fallback;
}

export function translateChallengeTitle(
  lang: LanguageCode,
  id: string,
  target: number,
  fallback: string
): string {
  const formatted = formatLocalizedNumber(target, lang);
  if (id === 'monthly-dec' || id === 'monthly-100k') {
    return translate(lang, 'exp.monthlyTitle', { target: formatted });
  }
  if (id === 'weekly-10k' || id === 'weekly-1k') {
    return translate(lang, 'exp.weeklyTitle', { target: formatted });
  }
  if (id === 'daily-sprint' || id === 'daily-3k') {
    return translate(lang, 'exp.dailyTitle', { target: formatted });
  }
  return fallback;
}
