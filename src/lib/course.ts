import type { LocalizedText } from '@/types';

/**
 * Course metadata. EsraaAref currently hosts a single module, so this lives in
 * config rather than a table. Adjust the term dates each term.
 */
export const course = {
  id: 'arm-2026',
  programme: {en: 'MSc Educational Technology', ar: 'ماجستير تكنولوجيا التعليم'} as LocalizedText,
  title: {en: 'Research Methods And Teaching Approaches', ar: 'مناهج البحث وطرق التدريس'} as LocalizedText,
  module: 3,
  term: {en: ' 2026', ar: ' 2026'} as LocalizedText,
  termStart: '2026-09-28',
  weeks: 14,
  get week() {
    const w = Math.floor((Date.now() - new Date(this.termStart).getTime()) / (7 * 86400000)) + 1;
    return Math.min(this.weeks, Math.max(1, w));
  },
};
