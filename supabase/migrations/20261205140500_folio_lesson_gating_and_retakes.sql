-- Sequential lessons: a student can open lesson N only after passing every earlier published lesson.
-- "Passed" = all slides/video finished AND (no assessment OR assessment graded at/above its pass mark).
-- Failed assessments can be retaken up to assessments.attempts (0 = unlimited); old attempts are kept.

alter table public.submissions
    add column if not exists attempt int not null default 1;

create table if not exists public.submission_attempts
(
    id
    uuid
    primary
    key
    default
    gen_random_uuid
(
),
    submission_id uuid not null references public.submissions
(
    id
) on delete cascade,
    assessment_id uuid not null references public.assessments
(
    id
) on delete cascade,
    student_id uuid not null references public.profiles
(
    id
) on delete cascade,
    attempt int not null,
    answers jsonb not null,
    auto_score int not null,
    manual_scores jsonb not null,
    question_comments jsonb not null,
    feedback text not null,
    percent int not null,
    passed boolean not null,
    late boolean not null,
    submitted_at timestamptz,
    graded_at timestamptz,
    created_at timestamptz not null default now
(
),
    unique
(
    submission_id,
    attempt
)
    );
create index if not exists submission_attempts_student_idx on public.submission_attempts(student_id);
alter table public.submission_attempts enable row level security;
create
policy submission_attempts_select on public.submission_attempts for
select to authenticated
    using (student_id = (select auth.uid()) or (select public.is_instructor()));
grant select on public.submission_attempts to authenticated;

-- Score of a submission as a whole percent (auto score + manual marks over total points).
create
or replace function public.submission_percent(p_submission_id uuid) returns int
language sql stable security definer set search_path = '' as $$
select case
           when m.mx = 0 then 0
           else round(100.0 * (s.auto_score +
                               coalesce((select sum(e.value::numeric) from jsonb_each_text(s.manual_scores) e), 0)) /
                      m.mx)::int end
from public.submissions s
    cross join lateral (select coalesce (sum (q.points), 0) as mx from public.questions q where q.assessment_id = s.assessment_id) m
where s.id = p_submission_id
    $$;

create
or replace function public.lesson_content_done(p_student uuid, p_lesson uuid) returns boolean
language sql stable security definer set search_path = '' as $$
select coalesce(
               (l.presentation_path is null or coalesce(l.presentation_pages, 0) = 0 or
                coalesce(lp.slide_page, 1) >= l.presentation_pages)
                   and (l.video_url is null or (l.video_duration_seconds > 0 and
                                                coalesce(lp.video_seconds, 0) >= l.video_duration_seconds - 5)),
               false)
from public.lessons l
         left join public.lesson_progress lp on lp.lesson_id = l.id and lp.student_id = p_student
where l.id = p_lesson
    $$;

create
or replace function public.lesson_passed(p_student uuid, p_lesson uuid) returns boolean
language sql stable security definer set search_path = '' as $$
select public.lesson_content_done(p_student, p_lesson)
           and (
           not exists (select 1 from public.assessments a where a.lesson_id = p_lesson)
               or exists (select 1
                          from public.assessments a
                                   join public.submissions s on s.assessment_id = a.id and s.student_id = p_student
                          where a.lesson_id = p_lesson
                            and s.status = 'graded'
                            and public.submission_percent(s.id) >= a.pass_percent)
           )
           $$;

create
or replace function public.can_access_lesson(p_student uuid, p_lesson uuid) returns boolean
language sql stable security definer set search_path = '' as $$
select (select public.is_instructor())
           or not exists (select 1
                          from public.lessons p
                                   join public.lessons cur on cur.id = p_lesson
                          where p.published
                            and p.position < cur.position
                            and not public.lesson_passed(p_student, p.id))
           $$;

-- Students can only start or submit an assessment for a lesson they have unlocked.
create
or replace function public.save_draft(p_assessment_id uuid, p_answers jsonb)
returns public.submissions
language plpgsql security definer set search_path = '' as $$
declare
uid uuid := (select auth.uid());
  lid
uuid;
  result
public.submissions;
begin
  if
uid is null then raise exception 'not authenticated' using errcode = '28000';
end if;
select a.lesson_id
into lid
from public.assessments a
         join public.lessons l on l.id = a.lesson_id
where a.id = p_assessment_id
  and l.published;
if
lid is null then raise exception 'assessment not available' using errcode = 'P0002';
end if;
  if
not public.can_access_lesson(uid, lid) then raise exception 'lesson locked' using errcode = 'P0001';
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
        score, now() > a.due_at, now(), now(),
        case when pending = 0 then now() end) on conflict (assessment_id, student_id) do
update
    set answers = excluded.answers, status = excluded.status, auto_score = excluded.auto_score,
    late = excluded.late, saved_at = excluded.saved_at, submitted_at = excluded.submitted_at, graded_at = excluded.graded_at
    returning *
into result;
return result;
end $$;

-- Start a new attempt after a graded, failed one (while attempts remain). The old attempt is archived.
create
or replace function public.start_retake(p_assessment_id uuid)
returns public.submissions
language plpgsql security definer set search_path = '' as $$
declare
uid uuid := (select auth.uid());
  a
public.assessments;
  s
public.submissions;
  pct
int;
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

revoke execute on function public.submission_percent(uuid), public.lesson_content_done(uuid, uuid), public.lesson_passed(uuid, uuid),
    public.can_access_lesson(uuid, uuid), public.start_retake(uuid) from public, anon;
grant
execute
on
function
public
.
submission_percent
(uuid), public.lesson_content_done(uuid, uuid), public.lesson_passed(uuid, uuid),
  public.can_access_lesson(uuid, uuid), public.start_retake(uuid) to authenticated;
