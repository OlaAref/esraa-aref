import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { homeFor } from '@/components/layout/nav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/i18n';
import { useAuth } from '@/providers/auth';
import { AuthError, authService } from '@/services/auth';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const { t, l } = useI18n();
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!EMAIL.test(email) || !password) return setError(t.auth.missingFields);
    setLoading(true);
    setError('');
    setUnconfirmed(false);
    try {
      const user = await signIn(email, password);
      toast.success(t.auth.welcomeToast(l(user.name)));
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== '/' ? from : homeFor(user.role), { replace: true });
    } catch (err) {
      const code = err instanceof AuthError ? err.code : 'unknown';
      if (code === 'email_not_confirmed') setUnconfirmed(true);
      setError(code === 'invalid_credentials' ? t.auth.invalid : code === 'email_not_confirmed' ? t.auth.notConfirmed : code === 'rate_limited' ? t.auth.rateLimited : t.auth.genericError);
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    try {
      await authService.resendConfirmation(email);
      toast.success(t.auth.confirmationSent);
    } catch {
      toast.error(t.auth.rateLimited);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className="font-serif text-4xl tracking-[-0.015em] rtl:leading-snug">{t.auth.welcomeBack}</h1>
        <p className="text-sm text-muted-foreground">{t.auth.signInSub}</p>
      </div>
      {error && (
        <div role="alert" className="flex gap-2.5 rounded-md bg-danger-soft px-3.5 py-3 text-[13px] leading-relaxed text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span className="flex flex-col items-start gap-1.5">
            {error}
            {unconfirmed && <button type="button" onClick={() => void resend()} className="font-medium underline underline-offset-2">{t.auth.resendConfirmation}</button>}
          </span>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">{t.auth.email}</Label>
        <Input id="email" type="email" dir="ltr" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@student.university.edu" className="h-[46px] text-[15px] rtl:text-right" />
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">{t.auth.password}</Label>
          <Link to="/forgot-password"
                className="inline-block py-2.5 -my-2.5 text-[13px] font-medium text-primary hover:underline">{t.auth.forgot}</Link>
        </div>
        <div className="relative">
          <Input id="password" type={show ? 'text' : 'password'} dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-[46px] pe-16 text-[15px]" />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? t.auth.hidePassword : t.auth.showPassword} className="absolute inset-y-0 end-0 px-3.5 text-xs font-medium text-muted-foreground hover:text-foreground">
            {show ? t.auth.hide : t.auth.show}
          </button>
        </div>
      </div>
      <Button type="submit" size="lg" loading={loading}>{loading ? t.auth.signingIn : t.auth.signIn}</Button>
      <p className="text-center text-sm text-muted-foreground">
        {t.auth.newHere} <Link to="/register"
                               className="inline-block py-2.5 -my-2.5 font-medium text-primary hover:underline">{t.auth.createAccount}</Link>
      </p>
    </form>
  );
}
