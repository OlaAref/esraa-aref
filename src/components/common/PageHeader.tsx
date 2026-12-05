import { cn } from '@/lib/utils';

export function PageHeader({ eyebrow, title, description, actions, aside, className, bordered }: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
  bordered?: boolean;
}) {
  return (
    <header className={cn('flex flex-wrap items-end justify-between gap-6', bordered && 'border-b pb-6', className)}>
      <div className="flex max-w-2xl flex-col gap-2.5">
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1 className="font-serif text-[40px] leading-[1.1] tracking-[-0.015em] sm:text-h1 rtl:leading-[1.35]">{title}</h1>
        {description && <p className="text-base leading-relaxed text-muted-foreground text-pretty rtl:leading-loose">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
      {aside}
    </header>
  );
}

export function SectionHeading({ index, children, aside }: { index?: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-3">
      <h2 className="flex items-baseline gap-2.5 text-lg font-semibold tracking-[-0.01em]">
        {index && <span className="font-mono text-xs font-medium text-subtle-foreground">{index}</span>}
        {children}
      </h2>
      {aside && <span className="text-[13px] text-subtle-foreground">{aside}</span>}
    </div>
  );
}
