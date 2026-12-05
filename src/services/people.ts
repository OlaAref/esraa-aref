import { en } from '@/i18n/en';
import { ar } from '@/i18n/ar';
import { computeResult } from '@/lib/scoring';
import { session } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { bilingual, initialsOf } from '@/lib/people';
import type { ActivityItem, Assessment, Lesson, LessonProgress, LocalizedText, NotificationItem, Student, Submission, User } from '@/types';
import { assessmentService } from './assessments';
import { lessonService } from './lessons';
import { submissionService } from './submissions';

export interface Profile {
  id: string;
  fullName: string;
  email: string;
  role: 'student' | 'instructor';
  createdAt: string;
}

export interface LessonStats {
  lessonId: string;
  /** Share of students who finished the lesson. */
  completion: number;
  /** Average released score on the lesson's assessment. */
  average: number | null;
  submitted: number;
}

export interface Cohort {
  students: Student[];
  activity: ActivityItem[];
  lessonStats: LessonStats[];
  lessons: Lesson[];
  assessments: Assessment[];
  submissions: Submission[];
}

export function toUser(p: Profile): User {
  return { id: p.id, name: bilingual(p.fullName || p.email.split('@')[0]), email: p.email, role: p.role, initials: initialsOf(p.fullName || p.email) };
}

const toProfile = (r: Record<string, unknown>): Profile => ({
  id: r.id as string,
  fullName: (r.full_name as string) ?? '',
  email: (r.email as string) ?? '',
  role: r.role === 'instructor' ? 'instructor' : 'student',
  createdAt: r.created_at as string,
});

const both = (f: (d: typeof en) => string): LocalizedText => ({ en: f(en), ar: f(ar as typeof en) });
const latest = (...isos: Array<string | null | undefined>) => isos.filter(Boolean).sort().at(-1) ?? null;

