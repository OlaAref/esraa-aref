import { useEffect, useMemo, useState } from 'react';
import { Inbox } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, avatarSeed } from '@/components/common/Avatar';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorState, PageSkeleton } from '@/components/common/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useAssessments, useGradeSubmission, useLessons, useStudents, useSubmissions } from '@/hooks/queries';
import { useI18n } from '@/i18n';
import { computeResult, isAutoMarked } from '@/lib/scoring';
import { cn } from '@/lib/utils';
import type { Submission } from '@/types';

type StatusFilter = 'all' | 'need' | 'graded' | 'late';
interface GradeState { scores: Record<string, string>; comments: Record<string, string>; feedback: string }

export default function Submissions() {
  const { t, l, ago, date } = useI18n();
  const subs = useSubmissions();
  const assessments = useAssessments();
  const students = useStudents();
  const lessons = useLessons(true);
  const grade = useGradeSubmission();
  const [lessonFilter, setLessonFilter] = useState('all');
  const [status, setStatus] = useState<StatusFilter>('need');
  const [selId, setSelId] = useState<string | null>(null);
  const [form, setForm] = useState<GradeState>({ scores: {}, comments: {}, feedback: '' });

  const aById = useMemo(() => new Map((assessments.data ?? []).map((a) => [a.id, a])), [assessments.data]);
  const sById = useMemo(() => new Map((students.data ?? []).map((s) => [s.id, s])), [students.data]);
  const lessonOf = (sub: Submission) => lessons.data?.find((x) => x.id === aById.get(sub.assessmentId)?.lessonId);

    const ctxLabel = (sub: Submission) => (aById.get(sub.assessmentId)?.isFinal ? t.finalTest.title : t.common.lessonN(lessonOf(sub)?.order ?? 0));
    const scoped = (subs.data ?? []).filter((s) => lessonFilter === 'all' || (lessonFilter === 'final' ? aById.get(s.assessmentId)?.isFinal : aById.get(s.assessmentId)?.lessonId === lessonFilter));
  const counts = { all: scoped.length, need: scoped.filter((s) => s.status === 'submitted').length, graded: scoped.filter((s) => s.status === 'graded').length, late: scoped.filter((s) => s.late).length };
  const list = scoped
    .filter((s) => status === 'all' || (status === 'need' ? s.status === 'submitted' : status === 'graded' ? s.status === 'graded' : s.late))
    .sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''));
  const current = list.find((s) => s.id === selId) ?? list[0] ?? null;

  useEffect(() => {
    if (!current) return;
    setForm({
      scores: Object.fromEntries(Object.entries(current.manualScores).map(([k, v]) => [k, String(v)])),
      comments: { ...current.questionComments },
      feedback: current.feedback,
    });
  }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (subs.isLoading || assessments.isLoading || students.isLoading || lessons.isLoading) return <PageSkeleton cards={0} />;
  if (subs.isError || assessments.isError) return <div className="page"><ErrorState onRetry={() => { subs.refetch(); assessments.refetch(); }} /></div>;

  const chips: Array<[StatusFilter, string]> = [['all', t.grading.all], ['need', t.grading.needs], ['graded', t.grading.graded], ['late', t.grading.late]];

  // ----- detail computations
  const a = current ? aById.get(current.assessmentId)! : null;
  const preview = current && a ? computeResult(a, { ...current, manualScores: Object.fromEntries(Object.entries(form.scores).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)])) }) : null;
  const written = a ? a.questions.filter((q) => !isAutoMarked(q)) : [];
  const invalid = (qid: string, max: number) => {
    const v = form.scores[qid];
    if (v === undefined || v === '') return false;
    const n = Number(v);
    return !Number.isInteger(n) || n < 0 || n > max;
  };

  const persist = (release: boolean) => {
    if (!current || !a) return;
    const answered = written.filter((q) => String(current.answers[q.id] ?? '').trim());
    if (release && (answered.some((q) => (form.scores[q.id] ?? '') === '') || written.some((q) => invalid(q.id, q.points)))) return toast.error(t.grading.markBoth);
    const manualScores = Object.fromEntries(Object.entries(form.scores).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)]));
    const name = l(sById.get(current.studentId)?.name);
    grade.mutate(
      { id: current.id, patch: { manualScores, questionComments: form.comments, feedback: form.feedback }, release },
      {
        onSuccess: () => {
          if (!release) return toast(t.grading.draftSaved(name));
          toast.success(t.grading.released(name, preview?.total ?? 0, preview?.max ?? 0));
          const next = list.find((s) => s.status === 'submitted' && s.id !== current.id);
          setSelId(next?.id ?? current.id);
        },
      },
    );
  };

  return (
    <div className="page flex flex-col gap-5 !pt-8">
      <PageHeader
        title={t.grading.title}
        description={t.grading.summary((subs.data ?? []).filter((s) => s.status === 'submitted').length, (subs.data ?? []).filter((s) => s.status === 'graded').length)}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Select value={lessonFilter} onValueChange={setLessonFilter}>
              <SelectTrigger className="h-[38px] w-56" aria-label={t.grading.lesson}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.grading.allLessons}</SelectItem>
                  {assessments.data!.some((as) => as.isFinal) &&
                      <SelectItem value="final">{t.finalTest.title}</SelectItem>}
                {(lessons.data ?? []).filter((x) => assessments.data!.some((as) => as.lessonId === x.id)).map((x) => (
                  <SelectItem key={x.id} value={x.id}>{String(x.order).padStart(2, '0')} · {l(x.title)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div role="group" aria-label={t.grading.filterStatus} className="flex flex-wrap gap-1.5">
              {chips.map(([k, label]) => (
                <button key={k} type="button" aria-pressed={status === k} onClick={() => setStatus(k)} className={cn('flex h-[38px] items-center gap-1.5 rounded-sm border px-3 text-[13px] font-medium transition-colors', status === k ? 'border-foreground bg-foreground text-background' : 'border-input bg-card hover:border-faint')}>
                  {label}<span className="font-mono text-[11px] opacity-75">{counts[k]}</span>
                </button>
              ))}
            </div>
          </div>
        }
      />

      <div className="flex flex-wrap items-start gap-5">
        <div className="panel flex-[1_1_320px] overflow-hidden lg:sticky lg:top-24">
          {list.length === 0 ? (
            <EmptyState
              dashed={false}
              className="py-12"
              icon={<Inbox className="size-12 text-faint" strokeWidth={1.25} />}
              title={status === 'need' ? t.grading.emptyNeedTitle : t.grading.emptyTitle}
              body={status === 'need' ? t.grading.emptyNeedBody : t.grading.emptyBody}
              action={<Button variant="secondary" size="sm" onClick={() => { setLessonFilter('all'); setStatus('all'); }}>{t.grading.showAll}</Button>}
            />
          ) : (
            list.map((s) => {
              const st = sById.get(s.studentId);
              const r = computeResult(aById.get(s.assessmentId)!, s);
              const sel = current?.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-current={sel}
                  onClick={() => setSelId(s.id)}
                  className={cn('flex w-full items-center gap-3 border-b border-s-[3px] border-b-border/70 px-4 py-3.5 text-start transition-colors last:border-b-0', sel ? 'border-s-primary bg-primary-soft/40' : 'border-s-transparent hover:bg-surface')}
                >
                  {st && <Avatar initials={l(st.initials)} seed={avatarSeed(st.id)} size={34} />}
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex justify-between gap-2"><span className="truncate text-sm font-medium">{st ? l(st.name) : s.studentId}</span><span className="whitespace-nowrap text-xs text-subtle-foreground">{s.submittedAt && ago(s.submittedAt)}</span></span>
                    <span className="flex items-center justify-between gap-2">
                      <span
                          className="truncate text-xs text-muted-foreground">{ctxLabel(s)} · {s.status === 'graded' ? `${r.total}/${r.max}` : t.grading.auto(r.autoScore, r.autoMax)}</span>
                      {s.status === 'graded' ? <Badge tone="success" className="h-5 text-[11px]">{t.status.graded}</Badge> : s.late ? <Badge tone="warning" className="h-5 text-[11px]">{t.status.late}</Badge> : <Badge tone="primary" className="h-5 text-[11px]">{t.status.toGrade}</Badge>}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>

        {current && a && preview ? (
          <section aria-label={l(sById.get(current.studentId)?.name)} className="panel flex min-w-0 flex-[999_1_560px] flex-col">
            <div className="flex flex-wrap items-center gap-4 border-b px-6 py-5">
              {sById.get(current.studentId) && <Avatar initials={l(sById.get(current.studentId)!.initials)} seed={avatarSeed(current.studentId)} size={44} />}
              <span className="flex min-w-[200px] flex-1 flex-col gap-0.5">
                <span className="text-[17px] font-semibold">{l(sById.get(current.studentId)?.name)}</span>
                <span
                    className="text-[13px] text-muted-foreground">{ctxLabel(current)} · {l(a.title)} · {current.submittedAt && t.grading.submittedAt(date(current.submittedAt, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false
                }))}</span>
              </span>
              <span className="flex flex-col items-end gap-0.5">
                <span dir="ltr" className="font-serif text-[32px] leading-none">{preview.total}<span className="text-lg text-subtle-foreground">/{preview.max}</span></span>
                <span className="text-xs text-subtle-foreground">{preview.pendingManual ? t.grading.toMark(preview.pendingManual) : preview.passed ? t.grading.pass(preview.percent) : t.grading.fail(preview.percent)}</span>
              </span>
            </div>
            {current.late && <div className="mx-6 mt-4 rounded-sm bg-warning-soft px-3.5 py-2.5 text-[13px] text-warning">{t.grading.lateNote}</div>}

            <div className="flex flex-col gap-1 px-6 py-5">
              <span className="pb-1.5 text-[13px] font-semibold">{t.grading.autoMarked(preview.autoScore, preview.autoMax)}</span>
              {a.questions.map((q, i) => {
                if (!isAutoMarked(q)) return null;
                const v = current.answers[q.id];
                const ok = v === q.correctIndex;
                const given = v === undefined ? t.results.noAnswer : q.type === 'multiple_choice' ? l(q.options![v as number]) : v === 0 ? t.trueFalse.true : t.trueFalse.false;
                return (
                  <div key={q.id} className="flex items-start gap-3 border-b border-border/70 py-2.5 last:border-0">
                    <span className={cn('flex size-[22px] shrink-0 items-center justify-center rounded-full text-xs font-bold', ok ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')} role="img" aria-label={ok ? t.results.correct : t.results.incorrect}>{ok ? '✓' : '×'}</span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-[13px] leading-relaxed">{i + 1}. {l(q.prompt)}</span>
                      <span className="text-xs text-muted-foreground">{t.grading.answered} <strong className={cn('font-medium', ok ? 'text-success' : 'text-danger')}>{given}</strong></span>
                    </span>
                    <span dir="ltr" className="font-mono text-xs">{ok ? q.points : 0}/{q.points}</span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-5 px-6 pb-5">
              <span className="text-[13px] font-semibold">{t.grading.written}</span>
              {written.map((q) => {
                const n = a.questions.indexOf(q) + 1;
                const answer = String(current.answers[q.id] ?? '');
                const bad = invalid(q.id, q.points);
                return (
                  <div key={q.id} className="flex flex-col gap-3 rounded-md border p-[18px]">
                    <span className="flex justify-between gap-4 text-[13px] text-muted-foreground"><span>{n}. {t.questionType[q.type]}</span><span>{t.common.points(q.points)}</span></span>
                    <span className="text-sm font-medium leading-relaxed">{l(q.prompt)}</span>
                    <p dir="auto" className="rounded-sm bg-surface px-4 py-3.5 font-serif text-[17px] leading-relaxed text-foreground/90">{answer || <span className="font-sans text-sm text-subtle-foreground">{t.results.noAnswer}</span>}</p>
                    {q.guide && <span className="text-xs leading-relaxed text-subtle-foreground"><strong className="font-semibold">{t.grading.guide}</strong> {l(q.guide)}</span>}
                    <div className="flex flex-wrap items-end gap-3">
                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium">{t.grading.points}</span>
                        <span className="flex items-center gap-1.5">
                          <Input type="number" min={0} max={q.points} value={form.scores[q.id] ?? ''} invalid={bad} aria-label={t.grading.pointsFor(n)} disabled={!answer} onChange={(e) => setForm((f) => ({ ...f, scores: { ...f.scores, [q.id]: e.target.value } }))} className="h-10 w-[72px] font-mono" />
                          <span className="text-[13px] text-subtle-foreground">{t.grading.outOf(q.points)}</span>
                        </span>
                      </label>
                      <label className="flex min-w-[220px] flex-1 flex-col gap-1.5">
                        <span className="text-xs font-medium">{t.grading.comment}</span>
                        <Input value={form.comments[q.id] ?? ''} placeholder={t.grading.commentPlaceholder} onChange={(e) => setForm((f) => ({ ...f, comments: { ...f.comments, [q.id]: e.target.value } }))} className="h-10 text-[13px]" />
                      </label>
                    </div>
                    {bad && <span role="alert" className="text-xs text-danger">{t.grading.markError(q.points)}</span>}
                  </div>
                );
              })}
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-semibold">{t.grading.overall}</span>
                <Textarea rows={4} value={form.feedback} placeholder={t.grading.overallPlaceholder} onChange={(e) => setForm((f) => ({ ...f, feedback: e.target.value }))} />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-md border-t bg-surface px-6 py-4">
              <span className="text-[13px] text-muted-foreground">{current.status === 'graded' ? t.grading.releasedNote : t.grading.hiddenNote}</span>
              <span className="flex gap-2.5">
                <Button variant="secondary" onClick={() => persist(false)} disabled={grade.isPending}>{t.grading.saveDraft}</Button>
                <Button onClick={() => persist(true)} loading={grade.isPending}>{current.status === 'graded' ? t.grading.update : t.grading.release}</Button>
              </span>
            </div>
          </section>
        ) : list.length > 0 ? (
          <div className="panel flex flex-[999_1_560px] items-center justify-center p-16 text-sm text-muted-foreground">{t.grading.selectOne}</div>
        ) : null}
      </div>
    </div>
  );
}
