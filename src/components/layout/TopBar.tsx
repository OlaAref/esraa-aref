import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, LogOut, Menu, Search, Settings, User as UserIcon } from 'lucide-react';
import { LanguageSwitch } from '@/components/common/LanguageSwitch';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useNotifications } from '@/hooks/queries';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth';
import { SidebarContent } from './Sidebar';

export function TopBar({ crumb }: { crumb?: string }) {
  const { t, l, ago } = useI18n();
  const { user, role, signOut } = useAuth();
  const navigate = useNavigate();
  const notes = useNotifications(role, user?.id);
  const readKey = `folio.read-notifications.${user?.id ?? ''}`;
  const [readIds, setReadIdsState] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(readKey) ?? '[]') as string[];
    } catch {
      return [];
    }
  });
  const setReadIds = (f: string[] | ((r: string[]) => string[])) =>
    setReadIdsState((r) => {
      const next = typeof f === 'function' ? f(r) : f;
      try {
        localStorage.setItem(readKey, JSON.stringify(next.slice(-200)));
      } catch {
        /* ignore */
      }
      return next;
    });
  const [menuOpen, setMenuOpen] = useState(false);
  const unread = (notes.data ?? []).filter((n) => !n.read && !readIds.includes(n.id));

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur sm:px-6 lg:px-8">
      <Button variant="secondary" size="icon" className="lg:hidden" aria-label={t.nav.openMenu} onClick={() => setMenuOpen(true)}>
        <Menu />
      </Button>
      <nav aria-label="Breadcrumb" className="hidden min-w-0 sm:flex items-center gap-2 text-sm">
        <span className="hidden whitespace-nowrap text-subtle-foreground sm:inline">{role === 'instructor' ? t.common.teach : t.common.learn}</span>
        <span className="hidden text-faint sm:inline">/</span>
        <span className="truncate font-medium">{crumb}</span>
      </nav>
      <div className="flex-1" />
      <label className="hidden h-[38px] w-64 items-center gap-2 rounded-sm border bg-card px-3 text-subtle-foreground md:flex xl:w-72">
        <Search className="size-4" aria-hidden />
        <input type="search" aria-label={t.common.search} placeholder={role === 'instructor' ? t.topbar.searchInstructor : t.topbar.searchStudent} className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-subtle-foreground" />
        <kbd dir="ltr" className="rounded-xs border px-1.5 py-0.5 font-mono text-[11px]">⌘K</kbd>
      </label>
      <LanguageSwitch />
      <ThemeToggle />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="relative text-muted-foreground" aria-label={t.topbar.unread(unread.length)}>
            <Bell />
            {unread.length > 0 && <span className="absolute end-2.5 top-2.5 size-2 rounded-full border-2 border-background bg-highlight" />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-[340px] p-0">
          <div className="flex items-center justify-between border-b px-4 py-3.5">
            <span className="text-sm font-semibold">{t.topbar.notifications}</span>
            <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => setReadIds((notes.data ?? []).map((n) => n.id))}>
              {t.topbar.markAllRead}
            </button>
          </div>
          {(notes.data ?? []).length === 0 && <p className="px-4 py-6 text-center text-sm text-muted-foreground">{t.topbar.noNotifications}</p>}
          {(notes.data ?? []).map((n) => {
            const isUnread = !n.read && !readIds.includes(n.id);
            return (
              <DropdownMenuItem key={n.id} className="h-auto items-start gap-3 rounded-none border-b border-border/60 px-4 py-3.5 last:border-0" onSelect={() => setReadIds((r) => [...r, n.id])}>
                <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', isUnread ? 'bg-primary' : 'bg-transparent')} />
                <span className="flex flex-col gap-1">
                  <span className="text-[13px] leading-snug">{l(n.text)}</span>
                  <span className="text-xs text-subtle-foreground">{ago(n.at)}</span>
                </span>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="flex h-10 items-center gap-2 rounded-full pe-1.5 ps-1 hover:bg-accent" aria-label={t.topbar.profile}>
            {user && <Avatar initials={l(user.initials)} seed={role === 'instructor' ? 0 : 1} />}
            <ChevronDown className="size-3.5 text-subtle-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="flex flex-col gap-0.5 border-b pb-3">
            <span className="text-sm font-semibold">{user && l(user.name)}</span>
            <span dir="ltr" className="truncate text-start text-xs font-normal text-subtle-foreground rtl:text-end">{user?.email}</span>
          </DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => navigate('/settings')}><UserIcon />{t.topbar.profile}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate('/settings')}><Settings />{t.nav.settings}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            danger
            onSelect={() => {
              void signOut().then(() => navigate('/login'));
            }}
          >
            <LogOut className="rtl-flip" />
            {t.topbar.signOut}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent
          hideClose
          className="!left-0 !top-0 h-full w-[280px] max-w-[85vw] !translate-x-0 !translate-y-0 rounded-none border-e border-sidebar-border bg-sidebar p-0 data-[state=open]:slide-in-from-left rtl:!left-auto rtl:!right-0 rtl:data-[state=open]:slide-in-from-right"
        >
          <DialogTitle className="sr-only">{t.nav.openMenu}</DialogTitle>
          <SidebarContent onNavigate={() => setMenuOpen(false)} />
        </DialogContent>
      </Dialog>
    </header>
  );
}
