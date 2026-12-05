import type {Assessment, Lesson, LessonProgress, Submission, SubmissionResult} from '@/types';

/** Slides read to the end and video watched (mirrors `lesson_content_done` in the database). */
export function contentDone(l: Lesson, p: LessonProgress): boolean {
    const slides = !l.presentation || l.presentation.pageCount === 0 || p.slidePage >= l.presentation.pageCount;
    // Embedded videos (e.g. YouTube) have no known length: "marked as watched" stores 1 second.
    const video = !l.videoUrl || (l.videoDurationSeconds > 0 ? p.videoSeconds >= l.videoDurationSeconds - 5 : p.videoSeconds >= 1);
    return slides && video;
}

/** A lesson counts as passed once its content is done and its assessment (if any) is graded at or above the pass mark. */
export function lessonPassed(l: Lesson, p: LessonProgress, a: Assessment | null, s: Submission | null, r: SubmissionResult | null): boolean {
    if (!contentDone(l, p)) return false;
    if (!a) return true;
    return !!s && s.status === 'graded' && !!r && r.passed;
}
