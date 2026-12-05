-- Assessments may have no due date (due_at = null means open-ended).
alter table public.assessments
    alter column due_at drop not null;
alter table public.assessments
    alter column due_at drop default;

create
or replace function public.submit_assessment(p_assessment_id uuid, p_answers jsonb)
returns public.submissions
language plpgsql security definer set search_path = '' as $$
declare
uid uuid := (select auth.uid());
  a
public.assessments;
  score
int := 0;
  pending
int := 0;
  result
public.submissions;
begin
  if
uid is null then raise exception 'not authenticated' using errcode = '28000';
end if;
select a2.*
into a
from public.assessments a2
         join public.lessons l on l.id = a2.lesson_id
where a2.id = p_assessment_id
  and l.published;
if
a.id is null then raise exception 'assessment not available' using errcode = 'P0002';
end if;
  if
not public.can_access_lesson(uid, a.lesson_id) then raise exception 'lesson locked' using errcode = 'P0001';
end if;
  if
exists (select 1 from public.submissions s where s.assessment_id = p_assessment_id and s.student_id = uid and s.status <> 'draft') then
    raise exception 'already submitted' using errcode = 'P0001';
end if;

select coalesce(sum(case
                        when (p_answers ->>q.id::text) is not null and
                             (p_answers ->>q.id::text) = k.correct_index::text then q.points
                        else 0 end), 0)
into score
from public.questions q
         join public.question_keys k on k.question_id = q.id
where q.assessment_id = p_assessment_id
  and q.type in ('multiple_choice', 'true_false');

select count(*)
into pending
from public.questions q
where q.assessment_id = p_assessment_id
  and q.type in ('short_answer', 'essay')
  and coalesce(btrim(p_answers ->>q.id::text), '') <> '';

insert into public.submissions (assessment_id, student_id, answers, status, auto_score, late, saved_at, submitted_at,
                                graded_at)
values (p_assessment_id, uid, coalesce(p_answers, '{}'::jsonb),
        case when pending = 0 then 'graded' else 'submitted' end,
        score, (a.due_at is not null and now() > a.due_at), now(), now(),
        case when pending = 0 then now() end) on conflict (assessment_id, student_id) do
update
    set answers = excluded.answers, status = excluded.status, auto_score = excluded.auto_score,
    late = excluded.late, saved_at = excluded.saved_at, submitted_at = excluded.submitted_at, graded_at = excluded.graded_at
    returning *
into result;
return result;
end $$;
