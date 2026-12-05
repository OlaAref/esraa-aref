import { supabase } from '@/lib/supabase';

export class AuthError extends Error {
  constructor(public code: 'invalid_credentials' | 'email_not_confirmed' | 'email_taken' | 'weak_password' | 'rate_limited' | 'unknown', message?: string) {
    super(message ?? code);
  }
}

function toAuthError(e: { message: string; code?: string; status?: number }): AuthError {
  const c = e.code ?? '';
  if (c === 'invalid_credentials' || /invalid login credentials/i.test(e.message)) return new AuthError('invalid_credentials');
  if (c === 'email_not_confirmed' || /not confirmed/i.test(e.message)) return new AuthError('email_not_confirmed');
  if (c === 'user_already_exists' || c === 'email_exists' || /already registered/i.test(e.message)) return new AuthError('email_taken');
  if (c === 'weak_password') return new AuthError('weak_password', e.message);
  if (e.status === 429 || /rate limit/i.test(e.message)) return new AuthError('rate_limited');
  return new AuthError('unknown', e.message);
}

const origin = () => window.location.origin;

/** Supabase Auth. New accounts are always students; instructors are promoted in the database. */
export const authService = {
  async signIn(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw toAuthError(error);
    return data.user;
  },

  /** Returns whether the user must confirm their email before signing in. */
  async register(input: { name: string; email: string; password: string }): Promise<{ needsConfirmation: boolean }> {
    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: { data: { full_name: input.name.trim() }, emailRedirectTo: `${origin()}/login` },
    });
    if (error) throw toAuthError(error);
    // With confirmations on, an existing address comes back with no identities instead of an error.
    if (data.user && data.user.identities?.length === 0) throw new AuthError('email_taken');
    return { needsConfirmation: !data.session };
  },

  async resendConfirmation(email: string) {
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: `${origin()}/login` } });
    if (error) throw toAuthError(error);
  },

  async requestPasswordReset(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${origin()}/reset-password` });
    if (error) throw toAuthError(error);
  },

  async updatePassword(password: string) {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw toAuthError(error);
  },

  async signOut() {
    await supabase.auth.signOut();
  },
};
