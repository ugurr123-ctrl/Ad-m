export type LanguageCode = 'tr' | 'en' | 'de' | 'fr' | 'es' | 'it' | 'ru' | 'ar';

export interface LanguageMeta {
  code: LanguageCode;
  nativeName: string;
  shortCode: string;
  locale: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGES: LanguageMeta[] = [
  { code: 'tr', nativeName: 'Türkçe', shortCode: 'TR', locale: 'tr-TR', dir: 'ltr' },
  { code: 'en', nativeName: 'English', shortCode: 'EN', locale: 'en-US', dir: 'ltr' },
  { code: 'de', nativeName: 'Deutsch', shortCode: 'DE', locale: 'de-DE', dir: 'ltr' },
  { code: 'fr', nativeName: 'Français', shortCode: 'FR', locale: 'fr-FR', dir: 'ltr' },
  { code: 'es', nativeName: 'Español', shortCode: 'ES', locale: 'es-ES', dir: 'ltr' },
  { code: 'it', nativeName: 'Italiano', shortCode: 'IT', locale: 'it-IT', dir: 'ltr' },
  { code: 'ru', nativeName: 'Русский', shortCode: 'RU', locale: 'ru-RU', dir: 'ltr' },
  { code: 'ar', nativeName: 'العربية', shortCode: 'AR', locale: 'ar-SA', dir: 'rtl' },
];

export function getLanguageMeta(code: LanguageCode): LanguageMeta {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}
