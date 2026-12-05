import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { useI18n } from '@/i18n';
import { toast } from 'sonner';
import { AuthError, authService } from '@/services/auth';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPassword() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [tried, setTried] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [resent, setResent] = useState(false);
  const invalid = !EMAIL.test(email);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (invalid) return;
    setLoading(true);
    try {
      await authService.requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      toast.error(err instanceof AuthError && err.code === 'rate_limited' ? t.auth.rateLimited : t.auth.genericError);
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    try {
      await authService.requestPasswordReset(email);
      setResent(true);
    } catch (err) {
      toast.error(err instanceof AuthError && err.code === 'rate_limited' ? t.auth.rateLimited : t.auth.genericError);
    }
  }

  if (sent) {
    return (
      <div className="flex flex-col gap-[18px]">
        <span className="flex size-[52px] items-center justify-center rounded-full bg-primary-soft text-primary"><Mail className="size-6" strokeWidth={1.75} /></span>
        <h1 className="font-serif text-4xl tracking-[-0.015em] rtl:leading-snug">{t.auth.checkInbox}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">{t.auth.sentBody(email)}</p>
        <p className="text-sm text-muted-foreground">
          {t.auth.noEmail}{' '}
          <button type="button" className="font-medium text-primary hover:underline" onClick={() => void resend()} disabled={resent}>{resent ? t.auth.resent : t.auth.resend}</button>
        </p>
        <Button variant="secondary" asChild><Link to="/login">{t.auth.backToSignIn}</Link></Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <Link to="/login" className="inline-flex items-center gap-1.5 self-start text-[13px] font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="rtl-flip size-3.5" />
        {t.auth.backToSignIn}
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="font-serif text-4xl tracking-[-0.015em] rtl:leading-snug">{t.auth.resetTitle}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">{t.auth.resetSub}</p>
      </div>
      <Field label={t.auth.email} htmlFor="fp-email" error={tried && invalid && t.auth.resetEmailError}>
        <Input id="fp-email" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} invalid={tried && invalid} className="h-[46px] rtl:text-right" />
      </Field>
      <Button type="submit" size="lg" loading={loading}>{loading ? t.auth.sending : t.auth.sendLink}</Button>
    </form>
  );
}
