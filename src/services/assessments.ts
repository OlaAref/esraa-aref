import { supabase } from '@/lib/supabase';
import { session } from '@/lib/session';
import type { Assessment } from '@/types';
import { toAssessment } from './mappers';

const SELECT = '*, questions(*)';
type Keys = Map<string, { correctIndex: number | null; guide: unknown }>;

/** Instructors read every key; students only get keys for assessments they've submitted. */
async function loadKeys(): Promise<Keys> {
  const keys: Keys = new Map();
  if (session.role === 'instructor') {
    const { data, error } = await supabase.from('question_keys').select('question_id, correct_index, guide');
    if (error) throw error;
    data.forEach((k) => keys.set(k.question_id, { correctIndex: k.correct_index, guide: k.guide }));
  } else {
    const { data, error } = await supabase.rpc('my_answer_keys_all');
    if (error) throw error;
    (data as Array<{ question_id: string; correct_index: number | null }>).forEach((k) => keys.set(k.question_id, { correctIndex: k.correct_index, guide: null }));
  }
  return keys;
}

export const assessmentService = {
  async list(): Promise<Assessment[]> {
    const [{ data, error }, keys] = await Promise.all([supabase.from('assessments').select(SELECT).order('due_at'), loadKeys()]);
    if (error) throw error;
    return data.map((r) => toAssessment(r, keys));
  },

  async byLesson(lessonId: string): Promise<Assessment | null> {
    if (!lessonId) return null;
    const [{ data, error }, keys] = await Promise.all([supabase.from('assessments').select(SELECT).eq('lesson_id', lessonId).maybeSingle(), loadKeys()]);
    if (error) throw error;
    return data ? toAssessment(data, keys) : null;
  },

  async get(id: string): Promise<Assessment | null> {
    if (!id) return null;
    const [{ data, error }, keys] = await Promise.all([supabase.from('assessments').select(SELECT).eq('id', id).maybeSingle(), loadKeys()]);
    if (error) throw error;
    return data ? toAssessment(data, keys) : null;
  },

  /** Saves the assessment, its questions and answer keys in one transaction (save_assessment RPC). */
  async save(a: Assessment): Promise<Assessment> {
    const { error } = await supabase.rpc('save_assessment', {
      p: {
        id: a.id,
        lessonId: a.lessonId,
          isFinal: a.isFinal,
        title: a.title,
        dueAt: a.dueAt,
        attempts: a.attempts,
        passPercent: a.passPercent,
        questions: a.questions.map((q) => ({
          id: q.id,
          type: q.type,
          prompt: q.prompt,
          points: q.points,
          options: q.type === 'multiple_choice' ? q.options ?? [] : null,
          wordLimit: q.wordLimit ?? null,
          correctIndex: q.correctIndex ?? null,
          guide: q.guide ?? null,
        })),
      },
    });
    if (error) throw error;
    return (await assessmentService.get(a.id)) ?? a;
  },
};
