-- Folio: core schema
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  role text not null default 'student' check (role in ('student', 'instructor')),
  created_at timestamptz not null default now()
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  position int not null,
  title jsonb not null default '{"en":"","ar":""}'::jsonb,
  summary jsonb not null default '{"en":"","ar":""}'::jsonb,
  description jsonb not null default '{"en":"","ar":""}'::jsonb,
  objectives jsonb not null default '[]'::jsonb,
  duration_minutes int not null default 45 check (duration_minutes between 0 and 600),
  presentation_path text,
  presentation_name text,
  presentation_size bigint,
  video_url text check (video_url is null or video_url ~ '^https://'),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lessons_position_idx on public.lessons(position);

create table public.lesson_progress (
  student_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  percent int not null default 0 check (percent between 0 and 100),
  slide_page int not null default 1 check (slide_page >= 1),
  video_seconds int not null default 0 check (video_seconds >= 0),
  last_accessed_at timestamptz not null default now(),
  primary key (student_id, lesson_id)
);
create index lesson_progress_lesson_idx on public.lesson_progress(lesson_id);

create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null unique references public.lessons(id) on delete cascade,
  title jsonb not null default '{"en":"","ar":""}'::jsonb,
  due_at timestamptz not null default (now() + interval '14 days'),
  attempts int not null default 1 check (attempts >= 0),
  pass_percent int not null default 60 check (pass_percent between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  position int not null,
  type text not null check (type in ('multiple_choice', 'true_false', 'short_answer', 'essay')),
  prompt jsonb not null default '{"en":"","ar":""}'::jsonb,
  points int not null default 1 check (points between 1 and 100),
  options jsonb,
  word_limit int
);
create index questions_assessment_idx on public.questions(assessment_id, position);

-- Correct answers and marking guides live apart so students can never read them.
create table public.question_keys (
  question_id uuid primary key references public.questions(id) on delete cascade,
  correct_index int,
  guide jsonb
);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'submitted', 'graded')),
  auto_score int not null default 0,
  manual_scores jsonb not null default '{}'::jsonb,
  question_comments jsonb not null default '{}'::jsonb,
  feedback text not null default '',
  late boolean not null default false,
  saved_at timestamptz,
  submitted_at timestamptz,
  graded_at timestamptz,
  unique (assessment_id, student_id)
);
create index submissions_student_idx on public.submissions(student_id);
create index submissions_status_idx on public.submissions(status, submitted_at desc);

-- updated_at maintenance
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger lessons_touch before update on public.lessons for each row execute function public.touch_updated_at();
create trigger assessments_touch before update on public.assessments for each row execute function public.touch_updated_at();

-- New auth user -> profile (always a student; instructors are promoted manually)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), coalesce(new.email, ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.is_instructor() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'instructor');
$$;
