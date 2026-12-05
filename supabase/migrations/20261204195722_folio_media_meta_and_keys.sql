alter table public.lessons
  add column if not exists presentation_pages int not null default 0 check (presentation_pages >= 0),
  add column if not exists video_duration_seconds int not null default 0 check (video_duration_seconds >= 0);

-- Answer keys for every assessment the caller has already submitted (results pages and dashboards).
create or replace function public.my_answer_keys_all()
returns table(question_id uuid, correct_index int)
language sql stable security definer set search_path = ''
as $$
  select k.question_id, k.correct_index
    from public.question_keys k
    join public.questions q on q.id = k.question_id
    join public.submissions s on s.assessment_id = q.assessment_id
   where s.student_id = (select auth.uid())
     and s.status <> 'draft'
     and q.type in ('multiple_choice', 'true_false');
$$;
revoke all on function public.my_answer_keys_all() from public, anon;
grant execute on function public.my_answer_keys_all() to authenticated;
