-- Student: save answers as a draft
create or replace function public.save_draft(p_assessment_id uuid, p_answers jsonb)
returns public.submissions
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  result public.submissions;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.assessments a join public.lessons l on l.id = a.lesson_id where a.id = p_assessment_id and l.published) then
    raise exception 'assessment not available' using errcode = 'P0002';
  end if;
  insert into public.submissions (assessment_id, student_id, answers, saved_at)
  values (p_assessment_id, uid, coalesce(p_answers, '{}'::jsonb), now())
  on conflict (assessment_id, student_id) do update
    set answers = excluded.answers, saved_at = now()
    where public.submissions.status = 'draft'
  returning * into result;
  if result.id is null then raise exception 'already submitted' using errcode = 'P0001'; end if;
  return result;
end $$;

-- Student: submit; auto-marks choice questions server-side
create or replace function public.submit_assessment(p_assessment_id uuid, p_answers jsonb)
returns public.submissions
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  a public.assessments;
  score int := 0;
  pending int := 0;
  result public.submissions;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select a2.* into a from public.assessments a2 join public.lessons l on l.id = a2.lesson_id where a2.id = p_assessment_id and l.published;
  if a.id is null then raise exception 'assessment not available' using errcode = 'P0002'; end if;
  if exists (select 1 from public.submissions s where s.assessment_id = p_assessment_id and s.student_id = uid and s.status <> 'draft') then
    raise exception 'already submitted' using errcode = 'P0001';
  end if;

  select coalesce(sum(case when (p_answers->>q.id::text) is not null and (p_answers->>q.id::text) = k.correct_index::text then q.points else 0 end), 0)
    into score
    from public.questions q join public.question_keys k on k.question_id = q.id
   where q.assessment_id = p_assessment_id and q.type in ('multiple_choice', 'true_false');

  select count(*) into pending from public.questions q
   where q.assessment_id = p_assessment_id and q.type in ('short_answer', 'essay')
     and coalesce(btrim(p_answers->>q.id::text), '') <> '';

  insert into public.submissions (assessment_id, student_id, answers, status, auto_score, late, saved_at, submitted_at, graded_at)
  values (p_assessment_id, uid, coalesce(p_answers, '{}'::jsonb),
          case when pending = 0 then 'graded' else 'submitted' end,
          score, now() > a.due_at, now(), now(), case when pending = 0 then now() end)
  on conflict (assessment_id, student_id) do update
    set answers = excluded.answers, status = excluded.status, auto_score = excluded.auto_score,
        late = excluded.late, saved_at = excluded.saved_at, submitted_at = excluded.submitted_at, graded_at = excluded.graded_at
  returning * into result;
  return result;
end $$;

-- Student: correct answers, only after submitting
create or replace function public.my_answer_keys(p_assessment_id uuid)
returns table (question_id uuid, correct_index int)
language sql stable security definer set search_path = '' as $$
  select k.question_id, k.correct_index
    from public.question_keys k join public.questions q on q.id = k.question_id
   where q.assessment_id = p_assessment_id
     and q.type in ('multiple_choice', 'true_false')
     and exists (select 1 from public.submissions s where s.assessment_id = p_assessment_id and s.student_id = (select auth.uid()) and s.status <> 'draft');
$$;

-- Instructor: create/update an assessment with its questions and keys atomically
create or replace function public.save_assessment(p jsonb)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  aid uuid;
  q jsonb;
  qid uuid;
  keep uuid[] := '{}';
  i int := 0;
begin
  if not public.is_instructor() then raise exception 'forbidden' using errcode = '42501'; end if;
  aid := nullif(p->>'id', '')::uuid;
  if aid is not null and exists (select 1 from public.assessments where id = aid) then
    update public.assessments set title = p->'title', due_at = (p->>'dueAt')::timestamptz,
      attempts = (p->>'attempts')::int, pass_percent = (p->>'passPercent')::int, lesson_id = (p->>'lessonId')::uuid
     where id = aid;
  else
    insert into public.assessments (id, lesson_id, title, due_at, attempts, pass_percent)
    values (coalesce(aid, gen_random_uuid()), (p->>'lessonId')::uuid, p->'title', (p->>'dueAt')::timestamptz, (p->>'attempts')::int, (p->>'passPercent')::int)
    returning id into aid;
  end if;

  for q in select * from jsonb_array_elements(coalesce(p->'questions', '[]'::jsonb)) loop
    i := i + 1;
    qid := nullif(q->>'id', '')::uuid;
    if qid is not null and exists (select 1 from public.questions where id = qid and assessment_id = aid) then
      update public.questions set position = i, type = q->>'type', prompt = q->'prompt', points = (q->>'points')::int,
        options = q->'options', word_limit = nullif(q->>'wordLimit', '')::int
       where id = qid;
    else
      insert into public.questions (id, assessment_id, position, type, prompt, points, options, word_limit)
      values (coalesce(qid, gen_random_uuid()), aid, i, q->>'type', q->'prompt', (q->>'points')::int, q->'options', nullif(q->>'wordLimit', '')::int)
      returning id into qid;
    end if;
    insert into public.question_keys (question_id, correct_index, guide)
    values (qid, nullif(q->>'correctIndex', '')::int, q->'guide')
    on conflict (question_id) do update set correct_index = excluded.correct_index, guide = excluded.guide;
    keep := keep || qid;
  end loop;

  delete from public.questions where assessment_id = aid and not (id = any(keep));
  return aid;
end $$;

-- Instructor: set lesson order in one call
create or replace function public.reorder_lessons(p_ids uuid[])
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_instructor() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.lessons l set position = x.ord
    from unnest(p_ids) with ordinality as x(id, ord)
   where l.id = x.id;
end $$;

revoke execute on function public.save_draft(uuid, jsonb), public.submit_assessment(uuid, jsonb), public.my_answer_keys(uuid),
  public.save_assessment(jsonb), public.reorder_lessons(uuid[]), public.is_instructor() from public, anon;
grant execute on function public.save_draft(uuid, jsonb), public.submit_assessment(uuid, jsonb), public.my_answer_keys(uuid),
  public.save_assessment(jsonb), public.reorder_lessons(uuid[]), public.is_instructor() to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Storage: private bucket for lesson PDFs
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('presentations', 'presentations', false, 52428800, array['application/pdf'])
on conflict (id) do nothing;

create policy presentations_read on storage.objects for select to authenticated
  using (bucket_id = 'presentations');
create policy presentations_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'presentations' and (select public.is_instructor()));
create policy presentations_update on storage.objects for update to authenticated
  using (bucket_id = 'presentations' and (select public.is_instructor()));
create policy presentations_delete on storage.objects for delete to authenticated
  using (bucket_id = 'presentations' and (select public.is_instructor()));
