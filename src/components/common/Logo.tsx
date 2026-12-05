import { cn } from '@/lib/utils';

export function LogoMark({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn('flex size-[30px] items-center justify-center rounded-sm', inverted ? 'bg-sidebar-foreground text-sidebar' : 'bg-foreground text-background', className)}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M5 4h9l5 5v11H5z" />
        <path d="M14 4v5h5" />
        <path d="M9 14h6M9 17h4" />
      </svg>
    </span>
  );
}

/** The wordmark is always set in Newsreader, whatever the UI language. */
export function Wordmark({ className }: { className?: string }) {
  return <span className={cn('text-xl leading-none', className)} style={{ fontFamily: 'Newsreader, Georgia, serif' }}>Folio</span>;
}
