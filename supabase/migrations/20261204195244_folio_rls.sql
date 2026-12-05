alter table public.profiles enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.assessments enable row level security;
alter table public.questions enable row level security;
alter table public.question_keys enable row level security;
alter table public.submissions enable row level security;

-- profiles: see yourself; instructors see everyone. Only full_name is self-editable (role is not).
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_instructor()));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke update on public.profiles from authenticated, anon;
grant update (full_name) on public.profiles to authenticated;

-- lessons: students see published; instructors see and manage all
create policy lessons_select on public.lessons for select to authenticated
  using (published or (select public.is_instructor()));
create policy lessons_insert on public.lessons for insert to authenticated with check ((select public.is_instructor()));
create policy lessons_update on public.lessons for update to authenticated using ((select public.is_instructor())) with check ((select public.is_instructor()));
create policy lessons_delete on public.lessons for delete to authenticated using ((select public.is_instructor()));

-- progress: students own rows; instructors read all
create policy progress_select on public.lesson_progress for select to authenticated
  using (student_id = (select auth.uid()) or (select public.is_instructor()));
create policy progress_insert on public.lesson_progress for insert to authenticated
  with check (student_id = (select auth.uid()));
create policy progress_update on public.lesson_progress for update to authenticated
  using (student_id = (select auth.uid())) with check (student_id = (select auth.uid()));

-- assessments & questions: readable when the lesson is published; writes go through save_assessment()
create policy assessments_select on public.assessments for select to authenticated
  using ((select public.is_instructor()) or exists (select 1 from public.lessons l where l.id = lesson_id and l.published));
create policy assessments_delete on public.assessments for delete to authenticated using ((select public.is_instructor()));
create policy questions_select on public.questions for select to authenticated
  using ((select public.is_instructor()) or exists (
    select 1 from public.assessments a join public.lessons l on l.id = a.lesson_id where a.id = assessment_id and l.published));
create policy question_keys_select on public.question_keys for select to authenticated
  using ((select public.is_instructor()));

-- submissions: students read their own; instructors read all and grade. Students write only via RPCs.
create policy submissions_select on public.submissions for select to authenticated
  using (student_id = (select auth.uid()) or (select public.is_instructor()));
create policy submissions_grade on public.submissions for update to authenticated
  using ((select public.is_instructor())) with check ((select public.is_instructor()));
revoke update on public.submissions from authenticated, anon;
grant update (manual_scores, question_comments, feedback, status, graded_at) on public.submissions to authenticated;
