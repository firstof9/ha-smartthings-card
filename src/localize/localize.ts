import { HomeAssistant } from '../types';
import en from './languages/en.json';

export const LANGUAGES: Record<string, Record<string, any>> = {
  en,
};

function lookupKey(table: Record<string, any> | undefined, path: string): string | undefined {
  if (!table) return undefined;
  const result = path.split('.').reduce<any>((obj, key) => (obj && typeof obj === 'object' ? obj[key] : undefined), table);
  return typeof result === 'string' ? result : undefined;
}

export function localize(
  path: string,
  hassOrLang?: HomeAssistant | string,
  replacements?: Record<string, string | number>,
): string {
  const rawLang =
    typeof hassOrLang === 'string'
      ? hassOrLang
      : hassOrLang?.locale?.language || hassOrLang?.language || 'en';
  const normalized = rawLang.replace(/_/g, '-').toLowerCase();
  const baseLang = normalized.split('-')[0];

  let text =
    lookupKey(LANGUAGES[normalized], path) ??
    lookupKey(LANGUAGES[baseLang], path) ??
    lookupKey(LANGUAGES.en, path) ??
    path;

  if (replacements) {
    for (const [key, value] of Object.entries(replacements)) {
      text = text.replace(new RegExp(`\\{${key}\\}`, 'g'), String(value));
    }
  }

  return text;
}

export function translate(path: string, lang = 'en'): string {
  return localize(path, lang);
}
