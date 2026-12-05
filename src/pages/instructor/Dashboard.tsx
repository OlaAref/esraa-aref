import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Avatar, avatarSeed } from '@/components/common/Avatar';
import { ErrorState, PageSkeleton } from '@/components/common/States';
import { StatTile } from '@/components/common/StatTile';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useCohort } from '@/hooks/queries';
import { useI18n } from '@/i18n';
import { course } from '@/lib/course';
import { computeResult } from '@/lib/scoring';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth';
import type { Student } from '@/types';

const DAY = 86400000;

/** Flags students who need a nudge: no activity for two weeks, low scores or falling behind. */
function studentFlag(s: Student, expected: number): 'atRisk' | 'below60' | 'behind' | 'inactive' | null {
  if (Date.now() - new Date(s.lastActiveAt).getTime() > 14 * DAY) return 'inactive';
  if (s.averageScore !== null && s.averageScore < 60) return 'below60';
  if (s.progressPercent < expected * 0.5) return 'atRisk';
  if (s.progressPercent < expected * 0.8) return 'behind';
  return null;
}

const BANDS = ['<50', '50s', '60s', '70s', '80s', '90+'] as const;
const band = (p: number) => (p < 50 ? 0 : p >= 90 ? 5 : Math.floor(p / 10) - 4);
const median = (xs: number[]) => {
  const v = [...xs].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) / 2);
};
const flagTone = { atRisk: 'danger', below60: 'danger', behind: 'warning', inactive: 'neutral' } as const;

