import type { LocalizedText } from '@/types';

/**
 * Course metadata. EsraaAref currently hosts a single module, so this lives in
 * config rather than a table. Adjust the term dates each term.
 */
export const course = {
  id: 'arm-2026',
  programme: { en: 'MSc Data Science', ar: 'ماجستير علوم البيانات' } as LocalizedText,
  title: { en: 'Advanced Research Methods', ar: 'مناهج البحث المتقدمة' } as LocalizedText,
  module: 3,
  term: { en: 'Autumn 2026', ar: 'خريف 2026' } as LocalizedText,
  termStart: '2026-09-28',
  weeks: 14,
  get week() {
    const w = Math.floor((Date.now() - new Date(this.termStart).getTime()) / (7 * 86400000)) + 1;
    return Math.min(this.weeks, Math.max(1, w));
  },
};
