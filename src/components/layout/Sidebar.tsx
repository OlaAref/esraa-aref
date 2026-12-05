import { Link, NavLink } from 'react-router-dom';
import { LogoMark, Wordmark } from '@/components/common/Logo';
import { useStudentLessons } from '@/hooks/useStudentLessons';
import { useCohort, useLessons, useSubmissions } from '@/hooks/queries';
import { useI18n } from '@/i18n';
import { course } from '@/lib/course';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth';
import type { Role } from '@/types';
import { homeFor, navByRole, type NavItem } from './nav';

function useBadges(role: Role) {
  const student = useStudentLessons();
  const subs = useSubmissions();
  if (role === 'student') {
    const list = student.data ?? [];
    return {
      lessons: list.length || undefined,
      pendingAssessments: list.filter((l) => l.assessment && (!l.submission || l.submission.status === 'draft') && l.status !== 'not_started').length || undefined,
    } as Record<string, number | undefined>;
  }
  return { toGrade: subs.data?.filter((s) => s.status === 'submitted').length || undefined } as Record<string, number | undefined>;
}

function NavRow({ item, badge, onNavigate }: { item: NavItem; badge?: number; onNavigate?: () => void }) {
  const { t } = useI18n();
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex h-10 items-center gap-3 rounded-sm px-3 text-sm font-medium transition-colors',
          isActive ? 'bg-sidebar-active text-sidebar-active-foreground' : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground',
        )
      }
    >
      <Icon className={cn('size-[18px]', item.flip && 'rtl-flip')} strokeWidth={1.75} aria-hidden />
      <span className="flex-1 truncate">{item.label(t)}</span>
      {badge !== undefined && item.badge === 'lessons' && <span className="font-mono text-[11px] text-subtle-foreground">{badge}</span>}
      {badge !== undefined && item.badge !== 'lessons' && (
        <span className={cn('flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold', item.badge === 'toGrade' ? 'bg-primary text-primary-foreground' : 'bg-danger text-white')}>
          {badge}
        </span>
      )}
    </NavLink>
  );
}

/** Role-aware sidebar. Students get a light rail; instructors a dark one (tokens in index.css). */
export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { role } = useAuth();
  const { t, l } = useI18n();
  const nav = navByRole[role];
  const badges = useBadges(role);
  const lessons = useLessons(role === 'instructor');
  const cohort = useCohort(role === 'instructor');
  const live = lessons.data?.filter((x) => x.published).length ?? 0;
  const student = useStudentLessons();
  const overall = student.data?.length ? Math.round(student.data.reduce((a, x) => a + x.progress.percent, 0) / student.data.length) : 0;

  return (
    <div className="flex h-full flex-col gap-7 px-3.5 py-5 text-sidebar-foreground">
      <Link to={homeFor(role)} onClick={onNavigate} className="flex items-center gap-2.5 px-2 py-1">
        <LogoMark inverted={role === 'instructor'} />
        <span className="flex min-w-0 flex-col gap-1">
          <span className="flex items-center gap-1.5">
            <Wordmark />
            {role === 'instructor' && <span className="text-[10px] font-semibold uppercase tracking-wider text-[#AEB8FF]">{t.brand.teach}</span>}
          </span>
          <span className="truncate text-[11px] text-sidebar-muted">{role === 'instructor' ? l(course.title) : l(course.programme)}</span>
        </span>
      </Link>

      <nav aria-label={role === 'instructor' ? t.common.teach : t.common.learn} className="flex flex-col gap-0.5">
        <span className="eyebrow px-3 pb-2 !text-[10px] !text-sidebar-muted">{role === 'instructor' ? t.common.teach : t.common.learn}</span>
        {nav.main.map((item) => <NavRow key={item.to} item={item} badge={item.badge ? badges[item.badge] : undefined} onNavigate={onNavigate} />)}
      </nav>

      <nav aria-label={t.common.account} className="flex flex-col gap-0.5">
        <span className="eyebrow px-3 pb-2 !text-[10px] !text-sidebar-muted">{t.common.account}</span>
        {nav.account.map((item) => <NavRow key={item.to} item={item} onNavigate={onNavigate} />)}
      </nav>

      <div className="mt-auto flex flex-col gap-3">
        {role === 'student' ? (
          <div className="flex flex-col gap-2.5 rounded-md border border-sidebar-border bg-card p-3.5">
            <span className="text-xs text-subtle-foreground">{t.nav.currentModule}</span>
            <span className="text-[13px] font-medium leading-snug">{l(course.title)}</span>
            <span className="flex items-center gap-2">
              <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full bg-primary" style={{ width: `${overall}%` }} /></span>
              <span className="font-mono text-[11px] text-muted-foreground">{overall}%</span>
            </span>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 rounded-md border border-sidebar-border p-3.5">
            <span className="text-xs text-sidebar-muted">{t.nav.cohort}</span>
            <span className="text-[13px] font-medium">{t.nav.cohortStats(cohort.data?.students.length ?? 0, live, lessons.data?.length ?? 0)}</span>
          </div>
        )}
        <div className="flex items-center justify-center rounded-md bg-white px-3 py-2">
          <img src="/tanta-logo.png" alt={l({en: 'Tanta University', ar: 'جامعة طنطا'})} width={150} height={50}
               className="h-[50px] w-auto max-w-full object-contain"/>
        </div>
      </div>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 border-e border-sidebar-border bg-sidebar lg:block">
      <SidebarContent />
    </aside>
  );
}