export default function InstructorDashboard() {
  const { t, l, ago } = useI18n();
  const { user } = useAuth();
  const cohort = useCohort();

  if (cohort.isLoading) return <PageSkeleton />;
  if (cohort.isError || !cohort.data) return <div className="page"><ErrorState onRetry={() => cohort.refetch()} /></div>;

  const { lessons: ls, assessments, submissions, students, activity, lessonStats } = cohort.data;
  const cohortSize = students.length;
  const turnedIn = submissions.filter((s) => s.status !== 'draft');
  const pending = turnedIn.filter((s) => s.status === 'submitted').length;
  const published = ls.filter((x) => x.published).length;
  const oldest = turnedIn.filter((s) => s.status === 'submitted').map((s) => s.submittedAt!).sort()[0];
  const byId = new Map(students.map((s) => [s.id, s]));
  const stat = new Map(lessonStats.map((x) => [x.lessonId, x]));

  // Expected progress: share of published lessons whose assessment deadline has passed.
    const pastDue = ls.filter((x) => x.published && assessments.some((a) => a.lessonId === x.id && a.dueAt && new Date(a.dueAt).getTime() < Date.now())).length;
  const expected = published ? Math.round((pastDue / published) * 100) : 0;
  const attention = students.filter((s) => studentFlag(s, expected)).sort((a, b) => a.progressPercent - b.progressPercent).slice(0, 8);

  // Distribution for the most recent assessment with released grades.
  const gradedFor = (aid: string) => submissions.filter((x) => x.assessmentId === aid && x.status === 'graded');
    const distA = [...assessments].filter((a) => gradedFor(a.id).length > 0).sort((a, b) => (b.dueAt ?? '9999').localeCompare(a.dueAt ?? '9999'))[0];
  const scores = distA ? gradedFor(distA.id).map((x) => computeResult(distA, x).percent) : [];
  const dist = BANDS.map((b, i) => ({ band: b, count: scores.filter((p) => band(p) === i).length }));
  const maxBand = Math.max(1, ...dist.map((d) => d.count));
  const distLesson = distA ? ls.find((x) => x.id === distA.lessonId) : undefined;
  const distSubmitted = distA ? submissions.filter((x) => x.assessmentId === distA.id && x.status !== 'draft').length : 0;
  const lowest = ls
    .filter((x) => x.published && stat.get(x.id)?.average != null)
    .sort((a, b) => stat.get(a.id)!.average! - stat.get(b.id)!.average!)[0];
  const parts = user ? l(user.name).split(' ') : [];
  const greetName = parts[0]?.endsWith('.') ? parts.slice(0, 2).join(' ') : parts[0] ?? '';

  return (
    <div className="page flex flex-col gap-7">
      <section className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex max-w-2xl flex-col gap-2.5">
          <span className="eyebrow">{t.instructor.eyebrow(l(course.title), l(course.term), course.week)}</span>
          <h1 className="font-serif text-[40px] leading-[1.08] tracking-[-0.015em] sm:text-h1 rtl:leading-[1.35]">{t.instructor.greeting(greetName)}</h1>
          <p className="text-base leading-relaxed text-muted-foreground">{t.instructor.introLive(pending)}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="secondary" asChild><Link to="/teach/lessons?new=1"><Plus />{t.instructor.newLesson}</Link></Button>
          <Button asChild><Link to="/teach/submissions">{t.instructor.grade(pending)}</Link></Button>
        </div>
      </section>

      <section className="grid grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-4">
        <StatTile label={t.instructor.totalLessons} value={ls.length} note={t.instructor.lessonsNote(published, ls.length - published)} dot="bg-faint" to="/teach/lessons" />
        <StatTile label={t.instructor.students} value={cohortSize} note={l(course.term)} dot="bg-primary" />
        <StatTile label={t.instructor.totalSubmissions} value={turnedIn.length} note={t.instructor.submissionsNote(assessments.length)} dot="bg-success" to="/teach/submissions" />
        <StatTile label={t.instructor.pending} value={pending} note={oldest ? t.instructor.oldestWaiting(Math.floor((Date.now() - new Date(oldest).getTime()) / DAY)) : t.instructor.allMarked} dot="bg-highlight" to="/teach/submissions" />
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <Card className="flex flex-col gap-5 p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-base font-semibold">{t.instructor.performance}</h2>
            <span className="flex gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-[2px] bg-primary" />{t.instructor.completion}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-3 w-0.5 bg-highlight" />{t.instructor.avgScore}</span>
            </span>
          </div>
          <div className="flex flex-col gap-3.5">
            {ls.filter((x) => x.published).map((x) => {
              const p = stat.get(x.id) ?? { completion: 0, average: null };
              return (
                <div key={x.id} className="grid grid-cols-[minmax(0,150px)_minmax(0,1fr)_84px] items-center gap-3.5">
                  <span className="truncate text-[13px]" title={l(x.title)}><span className="font-mono text-[11px] text-subtle-foreground">{String(x.order).padStart(2, '0')}</span> {l(x.title)}</span>
                  <div className="relative h-[22px] rounded-[3px] bg-accent">
                    <div className="flex h-full items-center justify-end rounded-[3px] bg-primary pe-1.5" style={{ width: `${p.completion}%` }}>
                      {p.completion >= 18 && <span className="font-mono text-[11px] text-primary-foreground">{p.completion}%</span>}
                    </div>
                    {p.average !== null && <div className="absolute -bottom-[3px] -top-[3px] w-0.5 bg-highlight ltr:left-[var(--x)] rtl:right-[var(--x)]" style={{ '--x': `${p.average}%` } as React.CSSProperties} />}
                  </div>
                  <span className={cn('text-end font-mono text-xs', p.average === null && 'text-subtle-foreground')}>{p.average !== null ? t.instructor.avg(p.average) : t.instructor.noScores}</span>
                </div>
              );
            })}
          </div>
          <p className="border-t border-border/70 pt-3.5 text-[13px] leading-relaxed text-muted-foreground">{lowest ? t.instructor.perfLive(lowest.order, stat.get(lowest.id)!.average!) : t.instructor.perfEmpty}</p>
        </Card>

        <Card className="flex flex-col gap-5 p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-base font-semibold">{distLesson ? t.instructor.distributionFor(distLesson.order) : t.instructor.distribution}</h2>
            {distA && <span className="text-xs text-subtle-foreground">{t.instructor.submittedOf(distSubmitted, cohortSize)}</span>}
          </div>
          {!distA ? <p className="flex h-[180px] items-center justify-center text-sm text-muted-foreground">{t.instructor.noDistribution}</p> : <>
          <div dir="ltr" className="flex h-[180px] items-end gap-2.5 border-b">
            {dist.map((d) => (
              <div key={d.band} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <span className="font-mono text-[11px] text-muted-foreground">{d.count}</span>
                <div className={cn('w-full rounded-t-[3px]', d.band === '<50' ? 'bg-highlight' : 'bg-primary')} style={{ height: `${(d.count / maxBand) * 100}%` }} />
              </div>
            ))}
          </div>
          <div dir="ltr" className="-mt-2.5 flex gap-2.5">
            {dist.map((d) => <span key={d.band} className="flex-1 text-center font-mono text-[11px] text-subtle-foreground">{d.band}</span>)}
          </div>
          <div className="flex flex-wrap gap-6 text-[13px] text-muted-foreground">
            <span>{t.instructor.median} <strong className="font-semibold text-foreground">{median(scores)}%</strong></span>
            <span>{t.instructor.passRate} <strong className="font-semibold text-foreground">{Math.round((scores.filter((p) => p >= distA.passPercent).length / scores.length) * 100)}%</strong></span>
            <span>{t.instructor.below50} <strong className="font-semibold text-foreground">{t.instructor.belowCount(scores.filter((p) => p < 50).length)}</strong></span>
          </div>
          </>}
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <Card className="flex flex-col">
          <CardHeader><CardTitle>{t.instructor.activity}</CardTitle><span className="text-xs text-subtle-foreground">{t.instructor.recent}</span></CardHeader>
          {activity.length === 0 && <p className="px-6 py-8 text-center text-sm text-muted-foreground">{t.instructor.noActivity}</p>}
          {activity.map((a) => {
            const s = byId.get(a.studentId);
            if (!s) return null;
            const what = a.kind === 'asked' ? t.instructor.act.asked(a.lessonOrder, l(a.detail)) : t.instructor.act[a.kind](a.lessonOrder);
            return (
              <div key={a.id} className="flex items-center gap-3.5 border-b border-border/70 px-6 py-3.5 last:border-0">
                <Avatar initials={l(s.initials)} seed={avatarSeed(s.id)} />
                <span className="min-w-0 flex-1 text-[13px] leading-relaxed"><strong className="font-semibold">{l(s.name)}</strong> {what}</span>
                <span className="shrink-0 text-xs text-subtle-foreground">{ago(a.at)}</span>
              </div>
            );
          })}
        </Card>

        <Card className="flex flex-col">
          <CardHeader><CardTitle>{t.instructor.attention}</CardTitle><span className="text-xs text-subtle-foreground">{t.instructor.attentionSub}</span></CardHeader>
          {attention.length === 0 ? <p className="px-6 py-8 text-center text-sm text-muted-foreground">{cohortSize ? t.instructor.noAttention : t.instructor.noStudents}</p> : (
          <Table className="min-w-[440px] text-[13px]">
            <TableHeader>
              <tr>
                <TableHead>{t.instructor.student}</TableHead>
                <TableHead className="w-32">{t.instructor.progress}</TableHead>
                <TableHead>{t.instructor.average}</TableHead>
                <TableHead>{t.instructor.status}</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {attention.map((s) => {
                const f = studentFlag(s, expected)!;
                return (
                  <TableRow key={s.id}>
                    <TableCell className="py-3"><span className="flex flex-col gap-0.5"><span className="font-medium">{l(s.name)}</span><span className="text-xs text-subtle-foreground">{t.instructor.active(ago(s.lastActiveAt))}</span></span></TableCell>
                    <TableCell><span className="flex items-center gap-2"><span className="h-1 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full bg-primary" style={{ width: `${s.progressPercent}%` }} /></span><span className="font-mono text-[11px] text-muted-foreground">{s.progressPercent}%</span></span></TableCell>
                    <TableCell className="font-mono">{s.averageScore !== null ? `${s.averageScore}%` : '—'}</TableCell>
                    <TableCell><Badge tone={flagTone[f]}>{t.instructor[f]}</Badge></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          )}
        </Card>
      </section>
    </div>
  );
}
