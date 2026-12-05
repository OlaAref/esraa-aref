import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { I18nProvider } from '@/i18n';
import { AuthProvider } from '@/providers/auth';
import { ThemeProvider } from '@/providers/theme';
import App from './App';
import { SetupRequired } from './SetupRequired';
import { supabaseConfigured } from '@/lib/supabase';
import './index.css';

const queryClient = new QueryClient({
  // One place to tell the user a write failed (RLS refusal, network, validation).
  mutationCache: new MutationCache({
    onError: (err) => {
      console.error(err);
      toast.error((document.documentElement.lang === 'ar' ? ar : en).common.saveFailed);
    },
  }),
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <ThemeProvider>
          <AuthProvider>
            <TooltipProvider delayDuration={300}>
              {supabaseConfigured ? <App /> : <SetupRequired />}
              <Toaster />
            </TooltipProvider>
          </AuthProvider>
        </ThemeProvider>
      </I18nProvider>
    </QueryClientProvider>
  </StrictMode>,
);
