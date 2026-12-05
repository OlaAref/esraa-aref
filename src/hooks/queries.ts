import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { assessmentService } from '@/services/assessments';
import { lessonService } from '@/services/lessons';
import { peopleService } from '@/services/people';
import { submissionService } from '@/services/submissions';
import type { AnswerValue, Assessment, LessonProgress, Role, Submission } from '@/types';

/**
 * Data hooks used by pages. Pages never import services directly; services
 * talk to Supabase and map rows into the domain types.
 */
export const qk = {
  lessons: (drafts: boolean) => ['lessons', { drafts }] as const,
  lesson: (id: string) => ['lesson', id] as const,
  progress: ['progress'] as const,
  assessments: ['assessments'] as const,
  assessmentByLesson: (lessonId: string) => ['assessment', 'lesson', lessonId] as const,
  assessment: (id: string) => ['assessment', id] as const,
  submissions: ['submissions'] as const,
  mySubmissions: (studentId: string) => ['submissions', 'student', studentId] as const,
  submission: (assessmentId: string, studentId: string) => ['submission', assessmentId, studentId] as const,
  cohort: ['cohort'] as const,
  notifications: (role: Role, userId: string) => ['notifications', role, userId] as const,
};

export const useLessons = (includeDrafts = false) =>
  useQuery({ queryKey: qk.lessons(includeDrafts), queryFn: () => lessonService.list({ includeDrafts }) });
export const useLesson = (id: string) => useQuery({ queryKey: qk.lesson(id), queryFn: () => lessonService.get(id), enabled: !!id });
export const useProgress = () => useQuery({ queryKey: qk.progress, queryFn: () => lessonService.progress() });
export const useAssessments = () => useQuery({ queryKey: qk.assessments, queryFn: () => assessmentService.list() });
export const useAssessmentByLesson = (lessonId: string) =>
  useQuery({ queryKey: qk.assessmentByLesson(lessonId), queryFn: () => assessmentService.byLesson(lessonId) });
export const useAssessment = (id: string) => useQuery({ queryKey: qk.assessment(id), queryFn: () => assessmentService.get(id) });
export const useSubmissions = () => useQuery({ queryKey: qk.submissions, queryFn: () => submissionService.list() });
export const useMySubmissions = (studentId: string) =>
  useQuery({ queryKey: qk.mySubmissions(studentId), queryFn: () => submissionService.forStudent(studentId) });
export const useSubmission = (assessmentId: string, studentId: string) =>
  useQuery({ queryKey: qk.submission(assessmentId, studentId), queryFn: () => submissionService.find(assessmentId, studentId) });
/** Instructor-only: every student's progress, scores and recent activity. */
export const useCohort = (enabled = true) => useQuery({ queryKey: qk.cohort, queryFn: () => peopleService.cohort(), enabled });
export const useStudents = () => {
  const q = useCohort();
  return { ...q, data: q.data?.students };
};

export const useNotifications = (role: Role, userId: string | undefined) =>
  useQuery({
    queryKey: qk.notifications(role, userId ?? ''),
    enabled: !!userId,
    refetchInterval: 120_000,
    queryFn: async () => {
      if (role === 'instructor') {
        const c = await peopleService.cohort();
        return peopleService.notifications({ role, lessons: c.lessons, assessments: c.assessments, submissions: c.submissions, students: c.students });
      }
      const [lessons, assessments, submissions] = await Promise.all([lessonService.list(), assessmentService.list(), submissionService.forStudent(userId!)]);
      return peopleService.notifications({ role, lessons, assessments, submissions });
    },
  });

/** Invalidates everything after a mutation (the data set is small: one module). */
function useInvalidateAll() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

export function useSaveLesson() {
  const inv = useInvalidateAll();
  return useMutation({ mutationFn: lessonService.save, onSuccess: inv });
}
export function useDeleteLesson() {
  const inv = useInvalidateAll();
  return useMutation({ mutationFn: (id: string) => lessonService.remove(id), onSuccess: inv });
}
export function useMoveLesson() {
  const inv = useInvalidateAll();
  return useMutation({ mutationFn: ({ id, dir }: { id: string; dir: -1 | 1 }) => lessonService.move(id, dir), onSuccess: inv });
}
export function usePublishLesson() {
  const inv = useInvalidateAll();
  return useMutation({ mutationFn: ({ id, published }: { id: string; published: boolean }) => lessonService.setPublished(id, published), onSuccess: inv });
}
export function useUpdateProgress() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ lessonId, patch }: { lessonId: string; patch: Parameters<typeof lessonService.updateProgress>[1] }) => lessonService.updateProgress(lessonId, patch),
    // Merge locally rather than refetching on every page turn.
    onSuccess: (_d, { lessonId, patch }) =>
      qc.setQueryData<LessonProgress[]>(qk.progress, (old = []) => {
        const has = old.some((p) => p.lessonId === lessonId);
        const base: LessonProgress = { lessonId, percent: 0, slidePage: 1, videoSeconds: 0, lastAccessedAt: null };
        return has ? old.map((p) => (p.lessonId === lessonId ? { ...p, ...patch } : p)) : [...old, { ...base, ...patch }];
      }),
  });
}
export function useSaveAssessment() {
  const inv = useInvalidateAll();
  return useMutation({ mutationFn: (a: Assessment) => assessmentService.save(a), onSuccess: inv });
}
export function useSaveDraft() {
  const inv = useInvalidateAll();
  return useMutation({
    mutationFn: ({ assessmentId, studentId, answers }: { assessmentId: string; studentId: string; answers: Record<string, AnswerValue> }) =>
      submissionService.saveDraft(assessmentId, studentId, answers),
    onSuccess: inv,
  });
}
export function useSubmitAssessment() {
  const inv = useInvalidateAll();
  return useMutation({
    mutationFn: ({ assessmentId, studentId, answers }: { assessmentId: string; studentId: string; answers: Record<string, AnswerValue> }) =>
      submissionService.submit(assessmentId, studentId, answers),
    onSuccess: inv,
  });
}

export function useStartRetake() {
    const inv = useInvalidateAll();
    return useMutation({
        mutationFn: (assessmentId: string) => submissionService.startRetake(assessmentId),
        onSuccess: inv
    });
}
export function useGradeSubmission() {
  const inv = useInvalidateAll();
  return useMutation({
    mutationFn: ({ id, patch, release }: { id: string; patch: Pick<Submission, 'manualScores' | 'questionComments' | 'feedback'>; release: boolean }) =>
      submissionService.grade(id, patch, release),
    onSuccess: inv,
  });
}
