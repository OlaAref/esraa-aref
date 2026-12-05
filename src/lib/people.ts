import type { LocalizedText } from '@/types';

/** Two-letter initials for Latin names, first letter for Arabic script. */
export function initialsOf(name: string): LocalizedText {
  const parts = name.trim().split(/\s+/).filter((p) => !/^(dr|prof|mr|ms|mrs)\.?$/i.test(p));
  const latin = parts.map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return { en: latin || '?', ar: (parts[0]?.[0] ?? '?').toUpperCase() };
}

export const bilingual = (s: string): LocalizedText => ({ en: s, ar: s });
