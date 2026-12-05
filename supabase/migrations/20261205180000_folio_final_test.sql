-- Final test: one course-wide assessment, unlocked once every published lesson is passed.
alter table public.assessments
    alter column lesson_id drop not null;
alter table public.assessments
    add column if not exists is_final boolean not null default false;
alter table public.assessments drop constraint if exists assessments_final_no_lesson;
alter table public.assessments
    add constraint assessments_final_no_lesson check (is_final = (lesson_id is null));
create unique index if not exists assessments_one_final on public.assessments (is_final) where is_final;

-- Qualified = instructor, or every published lesson passed (same definition as lesson gating).
create
or replace function public.final_test_unlocked(p_student uuid)
returns boolean language sql stable security definer set search_path = '' as $$
select (select public.is_instructor())
           or
       not exists (select 1 from public.lessons l where l.published and not public.lesson_passed(p_student, l.id))
           $$;
revoke all on function public.final_test_unlocked(uuid) from public, anon;
grant
execute
on
function
public
.
final_test_unlocked
(uuid) to authenticated;

drop
policy if exists assessments_select on public.assessments;
create
policy assessments_select on public.assessments for
select using (
    (select public.is_instructor()) or is_final
    or exists (select 1 from public.lessons l where l.id = assessments.lesson_id and l.published));

drop
policy if exists questions_select on public.questions;
create
policy questions_select on public.questions for
select using (
    (select public.is_instructor())
    or exists (select 1 from public.assessments a left join public.lessons l on l.id = a.lesson_id
    where a.id = questions.assessment_id and (a.is_final or l.published)));

