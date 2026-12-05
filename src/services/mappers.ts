import type { Assessment, Lesson, LessonProgress, LocalizedText, Question, QuestionType, Submission, SubmissionStatus } from '@/types';

type Row = Record<string, any>;

export const lt = (v: unknown): LocalizedText => {
  const o = (v ?? {}) as Partial<LocalizedText>;
  return { en: o.en ?? '', ar: o.ar ?? '' };
};

export function toLesson(r: Row): Lesson {
  return {
    id: r.id,
    order: r.position,
    title: lt(r.title),
    summary: lt(r.summary),
    description: lt(r.description),
    objectives: Array.isArray(r.objectives) ? r.objectives.map(lt) : [],
    durationMinutes: r.duration_minutes ?? 0,
    presentation: r.presentation_path
      ? { path: r.presentation_path, name: r.presentation_name ?? 'slides.pdf', sizeBytes: Number(r.presentation_size ?? 0), pageCount: r.presentation_pages ?? 0 }
      : null,
    videoUrl: r.video_url ?? null,
    videoDurationSeconds: r.video_duration_seconds ?? 0,
    resourceUrl: r.resource_url ?? null,
    published: !!r.published,
    updatedAt: r.updated_at,
  };
}

export function fromLesson(l: Omit<Lesson, 'id' | 'updatedAt' | 'order'>) {
  return {
    title: l.title,
    summary: l.summary,
    description: l.description,
    objectives: l.objectives,
    duration_minutes: l.durationMinutes,
    presentation_path: l.presentation?.path ?? null,
    presentation_name: l.presentation?.name ?? null,
    presentation_size: l.presentation?.sizeBytes ?? null,
    presentation_pages: l.presentation?.pageCount ?? 0,
    video_url: l.videoUrl,
    video_duration_seconds: l.videoUrl ? l.videoDurationSeconds : 0,
    resource_url: l.resourceUrl,
    published: l.published,
  };
}

export function toProgress(r: Row): LessonProgress {
  return {
    lessonId: r.lesson_id,
    percent: r.percent ?? 0,
    slidePage: r.slide_page ?? 1,
    videoSeconds: r.video_seconds ?? 0,
    lastAccessedAt: r.last_accessed_at ?? null,
  };
}

/** Joins question rows with answer keys (instructor: all keys; student: only after submitting). */
export function toAssessment(r: Row, keys: Map<string, { correctIndex: number | null; guide: unknown }>): Assessment {
  const questions: Question[] = [...(r.questions ?? [])]
    .sort((a: Row, b: Row) => a.position - b.position)
    .map((q: Row) => {
      const k = keys.get(q.id);
      const out: Question = { id: q.id, type: q.type as QuestionType, prompt: lt(q.prompt), points: q.points };
      if (Array.isArray(q.options)) out.options = q.options.map(lt);
      if (q.word_limit) out.wordLimit = q.word_limit;
      if (k?.correctIndex !== undefined && k.correctIndex !== null) out.correctIndex = k.correctIndex;
      if (k?.guide) out.guide = lt(k.guide);
      return out;
    });
  return {
    id: r.id,
      lessonId: r.lesson_id ?? null,
      isFinal: !!r.is_final,
    title: lt(r.title),
    dueAt: r.due_at,
    attempts: r.attempts,
    passPercent: r.pass_percent,
    questions,
  };
}

/**
 * Students only see marks, comments and feedback once the instructor
 * releases the grade (status = graded).
 */
export function toSubmission(r: Row, viewerIsInstructor: boolean): Submission {
  const released = viewerIsInstructor || r.status === 'graded';
  return {
    id: r.id,
    assessmentId: r.assessment_id,
    studentId: r.student_id,
    answers: r.answers ?? {},
    manualScores: released ? (r.manual_scores ?? {}) : {},
    questionComments: released ? (r.question_comments ?? {}) : {},
    feedback: released ? (r.feedback ?? '') : '',
    status: r.status as SubmissionStatus,
    submittedAt: r.submitted_at ?? null,
    late: !!r.late,
    savedAt: r.saved_at ?? null,
      attempt: r.attempt ?? 1,
  };
}
