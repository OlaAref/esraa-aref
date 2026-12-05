import {useMemo} from 'react';
import {computeResult} from '@/lib/scoring';
import {useAuth} from '@/providers/auth';
import type {Assessment, Submission, SubmissionResult} from '@/types';
import {useAssessments, useMySubmissions} from './queries';
import {useStudentLessons} from './useStudentLessons';

/** The course-wide final test, the student's submission, and whether they are qualified (every lesson passed). */
export function useFinalTest() {
    const {user} = useAuth();
    const assessments = useAssessments();
    const subs = useMySubmissions(user?.id ?? '');
    const lessons = useStudentLessons();

    const data = useMemo(() => {
        if (!assessments.data || !subs.data || !lessons.data) return undefined;
        const assessment: Assessment | null = assessments.data.find((a) => a.isFinal) ?? null;
        const submission: Submission | null = assessment ? subs.data.find((s) => s.assessmentId === assessment.id) ?? null : null;
        const result: SubmissionResult | null = assessment && submission && submission.status !== 'draft' ? computeResult(assessment, submission) : null;
        const passedCount = lessons.data.filter((l) => l.passed).length;
        const qualified = user?.role === 'instructor' || passedCount === lessons.data.length;
        return {assessment, submission, result, lessons: lessons.data, passedCount, qualified};
    }, [assessments.data, subs.data, lessons.data, user?.role]);

    return {
        data,
        isLoading: assessments.isLoading || subs.isLoading || lessons.isLoading,
        isError: assessments.isError || subs.isError || lessons.isError,
        refetch: () => {
            assessments.refetch();
            subs.refetch();
            lessons.refetch();
        },
    };
}
