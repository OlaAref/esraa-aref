import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/** False when the env vars are missing; the app shows a setup screen instead of failing on every request. */
export const supabaseConfigured = Boolean(url && key);

export const supabase = createClient(url ?? 'http://localhost:54321', key ?? 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/** Storage bucket for lesson PDFs (private; read via signed URLs). */
export const PRESENTATIONS_BUCKET = 'presentations';
