import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import { ProgressRing } from '@/components/common/ProgressRing';
import { ErrorState, PageSkeleton } from '@/components/common/States';
import { StatTile } from '@/components/common/StatTile';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { useStudentLessons } from '@/hooks/useStudentLessons';
import { useI18n } from '@/i18n';
import { daysUntil, formatClock, now } from '@/lib/time';
import { cn } from '@/lib/utils';
import { course } from '@/lib/course';
import { useAuth } from '@/providers/auth';

export default function StudentDashboard() {
  const { t, l, date, ago } = useI18n();
  const { user } = useAuth();
  const { data: lessons, isLoading, isError, refetch } = useStudentLessons();

  if (isLoading) return <PageSkeleton />;
  if (isError || !lessons) return <div className="page"><ErrorState onRetry={refetch} /></div>;

  const overall = Math.round(lessons.reduce((a, x) => a + x.progress.percent, 0) / lessons.length);
  const done = lessons.filter((x) => x.status === 'completed').length;
    const inProgress = lessons.filter((x) => x.status === 'in_progress' && !x.locked);
  const pending = lessons.filter((x) => x.assessment && (!x.submission || x.submission.status === 'draft') && x.status !== 'not_started');
  const nextDue = pending.map((x) => x.assessment!).filter((a) => a.dueAt).sort((a, b) => a.dueAt!.localeCompare(b.dueAt!))[0];
    const resume = [...inProgress].sort((a, b) => (b.progress.lastAccessedAt ?? '').localeCompare(a.progress.lastAccessedAt ?? ''))[0] ?? lessons.find((x) => !x.locked && !x.passed);
  const recent = lessons.filter((x) => x.progress.lastAccessedAt).sort((a, b) => b.progress.lastAccessedAt!.localeCompare(a.progress.lastAccessedAt!)).slice(0, 3);
  const graded = lessons.filter((x) => x.result && x.result.pendingManual === 0);
  const avg = graded.length ? Math.round(graded.reduce((a, x) => a + x.result!.percent, 0) / graded.length) : 0;
  const remainingLessons = lessons.length - done - inProgress.length / 2;
  const finishBy = new Date(now().getTime() + remainingLessons * 7 * 86400000).toISOString();
  const firstName = user ? l(user.name).split(' ')[0] : '';

  type UpNext = { key: string; date: string; title: string; meta: string; tag: string; tone: 'danger' | 'warning' | 'neutral' | 'primary'; to: string };
  const upNext: UpNext[] = [];
  for (const x of pending) {
    const a = x.assessment!;
    const d = a.dueAt ? daysUntil(a.dueAt) : null;
    upNext.push({
      key: a.id,
      date: a.dueAt ?? now().toISOString(),
      title: t.dashboard.assessmentFor(x.order),
      meta: `${t.common.questions(a.questions.length)} · ${t.common.points(a.questions.reduce((s, q) => s + q.points, 0))}`,
      tag: d === null ? t.assessment.noDueDate : t.dashboard.dueInDays(d),
      tone: d === null ? 'neutral' : d <= 5 ? 'danger' : 'warning',
      to: `/assessments/${a.id}/take`
    });
  }
  if (resume && resume.presentation && resume.progress.slidePage < resume.presentation.pageCount) {
    upNext.push({ key: 'slides', date: new Date(now().getTime() + 3 * 86400000).toISOString(), title: t.dashboard.finishSlides(resume.order), meta: `${l(resume.title)} · ${t.dashboard.pagesLeft(resume.presentation.pageCount - resume.progress.slidePage)}`, tag: t.status.in_progress, tone: 'warning', to: `/lessons/${resume.id}` });
  }
  const feedback = lessons.filter((x) => x.submission?.status === 'graded' && (x.submission.feedback || Object.keys(x.submission.questionComments).length)).sort((a, b) => (b.submission!.submittedAt ?? '').localeCompare(a.submission!.submittedAt ?? ''))[0];
  if (feedback) upNext.push({ key: 'fb', date: feedback.submission!.submittedAt!, title: t.dashboard.feedbackOn(feedback.order), meta: (([c, ...r]) => c.toUpperCase() + r.join(''))(t.dashboard.feedbackBy(t.results.yourInstructor)), tag: t.dashboard.new, tone: 'primary', to: `/assessments/${feedback.assessment!.id}/results` });

  return (
    <div className="page flex flex-col gap-8">
      <section className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex max-w-2xl flex-col gap-2.5">
          <span className="eyebrow">{t.dashboard.dateLine(date(now().toISOString(), { weekday: 'long', day: 'numeric', month: 'long' }), course.week, course.weeks)}</span>
          <h1 className="font-serif text-[40px] leading-[1.08] tracking-[-0.015em] sm:text-h1 rtl:leading-[1.35]">{t.dashboard.greeting(firstName)}</h1>
          <p className="text-base leading-relaxed text-muted-foreground rtl:leading-loose">{t.dashboard.intro(l(course.title), overall, pending.length, resume && resume.status === 'in_progress' ? resume.order : null)}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="secondary" asChild><Link to="/lessons">{t.dashboard.allLessons}</Link></Button>
          {resume && (
            <Button asChild>
              <Link to={`/lessons/${resume.id}`}><Play className="rtl-flip" />{t.dashboard.resume(resume.order)}</Link>
            </Button>
          )}
        </div>
      </section>

      <section aria-label={t.dashboard.overall} className="grid gap-4 xl:grid-cols-2">
        <Card className="flex flex-wrap items-center gap-7 p-7">
          <ProgressRing value={overall} label={`${t.dashboard.overall} ${overall}%`}>
            <span className="font-serif text-4xl leading-none">{overall}<span className="text-xl">%</span></span>
            <span className="mt-1 text-xs text-subtle-foreground">{t.dashboard.complete}</span>
          </ProgressRing>
          <div className="flex min-w-[220px] flex-1 flex-col gap-3.5">
            <div className="flex flex-col gap-1">
              <span className="text-[13px] text-subtle-foreground">{t.dashboard.overall}</span>
              <span className="text-lg font-semibold tracking-[-0.01em]">{l(course.title)}</span>
            </div>
            <div className="flex gap-1" aria-label={t.dashboard.byLesson}>
              {lessons.map((x) => (
                <Link key={x.id} to={`/lessons/${x.id}`} title={`${t.common.lessonN(x.order)} · ${l(x.title)} · ${x.progress.percent}%`} className="h-2 flex-1 overflow-hidden rounded-[2px] bg-muted">
                  <span className="block h-full bg-primary" style={{ width: `${x.progress.percent}%` }} />
                </Link>
              ))}
            </div>
            <div className="flex justify-between font-mono text-[11px] text-subtle-foreground">
              <span>{t.common.lessonN(1)}</span>
              <span>{t.common.lessonN(lessons.length)}</span>
            </div>
            <p className="text-[13px] leading-relaxed text-muted-foreground">{t.dashboard.pace(date(finishBy))}</p>
          </div>
        </Card>
        <div className="grid grid-cols-2 gap-4">
          <StatTile label={t.dashboard.totalLessons} value={lessons.length} note={t.dashboard.inModule} dot="bg-faint" to="/lessons" />
          <StatTile label={t.dashboard.completed} value={done} note={t.dashboard.lessonsUnit} dot="bg-primary" to="/progress" />
          <StatTile label={t.dashboard.inProgress} value={inProgress.length} note={t.dashboard.lessonsUnit} dot="bg-warning" to="/lessons" />
          <StatTile label={t.dashboard.pending} value={pending.length}
                    note={nextDue ? t.dashboard.nextDue(date(nextDue.dueAt!, {
                      day: 'numeric',
                      month: 'short'
                    })) : undefined} dot="bg-danger" to="/assessments"/>
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>{t.dashboard.recent}</CardTitle>
            <Link to="/lessons" className="text-[13px] font-medium text-primary hover:underline">{t.common.viewAll}</Link>
          </CardHeader>
          {recent.map((x) => (
            <Link key={x.id} to={`/lessons/${x.id}`} className="flex items-center gap-4 border-b border-border/70 px-6 py-[18px] transition-colors last:border-0 hover:bg-surface">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-accent font-mono text-[13px] font-medium text-muted-foreground">{String(x.order).padStart(2, '0')}</span>
              <span className="flex min-w-0 flex-1 flex-col gap-2">
                <span className="flex justify-between gap-3">
                  <span className="truncate text-sm font-medium">{l(x.title)}</span>
                  <span className="whitespace-nowrap text-xs text-subtle-foreground">{ago(x.progress.lastAccessedAt!)}</span>
                </span>
                <span className="flex items-center gap-2.5">
                  <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full bg-primary" style={{ width: `${x.progress.percent}%` }} /></span>
                  <span className="w-9 text-end font-mono text-xs text-muted-foreground">{x.progress.percent}%</span>
                </span>
                <span className="text-xs text-subtle-foreground">
                  {x.status === 'completed'
                    ? x.result && !x.result.pendingManual ? t.dashboard.completedScore(x.result.percent) : t.status.completed
                    : x.presentation && x.presentation.pageCount > 0 && (!x.videoUrl || x.progress.slidePage < x.presentation.pageCount)
                      ? t.dashboard.slidesAt(x.progress.slidePage, x.presentation.pageCount)
                      : x.videoUrl && x.videoDurationSeconds > 0
                        ? t.dashboard.videoAt(formatClock(x.progress.videoSeconds), formatClock(x.videoDurationSeconds))
                        : t.status.in_progress}
                </span>
              </span>
            </Link>
          ))}
        </Card>

        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>{t.dashboard.upNext}</CardTitle>
            <span className="text-xs text-subtle-foreground">{t.dashboard.items(upNext.length)}</span>
          </CardHeader>
          {upNext.map((u) => (
            <Link key={u.key} to={u.to} className="flex items-start gap-4 border-b border-border/70 px-6 py-4 transition-colors last:border-0 hover:bg-surface">
              <span className="flex w-[54px] shrink-0 flex-col items-center rounded-sm border py-1.5">
                <span className="font-mono text-[10px] uppercase tracking-wider text-subtle-foreground rtl:font-sans rtl:normal-case">{date(u.date, { month: 'short' })}</span>
                <span className="font-serif text-[22px] leading-tight">{date(u.date, { day: 'numeric' })}</span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="text-sm font-medium">{u.title}</span>
                <span className="text-[13px] text-subtle-foreground">{u.meta}</span>
              </span>
              <Badge tone={u.tone}>{u.tag}</Badge>
            </Link>
          ))}
        </Card>
      </section>

      <Card id="progress" className="flex flex-col gap-5 p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold tracking-[-0.01em]">{t.dashboard.scores}</h2>
          {graded.length > 0 && <span className="text-[13px] text-subtle-foreground">{t.dashboard.scoresSummary(avg, graded.length, 79)}</span>}
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(140px,100%),1fr))] items-end gap-3">
          {lessons.filter((x) => x.assessment).map((x) => {
            const r = x.result && x.result.pendingManual === 0 ? x.result : null;
            const due = x.assessment!.dueAt;
            return (
              <Link key={x.id} to={r ? `/assessments/${x.assessment!.id}/results` : `/lessons/${x.id}`} className="group flex flex-col gap-2">
                <div className="flex h-[120px] items-end border-b">
                  <div
                    className={cn('flex flex-1 justify-center rounded-t-[3px] pt-1.5 transition-opacity group-hover:opacity-90', r ? 'bg-primary' : 'bg-[repeating-linear-gradient(135deg,hsl(var(--muted))_0_6px,hsl(var(--background))_6px_12px)]')}
                    style={{ height: `${r ? r.percent : 100}%` }}
                  >
                    <span className={cn('font-mono text-[11px]', r ? 'text-primary-foreground' : 'text-subtle-foreground rtl:font-sans')}>
                      {r ? `${r.percent}%` : due && daysUntil(due) >= 0 ? t.dashboard.dueOn(date(due!, {
                        day: 'numeric',
                        month: 'short'
                      })) : '—'}
                    </span>
                  </div>
                </div>
                <span className="text-xs leading-snug text-muted-foreground">{t.common.lessonN(x.order)} · {l(x.title)}</span>
              </Link>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
