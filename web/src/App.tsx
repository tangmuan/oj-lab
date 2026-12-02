import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const ProblemListPage = lazy(() => import('./pages/ProblemListPage').then((m) => ({ default: m.ProblemListPage })));
const ProblemDetailPage = lazy(() => import('./pages/ProblemDetailPage').then((m) => ({ default: m.ProblemDetailPage })));
const SubmissionsPage = lazy(() => import('./pages/SubmissionsPage').then((m) => ({ default: m.SubmissionsPage })));
const SubmissionDetailPage = lazy(() => import('./pages/SubmissionDetailPage').then((m) => ({ default: m.SubmissionDetailPage })));
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })));
const AdminProblemsPage = lazy(() => import('./pages/AdminProblemsPage').then((m) => ({ default: m.AdminProblemsPage })));
const AdminProblemEditPage = lazy(() => import('./pages/AdminProblemEditPage').then((m) => ({ default: m.AdminProblemEditPage })));
const AdminSubmissionsPage = lazy(() => import('./pages/AdminSubmissionsPage').then((m) => ({ default: m.AdminSubmissionsPage })));
const DraftFilesPage = lazy(() => import('./pages/DraftFilesPage').then((m) => ({ default: m.DraftFilesPage })));
const UserProfilePage = lazy(() => import('./pages/UserProfilePage').then((m) => ({ default: m.UserProfilePage })));
const ContestListPage = lazy(() => import('./pages/ContestListPage').then((m) => ({ default: m.ContestListPage })));
const ContestDetailPage = lazy(() => import('./pages/ContestDetailPage').then((m) => ({ default: m.ContestDetailPage })));
const AdminContestsPage = lazy(() => import('./pages/AdminContestsPage').then((m) => ({ default: m.AdminContestsPage })));

function ProblemDetailRoute() {
  const { id } = useParams();
  // 参数变化时重建题目编辑器、草稿和结果状态，并清理旧题订阅。
  return <ProblemDetailPage key={id} />;
}

export function App() {
  return (
    <Suspense fallback={<div role="status" className="py-16 text-center text-sm text-slate-500">页面加载中…</div>}>
      <AppRoutes />
    </Suspense>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<Layout />}>
        <Route index element={<ProblemListPage />} />
        <Route path="/problems/:id" element={<ProblemDetailRoute />} />
        <Route
          path="/submissions"
          element={
            <ProtectedRoute>
              <SubmissionsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/submissions/:id"
          element={
            <ProtectedRoute>
              <SubmissionDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/files"
          element={
            <ProtectedRoute>
              <DraftFilesPage />
            </ProtectedRoute>
          }
        />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/u/:id" element={<UserProfilePage />} />
        <Route path="/contests" element={<ContestListPage />} />
        <Route path="/contests/:id" element={<ContestDetailPage />} />
        <Route
          path="/admin/contests"
          element={
            <ProtectedRoute admin>
              <AdminContestsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute admin>
              <AdminProblemsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/problems/new"
          element={
            <ProtectedRoute admin>
              <AdminProblemEditPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/problems/:id/edit"
          element={
            <ProtectedRoute admin>
              <AdminProblemEditPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/submissions"
          element={
            <ProtectedRoute admin>
              <AdminSubmissionsPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