export const peopleService = {
  async profile(id: string): Promise<Profile | null> {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data ? toProfile(data) : null;
  },

  async updateName(fullName: string) {
    const { error } = await supabase.from('profiles').update({ full_name: fullName.trim() }).eq('id', session.userId!);
    if (error) throw error;
  },

  /** Instructor view of the cohort: per-student progress, scores, recent activity and per-lesson stats. */
  async cohort(): Promise<Cohort> {
    const [profiles, lessons, assessments, progress, submissions] = await Promise.all([
      supabase.from('profiles').select('*').eq('role', 'student').order('full_name').then(({ data, error }) => {
        if (error) throw error;
        return data.map(toProfile);
      }),
      lessonService.list({ includeDrafts: true }),
      assessmentService.list(),
      lessonService.allProgress(),
      submissionService.all(),
    ]);

    const published = lessons.filter((l) => l.published);
    const aById = new Map(assessments.map((a) => [a.id, a]));
    const lessonOrder = new Map(lessons.map((l) => [l.id, l.order]));
    const graded = submissions.filter((s) => s.status === 'graded' && aById.has(s.assessmentId));
    const pct = (s: Submission) => computeResult(aById.get(s.assessmentId)!, s).percent;

    const students: Student[] = profiles.map((p) => {
      const mine = progress.filter((x) => x.studentId === p.id);
      const progressPercent = published.length
        ? Math.round(published.reduce((a, l) => a + (mine.find((x) => x.lessonId === l.id)?.percent ?? 0), 0) / published.length)
        : 0;
      const scores = graded.filter((s) => s.studentId === p.id).map(pct);
      const subs = submissions.filter((s) => s.studentId === p.id);
      const u = toUser(p);
      return {
        id: p.id,
        name: u.name,
        initials: u.initials,
        email: p.email,
        progressPercent,
        averageScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
        lastActiveAt: latest(p.createdAt, ...mine.map((m) => m.lastAccessedAt), ...subs.map((s) => s.savedAt))!,
      };
    });

    const known = new Set(profiles.map((p) => p.id));
    const activity: ActivityItem[] = [];
    for (const s of submissions) {
      if (!known.has(s.studentId)) continue;
      const order = lessonOrder.get(aById.get(s.assessmentId)?.lessonId ?? '') ?? 0;
      if (s.status !== 'draft' && s.submittedAt) activity.push({ id: `s-${s.id}`, studentId: s.studentId, kind: 'submitted', lessonOrder: order, at: s.submittedAt });
      else if (s.savedAt) activity.push({ id: `d-${s.id}`, studentId: s.studentId, kind: 'saved_draft', lessonOrder: order, at: s.savedAt });
    }
    for (const p of progress) {
      if (!known.has(p.studentId) || !p.lastAccessedAt) continue;
      const lesson = lessons.find((l) => l.id === p.lessonId);
      if (!lesson) continue;
      if (p.percent >= 100) activity.push({ id: `c-${p.studentId}-${p.lessonId}`, studentId: p.studentId, kind: 'completed_lesson', lessonOrder: lesson.order, at: p.lastAccessedAt });
      else if (lesson.videoDurationSeconds > 0 && p.videoSeconds >= lesson.videoDurationSeconds - 5)
        activity.push({ id: `w-${p.studentId}-${p.lessonId}`, studentId: p.studentId, kind: 'watched', lessonOrder: lesson.order, at: p.lastAccessedAt });
    }
    activity.sort((a, b) => b.at.localeCompare(a.at));

    const lessonStats: LessonStats[] = lessons.map((l) => {
      const a = assessments.find((x) => x.lessonId === l.id);
      const done = progress.filter((x) => x.lessonId === l.id && x.percent >= 100 && known.has(x.studentId)).length;
      const scores = a ? graded.filter((s) => s.assessmentId === a.id).map(pct) : [];
      return {
        lessonId: l.id,
        completion: profiles.length ? Math.round((done / profiles.length) * 100) : 0,
        average: scores.length ? Math.round(scores.reduce((x, y) => x + y, 0) / scores.length) : null,
        submitted: a ? submissions.filter((s) => s.assessmentId === a.id && s.status !== 'draft').length : 0,
      };
    });

    return { students, activity: activity.slice(0, 8), lessonStats, lessons, assessments, submissions };
  },

  /**
   * Notifications derived from live data. Students: released grades and
   * deadlines in the next 3 days. Instructors: work waiting to be marked.
   */
  async notifications(input: { role: 'student' | 'instructor'; lessons: Lesson[]; assessments: Assessment[]; submissions: Submission[]; students?: Student[]; progress?: LessonProgress[] }): Promise<NotificationItem[]> {
    const { role, lessons, assessments, submissions } = input;
    const order = (a: Assessment) => lessons.find((l) => l.id === a.lessonId)?.order ?? 0;
    const out: NotificationItem[] = [];
    if (role === 'student') {
      for (const s of submissions) {
        const a = assessments.find((x) => x.id === s.assessmentId);
        if (a && s.status === 'graded' && s.submittedAt) out.push({ id: `g-${s.id}`, text: both((d) => d.notify.graded(order(a))), at: s.savedAt ?? s.submittedAt, read: false });
      }
      const nowMs = Date.now();
      for (const a of assessments) {
          if (!a.dueAt) continue;
        const due = new Date(a.dueAt).getTime();
        const sub = submissions.find((s) => s.assessmentId === a.id);
        if (due > nowMs && due - nowMs < 3 * 86400000 && (!sub || sub.status === 'draft'))
          out.push({ id: `due-${a.id}`, text: both((d) => d.notify.due(order(a))), at: new Date(nowMs).toISOString(), read: false });
      }
    } else {
      const names = new Map((input.students ?? []).map((s) => [s.id, s.name.en]));
      for (const s of submissions.filter((x) => x.status === 'submitted').slice(0, 10)) {
        const a = assessments.find((x) => x.id === s.assessmentId);
        if (a && s.submittedAt) out.push({ id: `sub-${s.id}`, text: both((d) => d.notify.submitted(names.get(s.studentId) ?? '—', order(a))), at: s.submittedAt, read: false });
      }
    }
    return out.sort((a, b) => b.at.localeCompare(a.at));
  },
};
