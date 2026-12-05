import { supabase } from '@/lib/supabase';
import { session } from '@/lib/session';
import type { AnswerValue, Submission } from '@/types';
import { toSubmission } from './mappers';

const map = (r: Record<string, unknown>) => toSubmission(r, session.role === 'instructor');

export class SubmissionError extends Error {
    constructor(public code: 'already_submitted' | 'unavailable' | 'locked' | 'no_attempts' | 'already_passed' | 'unknown', message?: string) {
    super(message ?? code);
  }
}

function rpcError(e: { message: string; code?: string }) {
  if (/already submitted/i.test(e.message)) return new SubmissionError('already_submitted');
    if (/lesson locked/i.test(e.message)) return new SubmissionError('locked');
    if (/no attempts left/i.test(e.message)) return new SubmissionError('no_attempts');
    if (/already passed/i.test(e.message)) return new SubmissionError('already_passed');
  if (/not available/i.test(e.message)) return new SubmissionError('unavailable');
  return new SubmissionError('unknown', e.message);
}

export const submissionService = {
  /** All submitted / graded work (instructors). */
  async list(): Promise<Submission[]> {
    const { data, error } = await supabase.from('submissions').select('*').neq('status', 'draft').order('submitted_at', { ascending: false });
    if (error) throw error;
    return data.map(map);
  },

  /** Every row including drafts (instructor analytics and activity). */
  async all(): Promise<Submission[]> {
    const { data, error } = await supabase.from('submissions').select('*');
    if (error) throw error;
    return data.map(map);
  },

  async forStudent(studentId: string): Promise<Submission[]> {
    const { data, error } = await supabase.from('submissions').select('*').eq('student_id', studentId);
    if (error) throw error;
    return data.map(map);
  },

  async find(assessmentId: string, studentId: string): Promise<Submission | null> {
    if (!assessmentId || !studentId) return null;
    const { data, error } = await supabase.from('submissions').select('*').eq('assessment_id', assessmentId).eq('student_id', studentId).maybeSingle();
    if (error) throw error;
    return data ? map(data) : null;
  },

  async saveDraft(assessmentId: string, _studentId: string, answers: Record<string, AnswerValue>): Promise<Submission> {
    const { data, error } = await supabase.rpc('save_draft', { p_assessment_id: assessmentId, p_answers: answers });
    if (error) throw rpcError(error);
    return map(data);
  },

  /** Submits the attempt. The server marks choice questions; written answers wait for the instructor. */
  async submit(assessmentId: string, _studentId: string, answers: Record<string, AnswerValue>): Promise<Submission> {
    const { data, error } = await supabase.rpc('submit_assessment', { p_assessment_id: assessmentId, p_answers: answers });
    if (error) throw rpcError(error);
    return map(data);
  },

    /** Archives a failed, graded attempt and opens a fresh draft (limited by the assessment's attempts). */
    async startRetake(assessmentId: string): Promise<Submission> {
        const {data, error} = await supabase.rpc('start_retake', {p_assessment_id: assessmentId});
        if (error) throw rpcError(error);
        return map(data);
    },

  /** Saves marks and feedback; `release` publishes the grade to the student. */
  async grade(id: string, patch: Pick<Submission, 'manualScores' | 'questionComments' | 'feedback'>, release: boolean): Promise<void> {
    const update: Record<string, unknown> = {
      manual_scores: patch.manualScores,
      question_comments: patch.questionComments,
      feedback: patch.feedback,
    };
    if (release) {
      update.status = 'graded';
      update.graded_at = new Date().toISOString();
    }
    const { error } = await supabase.from('submissions').update(update).eq('id', id);
    if (error) throw error;
  },
};
