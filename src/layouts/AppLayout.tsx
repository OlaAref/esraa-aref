import { Outlet, useMatches } from 'react-router-dom';
import {Footer} from '@/components/common/Footer';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import { useI18n } from '@/i18n';
import type { Dict } from '@/i18n/en';

export interface RouteHandle {
  crumb?: (t: Dict) => string;
}

/** Sidebar + top bar shell for both roles. */
export function AppLayout() {
  const { t } = useI18n();
  const matches = useMatches();
  const handle = [...matches].reverse().find((m) => (m.handle as RouteHandle | undefined)?.crumb)?.handle as RouteHandle | undefined;
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar crumb={handle?.crumb?.(t)} />
        <main id="main" className="flex-1">
          <Outlet />
        </main>
          <Footer className="border-t border-border/70"/>
      </div>
    </div>
  );
}
