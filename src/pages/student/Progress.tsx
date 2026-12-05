import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/common/PageHeader';
import { ProgressRing } from '@/components/common/ProgressRing';
import { ErrorState, PageSkeleton } from '@/components/common/States';
import { LessonStatusBadge } from '@/components/common/StatusBadge';
import { Progress as Bar } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useStudentLessons } from '@/hooks/useStudentLessons';
import { useI18n } from '@/i18n';
import { formatClock } from '@/lib/time';
import { course } from '@/lib/course';

export default function ProgressPage() {
  const { t, l } = useI18n();
  const { data, isLoading, isError, refetch } = useStudentLessons();
  if (isLoading) return <PageSkeleton cards={0} />;
  if (isError || !data) return <div className="page"><ErrorState onRetry={refetch} /></div>;
  const overall = Math.round(data.reduce((a, x) => a + x.progress.percent, 0) / data.length);

  return (
    <div className="page flex flex-col gap-7">
      <PageHeader
        bordered
        eyebrow={l(course.title)}
        title={t.nav.progress}
        aside={
          <ProgressRing value={overall} size={96} stroke={8} label={`${t.dashboard.overall} ${overall}%`}>
            <span className="font-serif text-2xl leading-none">{overall}%</span>
          </ProgressRing>
        }
      />
      <div className="panel overflow-hidden">
        <Table className="min-w-[760px]">
          <TableHeader>
            <tr>
              <TableHead>{t.manage.lesson}</TableHead>
              <TableHead className="w-48">{t.instructor.progress}</TableHead>
              <TableHead>{t.lesson.slides}</TableHead>
              <TableHead>{t.lesson.lecture}</TableHead>
              <TableHead>{t.lesson.assessment}</TableHead>
              <TableHead className="w-32">{t.instructor.status}</TableHead>
            </tr>
          </TableHeader>
          <TableBody>
            {data.map((x) => (
              <TableRow key={x.id}>
                <TableCell>
                  <Link to={`/lessons/${x.id}`} className="flex flex-col gap-0.5 hover:text-primary">
                    <span className="font-mono text-[11px] text-subtle-foreground">{t.common.lessonN(x.order)}</span>
                    <span className="font-medium">{l(x.title)}</span>
                  </Link>
                </TableCell>
                <TableCell><span className="flex items-center gap-2"><Bar value={x.progress.percent} /><span className="w-9 font-mono text-xs text-muted-foreground">{x.progress.percent}%</span></span></TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">{x.presentation ? `${x.progress.slidePage}/${x.presentation.pageCount}` : '—'}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">{x.videoUrl ? `${formatClock(x.progress.videoSeconds)} / ${formatClock(x.videoDurationSeconds)}` : '—'}</TableCell>
                <TableCell className="font-mono text-xs">
                  {x.result && !x.result.pendingManual ? (
                    <Link to={`/assessments/${x.assessment!.id}/results`} className="text-primary hover:underline">{x.result.percent}%</Link>
                  ) : x.assessment ? <span className="text-muted-foreground">—</span> : ''}
                </TableCell>
                <TableCell><LessonStatusBadge status={x.status} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
