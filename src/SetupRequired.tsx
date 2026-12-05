import { LogoMark, Wordmark } from '@/components/common/Logo';
import { useI18n } from '@/i18n';

/** Shown when the Supabase env vars are missing, instead of a wall of failed requests. */
export function SetupRequired() {
  const { t } = useI18n();
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="panel flex max-w-lg flex-col gap-4 p-8">
        <span className="flex items-center gap-2.5"><LogoMark /><Wordmark /></span>
        <h1 className="font-serif text-3xl">{t.setup.title}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">{t.setup.body}</p>
        <pre dir="ltr" className="overflow-x-auto rounded-sm bg-muted p-3 text-left font-mono text-xs">{`VITE_SUPABASE_URL=https://<project>.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…`}</pre>
      </div>
    </main>
  );
}
