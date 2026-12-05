# EsraaAref — Master's Learning Platform

A bilingual (English / Arabic) learning platform for a Master's module: lessons with PDF slides and a recorded lecture, assessments with auto and manual marking, and dashboards for students and instructors. The backend is Supabase (Auth, Postgres with row-level security, Storage).

- React 19 · TypeScript · Vite · Tailwind CSS · shadcn/ui (Radix) · Lucide · React Router · TanStack Query
- Supabase JS client · pdf.js for slides
- English and Arabic, with a full right-to-left layout for Arabic
- Light and dark themes
- Two roles: **student** (forest-green accent, light sidebar) and **instructor** (indigo accent, dark sidebar)

## Run it

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the two values below
npm run dev                  # http://localhost:5173
```

`.env.local`:

```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Both are in the Supabase dashboard under **Project Settings → API**. The publishable key is safe to ship to browsers: every table is protected by row-level security. Without these values the app shows a setup screen instead of failing.

Other scripts:

```bash
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
npm run typecheck  # TypeScript only
```

## Supabase setup

The database is defined by the migrations in `supabase/migrations/` (already applied to the `master-form` project). To set up a fresh project, run them in order (Supabase CLI: `supabase db push`, or paste each file into the SQL editor).

| Migration | What it does |
| --- | --- |
| `folio_schema` | Tables: `profiles`, `lessons`, `lesson_progress`, `assessments`, `questions`, `question_keys`, `submissions`. A trigger creates a `profiles` row (role `student`) for every new auth user. |
| `folio_rls` | Row-level security on every table (see *Security* below). |
| `folio_functions_storage` | RPCs `save_draft`, `submit_assessment`, `my_answer_keys`, `save_assessment`, `reorder_lessons`, and the private `presentations` storage bucket (PDF only, 50 MB). |
| `folio_seed_course` | The *Advanced Research Methods* course: 8 lessons (6 published, 2 drafts) and 4 assessments with 22 questions. Skips itself if lessons already exist. |
| `folio_media_meta_and_keys` | Slide page count and video length on lessons; `my_answer_keys_all` RPC. |
| `folio_api_grants` | Table privileges for the `authenticated` role (none for `anon`). |

### Auth settings (dashboard)

1. **Authentication → URL Configuration:** set *Site URL* to where the app runs (e.g. `http://localhost:5173` for development) and add these *Redirect URLs*:
   - `http://localhost:5173/login` (email confirmation)
   - `http://localhost:5173/reset-password` (password reset)
   - the same two paths on your production domain.
2. **Authentication → Providers → Email:** keep *Confirm email* on for production. With it on, new users see a "check your inbox" screen after registering; with it off they're signed straight in.

### Making someone an instructor

Everyone who registers is a student. Promote an instructor in the SQL editor (or edit the `role` column in the Table editor):

```sql
update public.profiles set role = 'instructor' where email = 'name@university.edu';
```

They get the instructor view the next time they sign in (or refresh).

### Adding slides and lectures

The seeded lessons have no PDFs or videos yet. As an instructor, open **Lesson management → Edit** on a lesson:

- **Slides:** upload a PDF (up to 50 MB). It goes to the private `presentations` bucket; students view it through short-lived signed URLs.
- **Lecture:** paste an `https://` link. Direct video files (MP4/WebM, e.g. from Supabase Storage or your media server) play in the built-in player and track watch progress. YouTube and Vimeo links are embedded, and students mark them as watched.

## Security model

- **Students** read published lessons, their assessments and questions, and only their own progress and submissions. They write progress rows for themselves and answers only through `save_draft` / `submit_assessment`. They can't change their role, grade themselves, or resubmit.
- **Answer keys** live in `question_keys`, which only instructors can read. The server marks choice questions inside `submit_assessment`. Students receive the correct answers (`my_answer_keys_all`) only after they submit.
- **Marks and feedback** are hidden in the UI until the instructor clicks *Release grade* (status `graded`).
- **Instructors** (`profiles.role = 'instructor'`) manage lessons, upload PDFs, build assessments (through `save_assessment`) and grade (they can update only the grading columns of a submission, never the answers).

## Project structure

```
src/
├── App.tsx                  routes, auth + role guards (lazy-loaded pages)
├── main.tsx                 providers: Query, i18n, theme, auth, tooltips, toasts; setup screen if env is missing
├── index.css                design tokens (CSS variables) for light/dark and both roles
├── types/                   domain types used by the UI
├── services/                data access, the only layer that talks to Supabase
│   ├── mappers.ts           DB rows (snake_case, JSONB) ⇄ domain types
│   ├── lessons.ts           lessons, progress, reordering, PDF upload / signed URLs
│   ├── assessments.ts       assessments + questions (+ keys for instructors)
│   ├── submissions.ts       drafts, submit, grading
│   ├── people.ts            profiles, cohort analytics, notifications
│   └── auth.ts              Supabase Auth (sign in/up, reset, confirmation)
├── hooks/
│   ├── queries.ts           TanStack Query hooks used by pages (no page imports a service)
│   └── useStudentLessons.ts lessons joined with progress, assessment and result
├── i18n/                    en.ts / ar.ts dictionaries (type-checked to match), provider
├── providers/               auth (Supabase session + profile role), theme
├── lib/                     supabase client, session, course config, time, scoring, utils
├── layouts/                 AppLayout (sidebar + top bar), AuthLayout
├── components/
│   ├── ui/                  shadcn/ui primitives styled to the design system
│   ├── common/              EmptyState, ErrorState, PageHeader, StatTile, ProgressRing, LanguageSwitch…
│   ├── layout/              Sidebar, TopBar, navigation config
│   └── lesson/              LessonCard, SlideViewer (pdf.js), VideoPlayer, LessonEditor
└── pages/
    ├── auth/                Login, Register, ForgotPassword, ResetPassword
    ├── student/             Dashboard, Lessons, LessonDetail, Assessments, TakeAssessment, Results, Progress
    ├── instructor/          Dashboard, LessonManagement, AssessmentBuilder, Submissions
    ├── Settings.tsx
    └── NotFound.tsx
supabase/migrations/         database schema, security policies, functions, storage, seed
```

Course details (programme, title, term and its start date) live in `src/lib/course.ts`. Update the term each semester.

## Design system

Tokens are defined once in `src/index.css` and exposed to Tailwind in `tailwind.config.ts`.

- **Colours:** warm neutrals (`background`, `card`, `muted`, `border`…); `primary` changes with the role via `data-role` on `<html>`; status pairs `success`, `warning`, `danger` (each with a `-soft` background); a `.dark` set for every token.
- **Type:** Newsreader (serif) for headings and figures, Inter for the interface, and JetBrains Mono for numbers and labels. Arabic uses Noto Naskh Arabic and IBM Plex Sans Arabic, with letter-spacing removed.
- **Shape:** corner radius 4 / 6 / 8 / 10 px. Elevation is a border by default, with `shadow-raised`, `shadow-overlay` and `shadow-modal` above it.
- **RTL:** layouts use logical properties (`ms-`, `pe-`, `start-`, `end-`). Icons that point a direction use the `.rtl-flip` class. Charts and the video timeline stay left-to-right.
