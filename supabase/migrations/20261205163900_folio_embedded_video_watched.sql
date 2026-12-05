-- Embedded videos have no known duration (video_duration_seconds = 0); "marked as watched" stores 1 second.
-- Treat that as watched so the lesson can be passed and the next one unlocks.
create
or replace function public.lesson_content_done(p_student uuid, p_lesson uuid) returns boolean
language sql stable security definer set search_path = '' as $$
select coalesce(
               (l.presentation_path is null or coalesce(l.presentation_pages, 0) = 0 or
                coalesce(lp.slide_page, 1) >= l.presentation_pages)
                   and (l.video_url is null
                   or (l.video_duration_seconds > 0 and coalesce(lp.video_seconds, 0) >= l.video_duration_seconds - 5)
                   or (l.video_duration_seconds = 0 and coalesce(lp.video_seconds, 0) >= 1)),
               false)
from public.lessons l
         left join public.lesson_progress lp on lp.lesson_id = l.id and lp.student_id = p_student
where l.id = p_lesson
    $$;
