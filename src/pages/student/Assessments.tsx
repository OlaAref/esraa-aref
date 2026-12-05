import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorState, PageSkeleton } from '@/components/common/States';
import { Badge } from '@/components/ui/badge';
import { useStudentLessons } from '@/hooks/useStudentLessons';
import { useI18n } from '@/i18n';
import { daysUntil } from '@/lib/time';

export default function Assessments() {
  const { t, l, date } = useI18n();
  const { data, isLoading, isError, refetch } = useStudentLessons();
  if (isLoading) return <PageSkeleton cards={0} />;
  if (isError || !data) return <div className="page"><ErrorState onRetry={refetch} /></div>;
  const items = data.filter((x) => x.assessment);

  return (
    <div className="page flex flex-col gap-7">
      <PageHeader bordered title={t.nav.assessments} description={t.assessment.chooseSub} />
      {items.length === 0 ? (
        <EmptyState title={t.assessment.choose} body={t.lesson.noAssessment} />
      ) : (
        <div className="panel overflow-hidden">
          {items.map((x) => {
            const a = x.assessment!;
            const done = x.submission && x.submission.status !== 'draft';
              const d = a.dueAt ? daysUntil(a.dueAt) : null;
            const to = done ? `/assessments/${a.id}/results` : `/assessments/${a.id}/take`;
            return (
              <Link key={a.id} to={to} className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-border/70 px-6 py-5 transition-colors last:border-0 hover:bg-surface">
                <span className="w-9 font-serif text-2xl text-faint">{String(x.order).padStart(2, '0')}</span>
                <span className="flex min-w-0 flex-[1_1_260px] flex-col gap-1">
                  <span className="text-[15px] font-medium">{l(a.title)}</span>
                  <span className="truncate text-[13px] text-subtle-foreground">{l(x.title)} · {t.common.questions(a.questions.length)} · {t.common.points(a.questions.reduce((s, q) => s + q.points, 0))}</span>
                </span>
                  <span className="text-[13px] text-muted-foreground">{t.assessment.statusDue(a.dueAt ? date(a.dueAt, {
                      day: 'numeric',
                      month: 'long'
                  }) : null)}</span>
                <span className="flex w-40 justify-end">
                  {done && x.result ? (
                    <Badge tone={x.result.pendingManual ? 'warning' : 'success'}>{x.result.pendingManual ? t.results.pendingReview : `${t.status.graded} · ${x.result.percent}%`}</Badge>
                  ) : x.submission ? (
                    <Badge tone="warning">{t.status.in_progress}</Badge>
                  ) : d !== null && d >= 0 && d <= 7 ? (
                    <Badge tone="danger">{t.dashboard.dueInDays(d)}</Badge>
                  ) : (
                    <Badge>{t.status.not_started}</Badge>
                  )}
                </span>
                <ArrowRight className="rtl-flip size-4 text-subtle-foreground" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
