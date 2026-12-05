import { Link } from 'react-router-dom';
import {Clock, Layers, Lock} from 'lucide-react';
import { LessonStatusBadge } from '@/components/common/StatusBadge';
import type { StudentLesson } from '@/hooks/useStudentLessons';
import { useI18n } from '@/i18n';
import {cn} from '@/lib/utils';

function Bar({ value }: { value: number }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full bg-primary" style={{ width: `${value}%` }} /></span>
      <span className="min-w-9 text-end font-mono text-xs text-muted-foreground">{value}%</span>
    </span>
  );
}

function LockedBadge() {
    const {t} = useI18n();
    return <span
        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground"><Lock
        className="size-3"/>{t.lesson.locked}</span>;
}

export function LessonCard({ lesson }: { lesson: StudentLesson }) {
  const { t, l } = useI18n();
  return (
      <Link to={`/lessons/${lesson.id}`}
            className={cn('panel group flex flex-col gap-4 p-[22px] transition-[border-color,box-shadow] hover:border-faint/70 hover:shadow-raised', lesson.locked && 'opacity-60')}>
      <span className="flex items-start justify-between">
        <span className="font-serif text-[34px] leading-none text-faint">{String(lesson.order).padStart(2, '0')}</span>
          {lesson.locked ? <LockedBadge/> : <LessonStatusBadge status={lesson.status}/>}
      </span>
      <span className="flex flex-1 flex-col gap-2">
        <span className="font-serif text-[22px] leading-tight group-hover:text-primary rtl:leading-normal">{l(lesson.title)}</span>
        <span className="text-sm leading-relaxed text-muted-foreground rtl:leading-loose">{l(lesson.summary)}</span>
      </span>
      <span className="flex gap-4 text-[13px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><Clock className="size-3.5" />{t.common.minutes(lesson.durationMinutes)}</span>
        <span className="inline-flex items-center gap-1.5"><Layers className="size-3.5" />{t.common.activities(lesson.activityCount)}</span>
      </span>
      <span className="border-t border-border/70 pt-3.5"><Bar value={lesson.progress.percent} /></span>
    </Link>
  );
}

export function LessonRow({ lesson }: { lesson: StudentLesson }) {
  const { t, l } = useI18n();
  return (
      <Link to={`/lessons/${lesson.id}`}
            className={cn('flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-border/70 px-[22px] py-[18px] transition-colors last:border-0 hover:bg-surface', lesson.locked && 'opacity-60')}>
      <span className="w-9 font-serif text-2xl text-faint">{String(lesson.order).padStart(2, '0')}</span>
      <span className="flex min-w-0 flex-[1_1_280px] flex-col gap-1">
        <span className="text-[15px] font-medium">{l(lesson.title)}</span>
        <span className="truncate text-[13px] text-subtle-foreground">{l(lesson.summary)}</span>
      </span>
      <span className="hidden w-40 text-[13px] text-muted-foreground sm:block">{t.common.minutes(lesson.durationMinutes)} · {t.common.activities(lesson.activityCount)}</span>
      <span className="w-[150px]"><Bar value={lesson.progress.percent} /></span>
          <span className="flex w-[110px] justify-end">{lesson.locked ? <LockedBadge/> :
              <LessonStatusBadge status={lesson.status}/>}</span>
    </Link>
  );
}
