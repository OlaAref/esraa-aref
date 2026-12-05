import { cn } from '@/lib/utils';

export function LogoMark({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn('flex size-[30px] items-center justify-center rounded-sm', inverted ? 'bg-sidebar-foreground text-sidebar' : 'bg-foreground text-background', className)}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 2.5l5 2.9v5.7l-5 2.9-5-2.9V5.4z"/>
        <path d="M7 5.4l5 2.9 5-2.9M12 8.3v5.7"/>
        <path d="M5.5 18.5l2.7-4M18.5 18.5l-2.7-4"/>
        <ellipse cx="12" cy="19.5" rx="7" ry="2"/>
      </svg>
    </span>
  );
}

/** The wordmark is always set in Newsreader, whatever the UI language. */
export function Wordmark({ className }: { className?: string }) {
    return <span className={cn('text-xl leading-none', className)}
                 style={{fontFamily: 'Newsreader, Georgia, serif'}}>EsraaAref</span>;
}
