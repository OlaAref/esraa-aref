-- This project doesn't auto-grant table privileges to the API roles, so grant
-- exactly what the app needs. RLS policies still decide which rows each user sees.
grant usage on schema public to authenticated;
grant select on public.profiles, public.lessons, public.lesson_progress, public.assessments,
  public.questions, public.question_keys, public.submissions to authenticated;
grant insert, update, delete on public.lessons to authenticated;          -- instructors only (RLS)
grant insert, update on public.lesson_progress to authenticated;          -- own rows only (RLS)
-- profiles(full_name) and submissions(grading columns) column-level updates already granted.
-- assessments / questions / question_keys / submissions are written through security-definer RPCs.
revoke all on all tables in schema public from anon;