create
or replace function public.save_assessment(p jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
aid uuid; q
jsonb; qid
uuid; keep
uuid[] := '{}'; i
int := 0;
  fin
boolean := coalesce((p->>'isFinal')::boolean, false);
  lid
uuid := case when coalesce((p->>'isFinal')::boolean, false) then null else nullif(p->>'lessonId', '')::uuid
end;
begin
  if
not public.is_instructor() then raise exception 'forbidden' using errcode = '42501';
end if;
  aid
:= nullif(p->>'id', '')::uuid;
  if
aid is not null and exists (select 1 from public.assessments where id = aid) then
update public.assessments
set title  = p - > 'title',
    due_at = nullif(p ->>'dueAt', '')::timestamptz,
      attempts = (p->>'attempts')::int, pass_percent = (p->>'passPercent')::int, lesson_id = lid, is_final = fin
where id = aid;
else
    insert into public.assessments (id, lesson_id, is_final, title, due_at, attempts, pass_percent)
    values (coalesce(aid, gen_random_uuid()), lid, fin, p->'title', nullif(p->>'dueAt', '')::timestamptz, (p->>'attempts')::int, (p->>'passPercent')::int)
    returning id into aid;
end if;

for q in
select *
from jsonb_array_elements(coalesce(p - > 'questions', '[]'::jsonb)) loop i := i + 1;
qid
:= nullif(q->>'id', '')::uuid;
    if
qid is not null and exists (select 1 from public.questions where id = qid and assessment_id = aid) then
update public.questions
set position = i,
    type     = q ->>'type', prompt = q->'prompt', points = (q->>'points'):: int, options = q->'options', word_limit = nullif (q->>'wordLimit', ''):: int
where id = qid;
else
      insert into public.questions (id, assessment_id, position, type, prompt, points, options, word_limit)
      values (coalesce(qid, gen_random_uuid()), aid, i, q->>'type', q->'prompt', (q->>'points')::int, q->'options', nullif(q->>'wordLimit', '')::int)
      returning id into qid;
end if;
insert into public.question_keys (question_id, correct_index, guide)
values (qid, nullif(q ->>'correctIndex', '')::int, q - > 'guide') on conflict (question_id) do
update set correct_index = excluded.correct_index, guide = excluded.guide;
keep
:= keep || qid;
end loop;
delete
from public.questions
where assessment_id = aid
  and not (id = any (keep));
return aid;
end $$;

create
or replace function public.save_draft(p_assessment_id uuid, p_answers jsonb)
returns public.submissions language plpgsql security definer set search_path = '' as $$
declare
uid uuid := (select auth.uid());
  a
public.assessments;
  result
public.submissions;
begin
  if
uid is null then raise exception 'not authenticated' using errcode = '28000';
end if;
select a2.*
into a
from public.assessments a2
         left join public.lessons l on l.id = a2.lesson_id
where a2.id = p_assessment_id
  and (a2.is_final or l.published);
if
a.id is null then raise exception 'assessment not available' using errcode = 'P0002';
end if;
  if
a.is_final then
    if not public.final_test_unlocked(uid) then raise exception 'lesson locked' using errcode = 'P0001';
end if;
  elsif
not public.can_access_lesson(uid, a.lesson_id) then raise exception 'lesson locked' using errcode = 'P0001';
end if;
insert into public.submissions (assessment_id, student_id, answers, saved_at)
values (p_assessment_id, uid, coalesce(p_answers, '{}'::jsonb), now()) on conflict (assessment_id, student_id) do
update
    set answers = excluded.answers, saved_at = now()
where public.submissions.status = 'draft'
    returning *
into result;
if
result.id is null then raise exception 'already submitted' using errcode = 'P0001';
end if;
return result;
end $$;

create
or replace function public.submit_assessment(p_assessment_id uuid, p_answers jsonb)
returns public.submissions language plpgsql security definer set search_path = '' as $$
declare
uid uuid := (select auth.uid());
  a
public.assessments;
  score
int := 0; pending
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
         left join public.lessons l on l.id = a2.lesson_id
where a2.id = p_assessment_id
  and (a2.is_final or l.published);
if
a.id is null then raise exception 'assessment not available' using errcode = 'P0002';
end if;
  if
a.is_final then
    if not public.final_test_unlocked(uid) then raise exception 'lesson locked' using errcode = 'P0001';
end if;
  elsif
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

create
or replace function public.start_retake(p_assessment_id uuid)
returns public.submissions language plpgsql security definer set search_path = '' as $$
declare
uid uuid := (select auth.uid());
  a
public.assessments; s
public.submissions; pct
int; result
public.submissions;
begin
  if
uid is null then raise exception 'not authenticated' using errcode = '28000';
end if;
select a2.*
into a
from public.assessments a2
         left join public.lessons l on l.id = a2.lesson_id
where a2.id = p_assessment_id
  and (a2.is_final or l.published);
if
a.id is null then raise exception 'assessment not available' using errcode = 'P0002';
end if;
select *
into s
from public.submissions
where assessment_id = p_assessment_id
  and student_id = uid for update;
if
s.id is null or s.status <> 'graded' then raise exception 'not graded yet' using errcode = 'P0001';
end if;
  pct
:= public.submission_percent(s.id);
  if
pct >= a.pass_percent then raise exception 'already passed' using errcode = 'P0001';
end if;
  if
a.attempts > 0 and s.attempt >= a.attempts then raise exception 'no attempts left' using errcode = 'P0001';
end if;

insert into public.submission_attempts (submission_id, assessment_id, student_id, attempt, answers, auto_score,
                                        manual_scores,
                                        question_comments, feedback, percent, passed, late, submitted_at, graded_at)
values (s.id, s.assessment_id, s.student_id, s.attempt, s.answers, s.auto_score, s.manual_scores,
        s.question_comments, s.feedback, pct, false, s.late, s.submitted_at, s.graded_at);

update public.submissions
set answers = '{}'::jsonb, status = 'draft', auto_score = 0, manual_scores = '{}'::jsonb, question_comments = '{}'::jsonb,
         feedback = '', late = false, saved_at = null, submitted_at = null, graded_at = null, attempt = s.attempt + 1
where id = s.id
    returning *
into result;
return result;
end $$;
