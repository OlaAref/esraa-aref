import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Cloud, Flag, Save, X } from 'lucide-react';
import { toast } from 'sonner';
import { LanguageSwitch } from '@/components/common/LanguageSwitch';
import {Footer} from '@/components/common/Footer';
import { EmptyState } from '@/components/common/EmptyState';
import { PageSkeleton } from '@/components/common/States';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAssessment, useLesson, useSaveDraft, useSubmission, useSubmitAssessment } from '@/hooks/queries';
import { useI18n } from '@/i18n';
import { hasAnswer, wordCount } from '@/lib/scoring';
import { formatTime } from '@/lib/time';
import { cn } from '@/lib/utils';
import {useStudentLessons} from '@/hooks/useStudentLessons';
import { useAuth } from '@/providers/auth';
import { SubmissionError } from '@/services/submissions';
import type { AnswerValue, Question } from '@/types';

const LOCAL_KEY = (id: string) => `folio.answers.${id}`;

function ChoiceOption({ k, label, selected, onSelect }: { k: string; label: string; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'flex min-h-14 items-center gap-3.5 rounded-md border-[1.5px] bg-card px-4 py-3 text-start text-[15px] transition-colors',
        selected ? 'border-primary bg-primary-soft/50' : 'border-border hover:border-primary/50',
      )}
    >
      <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-sm border text-xs font-semibold ltr:font-mono', selected ? 'border-primary bg-primary text-primary-foreground' : 'border-input text-muted-foreground')}>{k}</span>
      <span className="flex-1 leading-relaxed">{label}</span>
    </button>
  );
}

export function QuestionInput({ q, value, onChange }: { q: Question; value: AnswerValue | undefined; onChange: (v: AnswerValue) => void }) {
  const { t, l } = useI18n();
  if (q.type === 'multiple_choice') {
    return (
      <div role="radiogroup" aria-label={t.assessment.options} className="flex flex-col gap-2.5">
        {q.options!.map((o, i) => <ChoiceOption key={i} k={t.optionKeys[i]} label={l(o)} selected={value === i} onSelect={() => onChange(i)} />)}
      </div>
    );
  }
  if (q.type === 'true_false') {
    return (
      <div role="radiogroup" aria-label={t.assessment.options} className="flex flex-col gap-2.5">
        <ChoiceOption k={t.trueFalse.keyTrue} label={t.trueFalse.true} selected={value === 0} onSelect={() => onChange(0)} />
        <ChoiceOption k={t.trueFalse.keyFalse} label={t.trueFalse.false} selected={value === 1} onSelect={() => onChange(1)} />
      </div>
    );
  }
  const text = typeof value === 'string' ? value : '';
  if (q.type === 'short_answer') {
    return (
      <label className="flex flex-col gap-2">
        <span className="text-[13px] font-medium text-muted-foreground">{t.assessment.yourAnswer}</span>
        <Input value={text} onChange={(e) => onChange(e.target.value)} placeholder={t.assessment.shortPlaceholder} className="h-[52px] rounded-md border-[1.5px] px-4 text-[15px]" />
        <span className="text-xs text-subtle-foreground">{t.assessment.shortHint}</span>
      </label>
    );
  }
  const words = wordCount(text);
  const max = q.wordLimit ?? 300;
  return (
    <label className="flex flex-col gap-2">
      <span className="flex justify-between text-[13px] font-medium text-muted-foreground">
        <span>{t.assessment.yourAnswer}</span>
        <span className={cn('font-mono text-xs font-normal', words > max ? 'text-danger' : 'text-subtle-foreground')}>{t.assessment.words(words, max)}</span>
      </span>
      <Textarea rows={12} value={text} onChange={(e) => onChange(e.target.value)} placeholder={t.assessment.essayPlaceholder} className="rounded-md border-[1.5px] p-4 text-[15px] leading-[1.7] rtl:leading-loose" />
      <span className="text-xs text-subtle-foreground">{t.assessment.rubric}</span>
    </label>
  );
}

