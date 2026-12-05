import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { homeFor } from '@/components/layout/nav';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth';
import { AuthError, authService } from '@/services/auth';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function passwordScore(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 14) s++;
  return s;
}

export default function Register() {
  const { t } = useI18n();
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [confirmFor, setConfirmFor] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [tried, setTried] = useState(false);
  const [loading, setLoading] = useState(false);
  const score = passwordScore(password);
  const errors = {
    name: !name.trim() ? t.auth.nameError : '',
    email: !EMAIL.test(email) ? t.auth.emailError : '',
    password: score < 2 ? t.auth.weakError : '',
    terms: !terms ? t.auth.termsError : '',
  };
  const bar = ['bg-danger', 'bg-warning', 'bg-primary', 'bg-primary'][Math.max(0, score - 1)];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    setLoading(true);
    setFormError('');
    try {
      const { needsConfirmation } = await authService.register({ name, email, password });
      if (needsConfirmation) {
        setConfirmFor(email.trim());
        return;
      }
      await refresh();
      toast.success(t.auth.accountCreated);
      navigate(homeFor('student'), { replace: true });
    } catch (err) {
      const code = err instanceof AuthError ? err.code : 'unknown';
      setFormError(code === 'email_taken' ? t.auth.emailTaken : code === 'weak_password' ? t.auth.weakError : code === 'rate_limited' ? t.auth.rateLimited : t.auth.genericError);
    } finally {
      setLoading(false);
    }
  }

  if (confirmFor) {
    return (
      <div className="flex flex-col gap-[18px]">
        <span className="flex size-[52px] items-center justify-center rounded-full bg-primary-soft text-primary"><Mail className="size-6" strokeWidth={1.75} /></span>
        <h1 className="font-serif text-4xl tracking-[-0.015em] rtl:leading-snug">{t.auth.confirmTitle}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">{t.auth.confirmBody(confirmFor)}</p>
        <p className="text-sm text-muted-foreground">
          {t.auth.noEmail}{' '}
          <button
            type="button"
            className="font-medium text-primary hover:underline"
            onClick={() => authService.resendConfirmation(confirmFor).then(() => toast.success(t.auth.confirmationSent), () => toast.error(t.auth.rateLimited))}
          >
            {t.auth.resendConfirmation}
          </button>
        </p>
        <Button variant="secondary" asChild><Link to="/login">{t.auth.backToSignIn}</Link></Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-[18px]">
      <div className="flex flex-col gap-2">
        <h1 className="font-serif text-4xl tracking-[-0.015em] rtl:leading-snug">{t.auth.registerTitle}</h1>
        <p className="text-sm text-muted-foreground">{t.auth.registerSub}</p>
      </div>
      {formError && (
        <div role="alert" className="flex gap-2.5 rounded-md bg-danger-soft px-3.5 py-3 text-[13px] leading-relaxed text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {formError}
        </div>
      )}
      <Field label={t.auth.fullName} htmlFor="name" error={tried && errors.name}>
        <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} invalid={tried && !!errors.name} className="h-[46px]" />
      </Field>
      <Field label={t.auth.universityEmail} htmlFor="reg-email" error={tried && errors.email}>
        <Input id="reg-email" type="email" dir="ltr" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={tried && !!errors.email} className="h-[46px] rtl:text-right" />
      </Field>
      <Field label={t.auth.password} htmlFor="reg-pw" error={tried && errors.password} hint={!password ? t.auth.strengthEmpty : t.auth.strength[score]}>
        <Input id="reg-pw" type="password" dir="ltr" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} invalid={tried && !!errors.password} className="h-[46px]" />
        <span className="mt-0.5 grid grid-cols-4 gap-1" aria-hidden>
          {[0, 1, 2, 3].map((i) => <span key={i} className={cn('h-1 rounded-full', password && i < score ? bar : 'bg-border')} />)}
        </span>
      </Field>
      <label className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-relaxed text-muted-foreground">
        <Checkbox checked={terms} onCheckedChange={(v) => setTerms(v === true)} className="mt-0.5" />
        <span>
          {t.auth.terms}
          {tried && errors.terms && <span role="alert" className="block text-danger">{errors.terms}</span>}
        </span>
      </label>
      <Button type="submit" size="lg" loading={loading}>{loading ? t.auth.creating : t.auth.createAccount}</Button>
      <p className="text-center text-xs leading-relaxed text-subtle-foreground">{t.auth.studentNote}</p>
      <p className="text-center text-sm text-muted-foreground">
          {t.auth.haveAccount} <Link to="/login"
                                     className="inline-block py-2.5 -my-2.5 font-medium text-primary hover:underline">{t.auth.signIn}</Link>
      </p>
    </form>
  );
}
