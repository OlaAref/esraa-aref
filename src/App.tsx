import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router-dom';
import { PageSkeleton } from '@/components/common/States';
import { homeFor } from '@/components/layout/nav';
import { AppLayout } from '@/layouts/AppLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { useAuth } from '@/providers/auth';
import type { Role } from '@/types';
import type { Dict } from '@/i18n/en';
import type { RouteHandle } from '@/layouts/AppLayout';

const crumb = (f: (t: Dict) => string): RouteHandle => ({ crumb: f });

const About = lazy(() => import('@/pages/About'));
const Login = lazy(() => import('@/pages/auth/Login'));
const Register = lazy(() => import('@/pages/auth/Register'));
const ForgotPassword = lazy(() => import('@/pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('@/pages/auth/ResetPassword'));
const StudentDashboard = lazy(() => import('@/pages/student/Dashboard'));
const Lessons = lazy(() => import('@/pages/student/Lessons'));
const LessonDetail = lazy(() => import('@/pages/student/LessonDetail'));
const Assessments = lazy(() => import('@/pages/student/Assessments'));
const FinalTest = lazy(() => import('@/pages/student/FinalTest'));
const TakeAssessment = lazy(() => import('@/pages/student/TakeAssessment'));
const Results = lazy(() => import('@/pages/student/Results'));
const Progress = lazy(() => import('@/pages/student/Progress'));
const InstructorDashboard = lazy(() => import('@/pages/instructor/Dashboard'));
const LessonManagement = lazy(() => import('@/pages/instructor/LessonManagement'));
const AssessmentBuilder = lazy(() => import('@/pages/instructor/AssessmentBuilder'));
const Submissions = lazy(() => import('@/pages/instructor/Submissions'));
const Settings = lazy(() => import('@/pages/Settings'));
const NotFound = lazy(() => import('@/pages/NotFound'));

function RequireAuth() {
  const { user, ready, recovery } = useAuth();
  const location = useLocation();
  if (!ready) return <PageSkeleton />;
  if (recovery) return <Navigate to="/reset-password" replace />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

function RequireRole({ role }: { role: Role }) {
  const { role: current } = useAuth();
  if (current !== role) return <Navigate to={homeFor(current)} replace />;
  return <Outlet />;
}

function GuestOnly() {
  const { user, ready, recovery } = useAuth();
  if (!ready) return null;
  if (recovery) return <Navigate to="/reset-password" replace />;
  if (user) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}

function Home() {
  const { user, ready, recovery } = useAuth();
  if (!ready) return null;
  if (recovery) return <Navigate to="/reset-password" replace />;
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />;
}

const S = ({ children }: { children: React.ReactNode }) => <Suspense fallback={<PageSkeleton />}>{children}</Suspense>;

const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  {
    element: <GuestOnly />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          { path: '/login', element: <S><Login /></S> },
          { path: '/register', element: <S><Register /></S> },
          { path: '/forgot-password', element: <S><ForgotPassword /></S> },
        ],
      },
    ],
  },
  {
    element: <AuthLayout />,
    children: [{ path: '/reset-password', element: <S><ResetPassword /></S> }],
  },
  {
    element: <RequireAuth />,
    children: [
      // Full-screen assessment (no sidebar)
      {
        element: <RequireRole role="student" />,
        children: [{ path: '/assessments/:assessmentId/take', element: <S><TakeAssessment /></S> }],
      },
      {
        element: <AppLayout />,
        children: [
          {
            element: <RequireRole role="student" />,
            children: [
              { path: '/dashboard', element: <S><StudentDashboard /></S>, handle: crumb((t) => t.nav.dashboard) },
              { path: '/lessons', element: <S><Lessons /></S>, handle: crumb((t) => t.nav.lessons) },
              { path: '/lessons/:lessonId', element: <S><LessonDetail /></S>, handle: crumb((t) => t.nav.lessons) },
              { path: '/assessments', element: <S><Assessments /></S>, handle: crumb((t) => t.nav.assessments) },
              {path: '/final-test', element: <S><FinalTest/></S>, handle: crumb((t) => t.nav.finalTest)},
              { path: '/assessments/:assessmentId/results', element: <S><Results /></S>, handle: crumb((t) => t.nav.assessments) },
              { path: '/progress', element: <S><Progress /></S>, handle: crumb((t) => t.nav.progress) },
            ],
          },
          {
            element: <RequireRole role="instructor" />,
            children: [
              { path: '/teach', element: <S><InstructorDashboard /></S>, handle: crumb((t) => t.nav.dashboard) },
              { path: '/teach/lessons', element: <S><LessonManagement /></S>, handle: crumb((t) => t.nav.lessonManagement) },
              { path: '/teach/assessments', element: <S><AssessmentBuilder /></S>, handle: crumb((t) => t.nav.assessmentManagement) },
              { path: '/teach/submissions', element: <S><Submissions /></S>, handle: crumb((t) => t.nav.submissions) },
            ],
          },
          {path: '/about', element: <S><About/></S>, handle: crumb((t) => t.nav.about)},
          { path: '/settings', element: <S><Settings /></S>, handle: crumb((t) => t.nav.settings) },
          { path: '*', element: <S><NotFound /></S> },
        ],
      },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
