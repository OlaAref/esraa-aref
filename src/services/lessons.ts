import { PRESENTATIONS_BUCKET, supabase } from '@/lib/supabase';
import { requireUserId } from '@/lib/session';
import type { Lesson, LessonProgress } from '@/types';
import { fromLesson, toLesson, toProgress } from './mappers';

export type LessonInput = Omit<Lesson, 'id' | 'order' | 'updatedAt'> & { id?: string; order: number };

async function orderedIds(): Promise<string[]> {
  const { data, error } = await supabase.from('lessons').select('id').order('position');
  if (error) throw error;
  return data.map((r) => r.id as string);
}

async function reorder(ids: string[]) {
  const { error } = await supabase.rpc('reorder_lessons', { p_ids: ids });
  if (error) throw error;
}

export const lessonService = {
  /** Students only receive published lessons (RLS); instructors see drafts too. */
  async list(opts: { includeDrafts?: boolean } = {}): Promise<Lesson[]> {
    let q = supabase.from('lessons').select('*').order('position');
    if (!opts.includeDrafts) q = q.eq('published', true);
    const { data, error } = await q;
    if (error) throw error;
    return data.map(toLesson);
  },

  async get(id: string): Promise<Lesson | null> {
    if (!id) return null;
    const { data, error } = await supabase.from('lessons').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data ? toLesson(data) : null;
  },

  /** The signed-in student's progress rows. */
  async progress(): Promise<LessonProgress[]> {
    const { data, error } = await supabase.from('lesson_progress').select('*').eq('student_id', requireUserId());
    if (error) throw error;
    return data.map(toProgress);
  },

  /** Every student's progress (instructors only, enforced by RLS). */
  async allProgress(): Promise<Array<LessonProgress & { studentId: string }>> {
    const { data, error } = await supabase.from('lesson_progress').select('*');
    if (error) throw error;
    return data.map((r) => ({ ...toProgress(r), studentId: r.student_id as string }));
  },

  async updateProgress(lessonId: string, patch: Partial<Omit<LessonProgress, 'lessonId'>>) {
    const row: Record<string, unknown> = { student_id: requireUserId(), lesson_id: lessonId };
    if (patch.percent !== undefined) row.percent = Math.min(100, Math.max(0, Math.round(patch.percent)));
    if (patch.slidePage !== undefined) row.slide_page = patch.slidePage;
    if (patch.videoSeconds !== undefined) row.video_seconds = Math.floor(patch.videoSeconds);
    row.last_accessed_at = patch.lastAccessedAt ?? new Date().toISOString();
    const { error } = await supabase.from('lesson_progress').upsert(row, { onConflict: 'student_id,lesson_id' });
    if (error) throw error;
  },

  async save(input: LessonInput): Promise<Lesson> {
    const body = fromLesson(input);
    let id = input.id;
    if (id) {
      const { error } = await supabase.from('lessons').update(body).eq('id', id);
      if (error) throw error;
    } else {
      const ids = await orderedIds();
      const { data, error } = await supabase.from('lessons').insert({ ...body, position: ids.length + 1 }).select('id').single();
      if (error) throw error;
      id = data.id as string;
    }
    // Place the lesson at the requested position and renumber the rest.
    const rest = (await orderedIds()).filter((x) => x !== id);
    rest.splice(Math.max(0, Math.min(rest.length, input.order - 1)), 0, id!);
    await reorder(rest);
    const saved = await lessonService.get(id!);
    if (!saved) throw new Error('lesson_not_found');
    return saved;
  },

  /** Deletes the lesson (cascades to its assessment, progress and submissions) and its PDF. */
  async remove(id: string) {
    const lesson = await lessonService.get(id);
    const { error } = await supabase.from('lessons').delete().eq('id', id);
    if (error) throw error;
    if (lesson?.presentation) await supabase.storage.from(PRESENTATIONS_BUCKET).remove([lesson.presentation.path]);
    await reorder(await orderedIds());
  },

  async move(id: string, direction: -1 | 1) {
    const ids = await orderedIds();
    const i = ids.indexOf(id);
    const j = i + direction;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await reorder(ids);
  },

  async setPublished(id: string, published: boolean) {
    const { error } = await supabase.from('lessons').update({ published }).eq('id', id);
    if (error) throw error;
  },

  /** Uploads a lesson PDF; returns its storage path. */
  async uploadPresentation(file: File): Promise<string> {
    const safe = file.name.replace(/[^\w.-]+/g, '-').slice(-80) || 'slides.pdf';
    const path = `${crypto.randomUUID()}/${safe}`;
    const { error } = await supabase.storage.from(PRESENTATIONS_BUCKET).upload(path, file, { contentType: 'application/pdf', upsert: false });
    if (error) throw error;
    return path;
  },

  async removePresentation(path: string) {
    await supabase.storage.from(PRESENTATIONS_BUCKET).remove([path]);
  },

  /** Short-lived URL for viewing or downloading a lesson PDF. */
  async presentationUrl(path: string, download?: string, ttlSeconds = 3600): Promise<string> {
    const {
      data,
      error
    } = await supabase.storage.from(PRESENTATIONS_BUCKET).createSignedUrl(path, ttlSeconds, download ? {download} : undefined);
    if (error) throw error;
    return data.signedUrl;
  },
};
