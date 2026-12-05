import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

/** EN | عربي segmented toggle. The current language is highlighted. */
export function LanguageSwitch({ className }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();
  const item = (code: 'en' | 'ar', label: string) => (
    <button
      type="button"
      lang={code}
      onClick={() => setLocale(code)}
      aria-pressed={locale === code}
      className={cn(
          'flex h-10 items-center rounded-xs px-3.5 text-xs font-semibold transition-colors lg:h-[26px] lg:px-2',
        code === 'ar' && 'text-[13px] [font-family:"IBM_Plex_Sans_Arabic",system-ui,sans-serif]',
        locale === code ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground',
      )}
    >
      {label}
    </button>
  );
  return (
      <div role="group" aria-label={t.topbar.language}
           className={cn('flex h-[50px] items-center gap-0.5 rounded-sm border bg-card p-[3px] lg:h-[34px]', className)}>
      {locale === 'en' ? <>{item('en', 'EN')}{item('ar', 'عربي')}</> : <>{item('ar', 'عربي')}{item('en', 'EN')}</>}
    </div>
  );
}