export default function TakeAssessment() {
  const { assessmentId = '' } = useParams();
  const { t, l, locale, date } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const studentId = user?.id ?? '';
  const assessment = useAssessment(assessmentId);
  const lesson = useLesson(assessment.data?.lessonId ?? '');
  const existing = useSubmission(assessmentId, studentId);
    const studentLessons = useStudentLessons();
  const saveDraft = useSaveDraft();
  const submit = useSubmitAssessment();

  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [ready, setReady] = useState(false);
  const [current, setCurrent] = useState(0);
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [confirm, setConfirm] = useState(false);

  // Restore: unsaved local answers first, then the saved draft.
  useEffect(() => {
    if (ready || existing.isLoading || !assessment.data) return;
    let local: Record<string, AnswerValue> | null = null;
    try {
      local = JSON.parse(localStorage.getItem(LOCAL_KEY(assessmentId)) ?? 'null');
    } catch {
      local = null;
    }
    setAnswers(local ?? existing.data?.answers ?? {});
    if (existing.data?.savedAt) setSavedAt(new Date(existing.data.savedAt));
    setReady(true);
  }, [ready, existing.isLoading, existing.data, assessment.data, assessmentId]);

  // Keep a local copy on every change so nothing is lost on refresh.
  useEffect(() => {
    if (ready && dirty) localStorage.setItem(LOCAL_KEY(assessmentId), JSON.stringify(answers));
  }, [answers, ready, dirty, assessmentId]);

  const questions = assessment.data?.questions ?? [];
  const answeredCount = useMemo(() => questions.filter((q) => hasAnswer({ answers }, q)).length, [questions, answers]);

    if (assessment.isLoading || existing.isLoading || studentLessons.isLoading || (assessment.data && !ready)) return <PageSkeleton
        cards={0}/>;
  if (!assessment.data) {
    return <div className="page"><EmptyState title={t.common.notFoundTitle} body={t.assessment.notFound} action={<Button variant="secondary" asChild><Link to="/assessments">{t.nav.assessments}</Link></Button>} /></div>;
  }
  if (assessment.data.isFinal) {
    if (user?.role !== 'instructor' && !studentLessons.data?.every((x) => x.passed)) return <Navigate to="/final-test"
                                                                                                      replace/>;
  } else if (studentLessons.data?.find((x) => x.id === assessment.data!.lessonId)?.locked) return <Navigate
        to={`/lessons/${assessment.data.lessonId}`} replace/>;
  if (existing.data && existing.data.status !== 'draft') return <Navigate to={`/assessments/${assessmentId}/results`} replace />;

  const a = assessment.data;
  const q = questions[current];
  const totalPts = questions.reduce((s, x) => s + x.points, 0);
  const missing = questions.map((x, i) => (hasAnswer({ answers }, x) ? null : i + 1)).filter((x): x is number => x !== null);
  const flagCount = Object.values(flagged).filter(Boolean).length;
  const due = a.dueAt ? date(a.dueAt, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }) : null;

  const setAnswer = (v: AnswerValue) => {
    setAnswers((s) => ({ ...s, [q.id]: v }));
    setDirty(true);
  };

  const doSave = async () => {
    try {
      await saveDraft.mutateAsync({ assessmentId: a.id, studentId, answers });
    } catch {
      return; // toast shown by the global mutation handler; local copy is kept
    }
    localStorage.removeItem(LOCAL_KEY(a.id));
    setDirty(false);
    setSavedAt(new Date());
    toast.success(t.assessment.saveToast);
  };

  const doSubmit = async () => {
    try {
      await submit.mutateAsync({ assessmentId: a.id, studentId, answers });
    } catch (err) {
      if (err instanceof SubmissionError && err.code === 'already_submitted') navigate(`/assessments/${a.id}/results`, { replace: true });
      if (err instanceof SubmissionError && err.code === 'locked') navigate(a.isFinal ? '/final-test' : `/lessons/${a.lessonId}`, {replace: true});
      return;
    }
    localStorage.removeItem(LOCAL_KEY(a.id));
    toast.success(t.assessment.submittedToast);
    navigate(`/assessments/${a.id}/results`, { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="relative flex h-16 items-center gap-4 border-b bg-card px-4 sm:px-8">
        <Button variant="ghost" size="sm" asChild className="h-10 text-muted-foreground">
          <Link
              to={a.isFinal ? '/final-test' : lesson.data ? `/lessons/${lesson.data.id}` : '/assessments'}><X/>{t.assessment.exit}
          </Link>
        </Button>
        <span className="h-6 w-px bg-border" />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold">{l(a.title)}</span>
          {a.isFinal ?
              <span className="truncate text-xs text-subtle-foreground">{t.finalTest.title}</span> : lesson.data &&
              <span
                  className="truncate text-xs text-subtle-foreground">{t.common.lessonN(lesson.data.order)} · {l(lesson.data.title)}</span>}
        </div>
        <span className="flex-1" />
        <span className={cn('hidden items-center gap-1.5 text-xs sm:inline-flex', dirty ? 'text-warning' : 'text-subtle-foreground')}>
          <Cloud className="size-3.5" />
          {dirty ? t.assessment.unsaved : savedAt ? t.assessment.savedAt(formatTime(savedAt, locale)) : ''}
        </span>
        <LanguageSwitch className="hidden sm:flex" />
        <ThemeToggle />
        <div className="absolute inset-x-0 -bottom-px h-0.5 bg-muted">
          <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${(answeredCount / questions.length) * 100}%` }} />
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1120px] flex-wrap-reverse items-start gap-10 px-5 pb-16 pt-10 sm:px-10">
        <aside aria-label={t.assessment.navigator} className="flex flex-[1_1_220px] flex-col gap-5 lg:sticky lg:top-8">
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold">{t.assessment.questionsTitle}</span>
            <span className="text-xs text-subtle-foreground">{t.assessment.answeredOf(answeredCount, questions.length, totalPts)}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {questions.map((x, i) => {
              const ans = hasAnswer({ answers }, x);
              const cur = i === current;
              return (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => setCurrent(i)}
                  aria-label={t.assessment.navAria(i + 1, ans)}
                  aria-current={cur ? 'step' : undefined}
                  className={cn(
                    'relative h-12 rounded-sm border-[1.5px] font-mono text-sm font-medium transition-colors',
                    ans ? 'border-foreground bg-foreground text-background' : 'border-input bg-card hover:border-foreground',
                    cur && 'ring-2 ring-primary ring-offset-2 ring-offset-background',
                  )}
                >
                  {i + 1}
                  {flagged[x.id] && <span className="absolute end-1 top-1 size-1.5 rounded-full bg-highlight" />}
                </button>
              );
            })}
          </div>
          <div className="flex flex-col gap-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-2"><span className="size-3 rounded-[3px] bg-foreground" />{t.assessment.legendAnswered}</span>
            <span className="flex items-center gap-2"><span className="size-3 rounded-[3px] border-[1.5px] border-input ring-2 ring-primary ring-offset-1 ring-offset-background" />{t.assessment.legendCurrent}</span>
            <span className="flex items-center gap-2"><span className="mx-0.5 size-2 rounded-full bg-highlight" />{t.assessment.legendFlagged}</span>
          </div>
          <div className="flex flex-col gap-1.5 rounded-md border bg-card p-3.5 text-xs leading-relaxed text-muted-foreground">
            <span className="font-semibold text-foreground">{t.assessment.oneAttempt}</span>
            {t.assessment.oneAttemptBody(due)}
          </div>
        </aside>

        <section className="flex min-w-0 flex-[999_1_520px] flex-col gap-7">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="eyebrow">{t.assessment.questionOf(current + 1, questions.length)}</span>
            <Badge tone="outline">{t.questionType[q.type]}</Badge>
            <Badge tone="primary">{t.common.points(q.points)}</Badge>
            <span className="flex-1" />
            <Button
              variant="secondary"
              size="sm"
              aria-pressed={!!flagged[q.id]}
              onClick={() => setFlagged((f) => ({ ...f, [q.id]: !f[q.id] }))}
              className={cn(flagged[q.id] && 'border-highlight text-highlight')}
            >
              <Flag className="rtl-flip" />
              {flagged[q.id] ? t.assessment.flagged : t.assessment.flag}
            </Button>
          </div>
          <h1 key={q.id} className="font-serif text-[clamp(24px,2.6vw,30px)] leading-[1.3] tracking-[-0.01em] text-pretty animate-in fade-in-0 rtl:leading-[1.65]">{l(q.prompt)}</h1>
          <QuestionInput q={q} value={answers[q.id]} onChange={setAnswer} />
          <div className="flex flex-wrap items-center gap-2.5 border-t pt-5">
            <Button variant="secondary" onClick={() => setCurrent((c) => c - 1)} disabled={current === 0}>{t.assessment.previous}</Button>
            <Button variant="quiet" onClick={doSave} loading={saveDraft.isPending}>{!saveDraft.isPending && <Save />}{t.assessment.saveProgress}</Button>
            <span className="flex-1" />
            {current < questions.length - 1 ? (
              <Button onClick={() => setCurrent((c) => c + 1)}>{t.assessment.next}</Button>
            ) : (
              <Button onClick={() => setConfirm(true)}>{t.assessment.review}</Button>
            )}
          </div>
        </section>
      </div>

        <Footer className="border-t border-border/70 bg-card"/>

      <Dialog open={confirm} onOpenChange={(o) => !submit.isPending && setConfirm(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.assessment.dialogTitle}</DialogTitle>
            <DialogDescription>{t.assessment.dialogBody}</DialogDescription>
          </DialogHeader>
          <div className="mx-6 mt-5 flex flex-col gap-2 rounded-md bg-background px-4 py-3.5 text-[13px]">
            <span className="flex justify-between"><span className="text-muted-foreground">{t.assessment.answered}</span><span className="font-semibold">{t.common.of(answeredCount, questions.length)}</span></span>
            <span className="flex justify-between"><span className="text-muted-foreground">{t.assessment.flaggedCount}</span><span className="font-semibold">{flagCount}</span></span>
          </div>
          {missing.length > 0 && (
            <div role="alert" className="mx-6 mt-3 rounded-md bg-warning-soft px-3.5 py-3 text-[13px] leading-relaxed text-warning">
              {missing.length === 1 ? t.assessment.missingOne(missing[0]) : t.assessment.missingMany(missing.join(locale === 'ar' ? '، ' : ', '))}
            </div>
          )}
          <DialogFooter>
            <Button variant="secondary" onClick={() => setConfirm(false)} disabled={submit.isPending}>{t.assessment.keepWorking}</Button>
            <Button onClick={doSubmit} loading={submit.isPending}>{submit.isPending ? t.assessment.submitting : t.assessment.submit}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
