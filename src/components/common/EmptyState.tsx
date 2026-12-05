import { cn } from '@/lib/utils';

export function EmptyIllustration({ className }: { className?: string }) {
  return (
    <svg width="88" height="72" viewBox="0 0 88 72" fill="none" aria-hidden className={cn('rtl:-scale-x-100', className)}>
      <rect x="10" y="14" width="52" height="44" rx="4" className="fill-muted stroke-input" />
      <rect x="20" y="8" width="52" height="44" rx="4" className="fill-card stroke-faint" />
      <path d="M30 22h28M30 30h20M30 38h24" className="stroke-input" strokeWidth="3" strokeLinecap="round" />
      <circle cx="64" cy="48" r="12" className="fill-card stroke-primary" strokeWidth="2.5" />
      <path d="m73 57 8 8" className="stroke-primary" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function EmptyState({ title, body, action, icon, className, dashed = true }: {
  title: React.ReactNode;
  body?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  dashed?: boolean;
}) {
  return (
    <div className={cn('flex flex-col items-center gap-3.5 rounded-md px-6 py-16 text-center', dashed && 'border border-dashed border-input bg-card', className)}>
      {icon ?? <EmptyIllustration />}
      <h3 className="font-serif text-2xl">{title}</h3>
      {body && <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{body}</p>}
      {action && <div className="mt-1.5">{action}</div>}
    </div>
  );
}
