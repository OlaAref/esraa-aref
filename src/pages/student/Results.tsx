import {Link, Navigate, useNavigate, useParams} from 'react-router-dom';
import {toast} from 'sonner';
import { Check, MessageSquareText, Minus, X } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { ProgressRing } from '@/components/common/ProgressRing';
import { PageSkeleton } from '@/components/common/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {useAssessment, useLesson, useStartRetake, useSubmission} from '@/hooks/queries';
import { useI18n } from '@/i18n';
import { computeResult } from '@/lib/scoring';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth';
import type { Question } from '@/types';

export default function Results() {
  const { assessmentId = '' } = useParams();
  const { t, l, date } = useI18n();
  const { user } = useAuth();
  const studentId = user?.id ?? '';
  const assessment = useAssessment(assessmentId);
  const sub = useSubmission(assessmentId, studentId);
  const lesson = useLesson(assessment.data?.lessonId ?? '');
    const retake = useStartRetake();
    const navigate = useNavigate();

  if (assessment.isLoading || sub.isLoading) return <PageSkeleton cards={0} />;
  if (!assessment.data) return <div className="page"><EmptyState title={t.common.notFoundTitle} body={t.assessment.notFound} /></div>;
  if (!sub.data || sub.data.status === 'draft') return <Navigate to={`/assessments/${assessmentId}/take`} replace />;

  const a = assessment.data;
  const s = sub.data;
  const r = computeResult(a, s);
  const awaiting = s.status === 'submitted';
  const instructor = t.results.yourInstructor;
  const firstName = user ? l(user.name).split(' ')[0] : '';
  const headline = awaiting ? t.results.awaitingTitle : r.percent >= 80 ? t.results.headlineHigh(firstName) : r.percent >= 60 ? t.results.headlineMid : t.results.headlineLow;
  const feedback = s.feedback;
    const failed = !awaiting && r.pendingManual === 0 && !r.passed;
    const attemptsLeft = a.attempts > 0 ? Math.max(0, a.attempts - s.attempt) : null;
    const canRetake = failed && (attemptsLeft === null || attemptsLeft > 0);
    const startRetake = () => retake.mutate(a.id, {
        onSuccess: () => {
            toast.success(t.results.retakeToast);
            navigate(`/assessments/${a.id}/take`);
        }, onError: () => toast.error(t.results.retakeError)
    });
  const ringValue = awaiting ? (r.autoMax ? Math.round((r.autoScore / r.autoMax) * 100) : 0) : r.percent;

  const answerText = (q: Question, v: unknown) => {
    if (v === undefined || v === null || String(v).trim() === '') return t.results.noAnswer;
    if (q.type === 'multiple_choice') return l(q.options![v as number]);
    if (q.type === 'true_false') return v === 0 ? t.trueFalse.true : t.trueFalse.false;
    const str = String(v);
    return str.length > 180 ? `${str.slice(0, 180)}…` : str;
  };
  const keyText = (q: Question) => (q.correctIndex === undefined ? '' : q.type === 'multiple_choice' ? l(q.options![q.correctIndex!]) : q.correctIndex === 0 ? t.trueFalse.true : t.trueFalse.false);

  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-8 px-5 pb-16 pt-10 sm:px-10">
      <section className="panel flex flex-wrap items-center gap-8 p-8">
        <ProgressRing value={ringValue} size={148} stroke={12} label={t.results.scoreAria(ringValue)}>
          <span dir="ltr" className="font-serif text-[40px] leading-none">{awaiting ? r.autoScore : r.total}<span className="text-xl text-subtle-foreground">/{awaiting ? r.autoMax : r.max}</span></span>
          <span className="mt-1 text-xs text-subtle-foreground">{ringValue}%</span>
        </ProgressRing>
        <div className="flex min-w-[280px] flex-1 flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {awaiting ? <Badge tone="warning">{t.results.pendingReview}</Badge> : <Badge tone="success">{t.results.graded}</Badge>}
            {!awaiting && r.pendingManual === 0 && <Badge tone={r.passed ? 'primary' : 'danger'}>{r.passed ? t.results.passed(a.passPercent) : t.results.failed(a.passPercent)}</Badge>}
          </div>
          <h1 className="font-serif text-4xl leading-[1.1] tracking-[-0.015em] rtl:leading-[1.4]">{headline}</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {awaiting ? t.results.awaitingBody(r.autoScore, r.autoMax) : t.results.summary(s.submittedAt ? date(s.submittedAt, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false }) : '', r.correctCount, r.autoCount, instructor)}
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
            {canRetake &&
                <Button onClick={startRetake} disabled={retake.isPending}>{t.results.retake}{attemptsLeft !== null &&
                    <span className="ms-1 text-xs opacity-80">· {t.results.attemptsLeft(attemptsLeft)}</span>}</Button>}
            {failed && !canRetake &&
                <p className="max-w-[220px] text-xs leading-relaxed text-muted-foreground">{t.results.noAttemptsLeft}</p>}
          {a.isFinal ? <Button asChild variant={canRetake ? 'secondary' : 'default'}><Link
              to="/final-test">{t.finalTest.back}</Link></Button> : lesson.data &&
              <Button asChild variant={canRetake ? 'secondary' : 'default'}><Link
                to={`/lessons/${lesson.data.id}`}>{t.results.backToLesson}</Link></Button>}
          <Button variant="secondary" asChild><Link to="/dashboard">{t.results.dashboard}</Link></Button>
        </div>
      </section>

      {feedback && (
        <section className="panel flex gap-4 p-6">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary"><MessageSquareText className="size-5" strokeWidth={1.75} /></span>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">{t.results.feedbackTitle}</span>
            <p className="font-serif text-[19px] leading-relaxed text-foreground/90 rtl:leading-loose">{feedback}</p>
          </div>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">{t.results.review}</h2>
        <div className="panel overflow-hidden">
          {a.questions.map((q, i) => {
            const pq = r.perQuestion[i];
            const state = pq.state;
            const comment = s.questionComments[q.id];
            return (
              <div key={q.id} className="flex gap-4 border-b border-border/70 px-6 py-5 last:border-0">
                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-full',
                    state === 'correct' && 'bg-success-soft text-success',
                    state === 'partial' && 'bg-warning-soft text-warning',
                    state === 'incorrect' && 'bg-danger-soft text-danger',
                    state === 'pending' && 'bg-muted text-muted-foreground',
                  )}
                  role="img"
                  aria-label={state === 'correct' ? t.results.correct : state === 'partial' ? t.results.partial : state === 'pending' ? t.results.pending : t.results.incorrect}
                >
                  {state === 'correct' ? <Check className="size-3.5" strokeWidth={3} /> : state === 'incorrect' ? <X className="size-3.5" strokeWidth={3} /> : <Minus className="size-3.5" strokeWidth={3} />}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex justify-between gap-4">
                    <span className="text-sm font-medium leading-relaxed">{i + 1}. {l(q.prompt)}</span>
                    <span dir="ltr" className="shrink-0 font-mono text-[13px]">{pq.earned ?? '–'}/{pq.max}</span>
                  </div>
                  <span className="text-[13px] leading-relaxed text-muted-foreground"><span className="text-subtle-foreground">{t.results.yourAnswer}</span> {answerText(q, s.answers[q.id])}</span>
                  {(q.type === 'multiple_choice' || q.type === 'true_false') && state !== 'correct' && q.correctIndex !== undefined && (
                    <span className="text-[13px] text-success"><span className="text-subtle-foreground">{t.results.correctAnswer}</span> {keyText(q)}</span>
                  )}
                  {comment && <span className="rounded-sm bg-background px-3 py-2.5 text-[13px] leading-relaxed">{comment}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
