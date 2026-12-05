import {
  BookOpen,
  UserRound,
  ClipboardCheck,
  Inbox,
  Layers,
  LayoutGrid,
  ListChecks,
  SlidersHorizontal,
  TrendingUp,
  Award,
  type LucideIcon
} from 'lucide-react';
import type { Dict } from '@/i18n/en';
import type { Role } from '@/types';

export interface NavItem {
  to: string;
  label: (t: Dict) => string;
  icon: LucideIcon;
  badge?: 'lessons' | 'pendingAssessments' | 'toGrade';
  /** Icons that imply direction are mirrored in RTL. */
  flip?: boolean;
  end?: boolean;
}

export const navByRole: Record<Role, { main: NavItem[]; account: NavItem[] }> = {
  student: {
    main: [
      { to: '/dashboard', label: (t) => t.nav.dashboard, icon: LayoutGrid, end: true },
      { to: '/lessons', label: (t) => t.nav.lessons, icon: BookOpen, badge: 'lessons' },
      { to: '/assessments', label: (t) => t.nav.assessments, icon: ClipboardCheck, badge: 'pendingAssessments' },
      { to: '/progress', label: (t) => t.nav.progress, icon: TrendingUp, flip: true },
      {to: '/final-test', label: (t) => t.nav.finalTest, icon: Award},
    ],
    account: [
      {to: '/about', label: (t) => t.nav.about, icon: UserRound},
      {to: '/settings', label: (t) => t.nav.settings, icon: SlidersHorizontal},
    ],
  },
  instructor: {
    main: [
      { to: '/teach', label: (t) => t.nav.dashboard, icon: LayoutGrid, end: true },
      { to: '/teach/lessons', label: (t) => t.nav.lessonManagement, icon: Layers },
      { to: '/teach/assessments', label: (t) => t.nav.assessmentManagement, icon: ListChecks, flip: true },
      { to: '/teach/submissions', label: (t) => t.nav.submissions, icon: Inbox, badge: 'toGrade' },
    ],
    account: [
      {to: '/about', label: (t) => t.nav.about, icon: UserRound},
      {to: '/settings', label: (t) => t.nav.settings, icon: SlidersHorizontal},
    ],
  },
};

export const homeFor = (role: Role) => (role === 'instructor' ? '/teach' : '/dashboard');
