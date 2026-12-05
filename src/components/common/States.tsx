import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/i18n';
import { EmptyState } from './EmptyState';

export function ErrorState({ onRetry, title, body }: { onRetry?: () => void; title?: string; body?: string }) {
  const { t } = useI18n();
  return (
    <EmptyState
      icon={<span className="flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger"><AlertTriangle className="size-5" /></span>}
      title={title ?? t.common.errorTitle}
      body={body ?? t.common.errorBody}
      action={onRetry && <Button variant="secondary" onClick={onRetry}>{t.common.retry}</Button>}
    />
  );
}

/** Generic page skeleton: header + a grid of cards. */
export function PageSkeleton({ cards = 4 }: { cards?: number }) {
  const { t } = useI18n();
  return (
    <div className="page" aria-busy="true" aria-label={t.common.loading}>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-3 w-48" />
        <Skeleton className="h-11 w-80 max-w-full" />
        <Skeleton className="h-4 w-[28rem] max-w-full" />
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: cards }).map((_, i) => (
          <div key={i} className="panel flex flex-col gap-4 p-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-9 w-16" />
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="panel flex flex-col gap-4 p-6">
            <Skeleton className="h-4 w-40" />
            {[0, 1, 2].map((j) => <Skeleton key={j} className="h-12 w-full" />)}
          </div>
        ))}
      </div>
    </div>
  );
}
