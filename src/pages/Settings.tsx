import { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { LanguageSwitch } from '@/components/common/LanguageSwitch';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useI18n } from '@/i18n';
import { useAuth } from '@/providers/auth';
import { useTheme, type ThemePreference } from '@/providers/theme';
import { authService } from '@/services/auth';
import { peopleService } from '@/services/people';

function Row({ title, hint, children }: { title: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 px-6 py-5 last:border-0">
      <span className="flex flex-col gap-1">
        <span className="text-sm font-medium">{title}</span>
        {hint && <span className="text-[13px] text-subtle-foreground">{hint}</span>}
      </span>
      {children}
    </div>
  );
}

export default function Settings() {
  const { t, l } = useI18n();
  const { preference, setPreference } = useTheme();
  const { user, refresh } = useAuth();
  const [name, setName] = useState(user ? l(user.name) : '');
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  useEffect(() => setName(user ? l(user.name) : ''), [user, l]);

  async function saveName() {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await peopleService.updateName(name);
      await refresh();
      toast.success(t.settings.nameSaved);
    } catch {
      toast.error(t.common.saveFailed);
    } finally {
      setSaving(false);
    }
  }

  async function sendReset() {
    if (!user) return;
    setSending(true);
    try {
      await authService.requestPasswordReset(user.email);
      toast.success(t.settings.resetSent);
    } catch {
      toast.error(t.common.saveFailed);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="page flex max-w-3xl flex-col gap-7">
      <PageHeader bordered title={t.settings.title} description={t.settings.introLive} />
      <div className="panel">
        <div className="border-b border-border/70 px-6 py-4"><h2 className="text-base font-semibold">{t.settings.profile}</h2></div>
        <Row title={t.settings.nameLabel} hint={t.settings.nameHint}>
          <form
            className="flex w-full max-w-sm gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void saveName();
            }}
          >
            <Input aria-label={t.settings.nameLabel} value={name} onChange={(e) => setName(e.target.value)} className="h-10" />
            <Button type="submit" variant="secondary" loading={saving} disabled={!name.trim() || (user ? name.trim() === l(user.name) : true)}>{t.settings.saveName}</Button>
          </form>
        </Row>
        <Row title={t.auth.email} hint={<span dir="ltr">{user?.email}</span>}>
          <Badge tone={user?.role === 'instructor' ? 'primary' : 'neutral'}>{user?.role === 'instructor' ? t.nav.instructor : t.nav.student}</Badge>
        </Row>
        <Row title={t.settings.password} hint={t.settings.passwordHint}>
          <Button variant="secondary" loading={sending} onClick={() => void sendReset()}>{t.settings.sendReset}</Button>
        </Row>
      </div>
      <div className="panel">
        <Row title={t.settings.language} hint={t.settings.languageHint}><LanguageSwitch /></Row>
        <Row title={t.settings.theme}>
          <Tabs value={preference} onValueChange={(v) => setPreference(v as ThemePreference)}>
            <TabsList>
              <TabsTrigger value="light"><Sun />{t.settings.light}</TabsTrigger>
              <TabsTrigger value="dark"><Moon />{t.settings.dark}</TabsTrigger>
              <TabsTrigger value="system"><Monitor />{t.settings.system}</TabsTrigger>
            </TabsList>
          </Tabs>
        </Row>
      </div>
    </div>
  );
}
