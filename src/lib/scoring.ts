import type { Assessment, Question, Submission, SubmissionResult } from '@/types';

export const isAutoMarked = (q: Question) => q.type === 'multiple_choice' || q.type === 'true_false';

export function hasAnswer(sub: Pick<Submission, 'answers'>, q: Question) {
  const v = sub.answers[q.id];
  return v !== undefined && v !== null && String(v).trim() !== '';
}

/** Scores a submission: auto-marks choice questions, uses manual marks for written ones. */
export function computeResult(assessment: Assessment, sub: Submission): SubmissionResult {
  let total = 0, autoScore = 0, autoMax = 0, correctCount = 0, autoCount = 0, pendingManual = 0;
  const max = assessment.questions.reduce((a, q) => a + q.points, 0);
  const perQuestion = assessment.questions.map((q) => {
    if (isAutoMarked(q)) {
      autoCount++;
      autoMax += q.points;
      const ok = sub.answers[q.id] === q.correctIndex;
      const earned = ok ? q.points : 0;
      if (ok) correctCount++;
      autoScore += earned;
      total += earned;
      return { questionId: q.id, earned, max: q.points, state: ok ? ('correct' as const) : ('incorrect' as const) };
    }
    if (!hasAnswer(sub, q)) return { questionId: q.id, earned: 0, max: q.points, state: 'incorrect' as const };
    const m = sub.manualScores[q.id];
    if (m === undefined) {
      pendingManual++;
      return { questionId: q.id, earned: null, max: q.points, state: 'pending' as const };
    }
    total += m;
    return { questionId: q.id, earned: m, max: q.points, state: m >= q.points ? ('correct' as const) : m > 0 ? ('partial' as const) : ('incorrect' as const) };
  });
  const percent = max ? Math.round((total / max) * 100) : 0;
  return { total, max, percent, passed: percent >= assessment.passPercent, autoScore, autoMax, correctCount, autoCount, perQuestion, pendingManual };
}

export function wordCount(text: string) {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}
