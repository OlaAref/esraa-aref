import { useMemo, useState } from 'react';
import { LayoutGrid, List, Search } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorState } from '@/components/common/States';
import { LessonCard, LessonRow } from '@/components/lesson/LessonCard';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useStudentLessons } from '@/hooks/useStudentLessons';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import { course } from '@/lib/course';
import type { LessonStatus } from '@/types';

type Filter = 'all' | LessonStatus;
type Sort = 'order' | 'short' | 'progress' | 'title';
const VIEW_KEY = 'folio.lessons.view';

export default function Lessons() {
  const { t, l, locale } = useI18n();
  const { data, isLoading, isError, refetch } = useStudentLessons();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('order');
  const [view, setView] = useState<'grid' | 'list'>(() => (localStorage.getItem(VIEW_KEY) as 'grid' | 'list') || 'grid');
  const changeView = (v: 'grid' | 'list') => {
    setView(v);
    localStorage.setItem(VIEW_KEY, v);
  };

  const items = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    const list = data.filter((x) => (filter === 'all' || x.status === filter) && (!needle || [x.title.en, x.title.ar, x.summary.en, x.summary.ar].join(' ').toLowerCase().includes(needle)));
    const by: Record<Sort, (a: (typeof list)[0], b: (typeof list)[0]) => number> = {
      order: (a, b) => a.order - b.order,
      short: (a, b) => a.durationMinutes - b.durationMinutes,
      progress: (a, b) => b.progress.percent - a.progress.percent,
      title: (a, b) => l(a.title).localeCompare(l(b.title), locale),
    };
    return [...list].sort(by[sort]);
  }, [data, q, filter, sort, l, locale]);

  if (isError) return <div className="page"><ErrorState onRetry={refetch} /></div>;

  const total = data?.length ?? 0;
  const minutes = data?.reduce((a, x) => a + x.durationMinutes, 0) ?? 0;
  const filters: Array<[Filter, string]> = [['all', t.lessons.all], ['completed', t.status.completed], ['in_progress', t.status.in_progress], ['not_started', t.status.not_started]];

  return (
    <div className="page flex flex-col gap-7">
      <PageHeader
        bordered
        eyebrow={t.lessons.eyebrow(course.module, l(course.title))}
        title={t.lessons.title}
        description={t.lessons.intro}
        aside={
          <div className="flex gap-7">
            <div className="flex flex-col gap-1"><span className="font-serif text-[28px] leading-none">{data?.filter((x) => x.status === 'completed').length ?? '–'}<span className="text-faint">/{total}</span></span><span className="text-xs text-subtle-foreground">{t.lessons.completedStat}</span></div>
            <div className="flex flex-col gap-1"><span className="font-serif text-[28px] leading-none">{t.lessons.hoursMinutes(Math.floor(minutes / 60), minutes % 60)}</span><span className="text-xs text-subtle-foreground">{t.lessons.studyTime}</span></div>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex h-10 min-w-[240px] flex-1 items-center gap-2 rounded-sm border border-input bg-card px-3 text-subtle-foreground focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/15">
          <Search className="size-4" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.lessons.searchPlaceholder} aria-label={t.lessons.searchLabel} className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-subtle-foreground" />
        </label>
        <div role="group" aria-label={t.lessons.filterLabel} className="flex flex-wrap gap-1.5">
          {filters.map(([k, label]) => {
            const count = k === 'all' ? total : data?.filter((x) => x.status === k).length ?? 0;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={filter === k}
                onClick={() => setFilter(k)}
                className={cn('flex h-9 items-center gap-2 rounded-sm border px-3 text-[13px] font-medium transition-colors', filter === k ? 'border-foreground bg-foreground text-background' : 'border-input bg-card hover:border-faint')}
              >
                {label}
                <span className="font-mono text-[11px] opacity-75">{count}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-[13px] text-muted-foreground sm:inline">{t.lessons.sort}</span>
          <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
            <SelectTrigger className="h-9 w-[160px]" aria-label={t.lessons.sort}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="order">{t.lessons.sortOrder}</SelectItem>
              <SelectItem value="short">{t.lessons.sortShort}</SelectItem>
              <SelectItem value="progress">{t.lessons.sortProgress}</SelectItem>
              <SelectItem value="title">{t.lessons.sortTitle}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div role="group" className="flex gap-0.5 rounded-sm bg-muted p-[3px]">
          <button type="button" aria-label={t.lessons.grid} aria-pressed={view === 'grid'} onClick={() => changeView('grid')} className={cn('flex h-[30px] w-8 items-center justify-center rounded-xs', view === 'grid' && 'bg-card shadow-sm')}><LayoutGrid className="size-4" /></button>
          <button type="button" aria-label={t.lessons.list} aria-pressed={view === 'list'} onClick={() => changeView('list')} className={cn('flex h-[30px] w-8 items-center justify-center rounded-xs', view === 'list' && 'bg-card shadow-sm')}><List className="rtl-flip size-4" /></button>
        </div>
      </div>

      <span aria-live="polite" className="-mt-2 text-[13px] text-subtle-foreground">
        {isLoading ? t.common.loading : items.length === total ? t.lessons.showingAll(total) : t.lessons.showing(items.length, total)}
      </span>

      {isLoading ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(320px,100%),1fr))] gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="panel flex flex-col gap-4 p-[22px]"><Skeleton className="h-8 w-10" /><Skeleton className="h-6 w-3/4" /><Skeleton className="h-10 w-full" /><Skeleton className="h-1 w-full" /></div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title={t.lessons.emptyTitle(q.trim())}
          body={t.lessons.emptyBody}
          action={<Button variant="secondary" onClick={() => { setQ(''); setFilter('all'); }}>{t.lessons.clear}</Button>}
        />
      ) : view === 'grid' ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(320px,100%),1fr))] gap-4">
          {items.map((x) => <LessonCard key={x.id} lesson={x} />)}
        </div>
      ) : (
        <div className="panel overflow-hidden">{items.map((x) => <LessonRow key={x.id} lesson={x} />)}</div>
      )}
    </div>
  );
}
