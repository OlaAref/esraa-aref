import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export function StatTile({ label, value, note, dot, to }: { label: string; value: React.ReactNode; note?: string; dot: string; to?: string }) {
  const body = (
    <>
      <span className="flex items-center justify-between text-[13px] text-muted-foreground">
        {label}
        <span className={cn('size-2 rounded-full', dot)} aria-hidden />
      </span>
      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="font-serif text-[40px] leading-none">{value}</span>
        {note && <span className="text-[13px] text-subtle-foreground">{note}</span>}
      </span>
    </>
  );
  const cls = 'panel flex min-h-[104px] flex-col justify-between gap-4 p-5';
  return to ? <Link to={to} className={cn(cls, 'transition-shadow hover:shadow-raised')}>{body}</Link> : <div className={cls}>{body}</div>;
}
