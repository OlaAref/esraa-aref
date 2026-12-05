/**
 * Domain types used by the UI. Services in src/services map Supabase rows
 * (snake_case, see supabase/migrations) into these shapes.
 */

export type Locale = 'en' | 'ar';

/** A piece of user-facing content stored in both languages. */
export type LocalizedText = Record<Locale, string>;

export type Role = 'student' | 'instructor';

export interface User {
  id: string;
  name: LocalizedText;
  email: string;
  role: Role;
  initials: LocalizedText;
}

export type LessonStatus = 'completed' | 'in_progress' | 'not_started';

export interface Lesson {
  id: string;
  order: number;
  title: LocalizedText;
  description: LocalizedText;
  summary: LocalizedText;
  objectives: LocalizedText[];
  durationMinutes: number;
  presentation: PresentationFile | null;
  videoUrl: string | null;
  videoDurationSeconds: number;
  /** Optional external materials link (e.g. Google Drive), shown to students as a QR code. */
  resourceUrl: string | null;
  published: boolean;
  updatedAt: string; // ISO date
}

export interface PresentationFile {
  /** Object path inside the private `presentations` storage bucket. */
  path: string;
  name: string;
  sizeBytes: number;
  pageCount: number;
}

/** Per-student progress through a lesson. */
export interface LessonProgress {
  lessonId: string;
  percent: number;
  slidePage: number;
  videoSeconds: number;
  lastAccessedAt: string | null;
}

export type QuestionType = 'multiple_choice' | 'true_false' | 'short_answer' | 'essay';

export interface Question {
  id: string;
  type: QuestionType;
  prompt: LocalizedText;
  points: number;
  /** For multiple choice. */
  options?: LocalizedText[];
  /** Index into options (multiple choice) or 0 = true / 1 = false. */
  correctIndex?: number;
  /** Marking guide shown to instructors for written questions. */
  guide?: LocalizedText;
  wordLimit?: number;
}

export interface Assessment {
  id: string;
  /** Null for the course-wide final test. */
  lessonId: string | null;
  isFinal: boolean;
  title: LocalizedText;
  /** ISO deadline, or null when the assessment has no due date. */
  dueAt: string | null;
  attempts: number;
  passPercent: number;
  questions: Question[];
}

/** An answer value: option index for choice questions, text for written ones. */
export type AnswerValue = number | string;

export type SubmissionStatus = 'draft' | 'submitted' | 'graded';

export interface Submission {
  id: string;
  assessmentId: string;
  studentId: string;
  answers: Record<string, AnswerValue>;
  /** Manual marks for written questions, keyed by question id. */
  manualScores: Record<string, number>;
  questionComments: Record<string, string>;
  feedback: string;
  status: SubmissionStatus;
  submittedAt: string | null;
  late: boolean;
  savedAt: string | null;
    /** 1-based attempt number; bumps when the student retakes after failing. */
    attempt: number;
}

export interface Student {
  id: string;
  name: LocalizedText;
  initials: LocalizedText;
  email: string;
  progressPercent: number;
  averageScore: number | null;
  lastActiveAt: string;
}

export type ActivityKind = 'submitted' | 'completed_lesson' | 'watched' | 'asked' | 'saved_draft';

export interface ActivityItem {
  id: string;
  studentId: string;
  kind: ActivityKind;
  lessonOrder: number;
  at: string;
  detail?: LocalizedText;
}

export interface NotificationItem {
  id: string;
  text: LocalizedText;
  at: string;
  read: boolean;
}

/** Computed results of a graded submission. */
export interface SubmissionResult {
  total: number;
  max: number;
  percent: number;
  passed: boolean;
  autoScore: number;
  autoMax: number;
  correctCount: number;
  autoCount: number;
  perQuestion: Array<{
    questionId: string;
    earned: number | null;
    max: number;
    state: 'correct' | 'incorrect' | 'partial' | 'pending';
  }>;
  pendingManual: number;
}
