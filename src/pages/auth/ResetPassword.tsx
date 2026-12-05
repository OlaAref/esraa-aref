import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { homeFor } from '@/components/layout/nav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { useI18n } from '@/i18n';
import { useAuth } from '@/providers/auth';
import { AuthError, authService } from '@/services/auth';

/** Landing page for the password-reset email link (Supabase signs the user in with a recovery session). */
export default function ResetPassword() {
  const { t } = useI18n();
  const { user, ready, endRecovery } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [tried, setTried] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const weak = password.length < 8;
  const mismatch = password !== confirm;

  if (!ready) return null;
  if (!user) {
    return (
      <div className="flex flex-col gap-[18px]">
        <span className="flex size-[52px] items-center justify-center rounded-full bg-danger-soft text-danger"><KeyRound className="size-6" strokeWidth={1.75} /></span>
        <h1 className="font-serif text-4xl tracking-[-0.015em] rtl:leading-snug">{t.auth.linkInvalidTitle}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">{t.auth.linkInvalidBody}</p>
        <Button asChild><Link to="/forgot-password">{t.auth.requestNewLink}</Link></Button>
        <Button variant="secondary" asChild><Link to="/login">{t.auth.backToSignIn}</Link></Button>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (weak || mismatch) return;
    setLoading(true);
    setError('');
    try {
      await authService.updatePassword(password);
      endRecovery();
      toast.success(t.auth.passwordUpdated);
      navigate(homeFor(user!.role), { replace: true });
    } catch (err) {
      setError(err instanceof AuthError && err.code === 'weak_password' ? t.auth.weakError : t.auth.genericError);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className="font-serif text-4xl tracking-[-0.015em] rtl:leading-snug">{t.auth.newPasswordTitle}</h1>
        <p className="text-sm text-muted-foreground">{t.auth.newPasswordSub}</p>
      </div>
      {error && <div role="alert" className="rounded-md bg-danger-soft px-3.5 py-3 text-[13px] text-danger">{error}</div>}
      <Field label={t.auth.newPassword} htmlFor="np" error={tried && weak && t.auth.weakError}>
        <Input id="np" type="password" dir="ltr" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} invalid={tried && weak} className="h-[46px]" />
      </Field>
      <Field label={t.auth.confirmPassword} htmlFor="np2" error={tried && !weak && mismatch && t.auth.mismatch}>
        <Input id="np2" type="password" dir="ltr" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} invalid={tried && !weak && mismatch} className="h-[46px]" />
      </Field>
      <Button type="submit" size="lg" loading={loading}>{t.auth.savePassword}</Button>
    </form>
  );
}
