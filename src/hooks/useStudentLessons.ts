import { useMemo } from 'react';
import {lessonPassed} from '@/lib/progress';
import { computeResult } from '@/lib/scoring';
import { useAuth } from '@/providers/auth';
import type { Assessment, Lesson, LessonProgress, LessonStatus, Submission, SubmissionResult } from '@/types';
import { useAssessments, useLessons, useMySubmissions, useProgress } from './queries';

export interface StudentLesson extends Lesson {
  progress: LessonProgress;
  status: LessonStatus;
  activityCount: number;
  assessment: Assessment | null;
  submission: Submission | null;
  result: SubmissionResult | null;
    /** Content finished and assessment passed. */
    passed: boolean;
    /** True when an earlier lesson has not been passed yet (never for instructors). */
    locked: boolean;
    /** The first earlier lesson that must be passed to unlock this one. */
    blockedBy: Lesson | null;
}

export const lessonStatus = (percent: number): LessonStatus => (percent >= 100 ? 'completed' : percent > 0 ? 'in_progress' : 'not_started');

/** Published lessons joined with the signed-in student's progress and submissions. */
export function useStudentLessons() {
  const { user } = useAuth();
  const lessons = useLessons();
  const progress = useProgress();
  const assessments = useAssessments();
  const subs = useMySubmissions(user?.id ?? '');

  const data = useMemo<StudentLesson[] | undefined>(() => {
    if (!lessons.data || !progress.data || !assessments.data || !subs.data) return undefined;
      const rows = lessons.data.map((l) => {
      const p = progress.data.find((x) => x.lessonId === l.id) ?? { lessonId: l.id, percent: 0, slidePage: 1, videoSeconds: 0, lastAccessedAt: null };
      const a = assessments.data.find((x) => x.lessonId === l.id) ?? null;
      const s = a ? subs.data.find((x) => x.assessmentId === a.id) ?? null : null;
      const activityCount = (l.presentation ? 1 : 0) + (l.videoUrl ? 1 : 0) + (a ? 1 : 0) + Math.max(0, l.objectives.length - 2);
          const result = a && s && s.status !== 'draft' ? computeResult(a, s) : null;
      return {
        ...l,
        progress: p,
        status: lessonStatus(p.percent),
        activityCount,
        assessment: a,
        submission: s,
          result,
          passed: lessonPassed(l, p, a, s, result),
          locked: false,
          blockedBy: null as Lesson | null,
      };
    });
      if (user?.role === 'instructor') return rows;
      const ordered = [...rows].sort((x, y) => x.order - y.order);
      let blocker: Lesson | null = null;
      for (const row of ordered) {
          row.blockedBy = blocker;
          row.locked = blocker !== null;
          if (!blocker && !row.passed) blocker = row;
      }
      return rows;
  }, [lessons.data, progress.data, assessments.data, subs.data, user?.role]);

  return {
    data,
    isLoading: lessons.isLoading || progress.isLoading || assessments.isLoading || subs.isLoading,
    isError: lessons.isError || progress.isError || assessments.isError || subs.isError,
    refetch: () => {
      lessons.refetch();
      progress.refetch();
      assessments.refetch();
      subs.refetch();
    },
  };
}
