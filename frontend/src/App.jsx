import React from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import MainLayout from './components/layout/MainLayout.jsx';
import DashboardLayout from './components/layout/DashboardLayout.jsx';
import CandidateLayout from './components/layout/CandidateLayout.jsx';
import InterviewerLayout from './components/layout/InterviewerLayout.jsx';
import Home from './pages/Home.jsx';
import JobList from './pages/JobList.jsx';
import JobDetail from './pages/JobDetail.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import AppliedJobs from './pages/candidate/AppliedJobs.jsx';
import SavedJobs from './pages/candidate/SavedJobs.jsx';
import JobPreferences from './pages/candidate/JobPreferences.jsx';
import AccountProfile from './pages/candidate/AccountProfile.jsx';
import EmployerDashboard from './pages/employer/EmployerDashboard.jsx';
import PostJob from './pages/employer/PostJob.jsx';
import ReceivedApplications from './pages/employer/ReceivedApplications.jsx';
import EmployerJobs from './pages/employer/EmployerJobs.jsx';
import CompanyProfile from './pages/employer/CompanyProfile.jsx';
import EmployeeManagement from './pages/employer/EmployeeManagement.jsx';
import InterviewManagement from './pages/employer/InterviewManagement.jsx';
import InterviewerDashboard from './pages/interviewer/InterviewerDashboard.jsx';
import AcceptInvitation from './pages/AcceptInvitation.jsx';
import TrashPage from './pages/TrashPage.jsx';
import CandidateResumes from './pages/candidate/CandidateResumes.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import Companies from './pages/Companies.jsx';
import Blog from './pages/Blog.jsx';
import About from './pages/About.jsx';
import Notifications from './pages/Notifications.jsx';
import Support from './pages/Support.jsx';
import FlappyBirdGame from './pages/FlappyBirdGame.jsx';
import SalaryReport from './pages/SalaryReport.jsx';
import ProtectedRoute from './components/common/ProtectedRoute.jsx';
import ToastHost from './components/common/ToastHost.jsx';
import ScrollToTop from './components/common/ScrollToTop.jsx';

function RoleAwareProfileLayout() {
  const { user } = useAuth();
  if (user?.role === 'EMPLOYER' || user?.role === 'ADMIN') {
    return <DashboardLayout />;
  }
  if (user?.role === 'INTERVIEWER') {
    return <InterviewerLayout />;
  }
  return <CandidateLayout />;
}

function NotFoundPlaceholder() {
  return (
    <div className="container-app py-5 text-center">
      <h1 className="display-4 fw-bold text-muted mb-2">404</h1>
      <h2 className="fw-bold mb-3">Không tìm thấy trang</h2>
      <Link to="/" className="btn btn-brand">Về trang chủ</Link>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/accept-invitation" element={<AcceptInvitation />} />

          {/* Tuyến đường Layout Nhà tuyển dụng (EMPLOYER & ADMIN) */}
          <Route
            path="/employer"
            element={
              <ProtectedRoute allowedRole="EMPLOYER">
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/employer/dashboard" replace />} />
            <Route path="dashboard" element={<EmployerDashboard />} />
            <Route path="post-job" element={<PostJob />} />
            <Route path="edit-job/:id" element={<PostJob />} />
            <Route
              path="applications"
              element={
                <ProtectedRoute allowedRole="EMPLOYER" denyRoles={['ADMIN']}>
                  <ReceivedApplications />
                </ProtectedRoute>
              }
            />
            <Route path="jobs" element={<EmployerJobs />} />
            <Route path="employees" element={<EmployeeManagement />} />
            <Route
              path="interviews"
              element={
                <ProtectedRoute allowedRole="EMPLOYER" denyRoles={['ADMIN']}>
                  <InterviewManagement />
                </ProtectedRoute>
              }
            />
            <Route path="trash" element={<TrashPage />} />
            <Route path="company-profile" element={<CompanyProfile />} />
          </Route>
          <Route path="/applications" element={<Navigate to="/employer/applications" replace />} />

          {/* Tuyến đường Cổng Người phỏng vấn (Chỉ INTERVIEWER & Dual-role Candidate+Interviewer; chặn ADMIN) */}
          <Route
            path="/interviewer"
            element={
              <ProtectedRoute allowedRole="INTERVIEWER" denyRoles={['ADMIN']}>
                <InterviewerLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/interviewer/dashboard" replace />} />
            <Route path="dashboard" element={<InterviewerDashboard />} />
          </Route>

          {/* Tuyến đường Quản trị viên (ADMIN) - Bố cục Control Room độc lập, KHÔNG lồng trong MainLayout */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRole="ADMIN">
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRole="ADMIN">
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          {/* Tuyến đường Hồ sơ & Không gian Ứng viên (Indeed Workspace Layout) */}
          <Route
            element={
              <ProtectedRoute>
                <RoleAwareProfileLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/profile" element={<AccountProfile />} />
          </Route>

          <Route
            element={
              <ProtectedRoute>
                <CandidateLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/profile/job-preferences" element={<JobPreferences />} />
          </Route>

          <Route
            element={
              <ProtectedRoute allowedRole="CANDIDATE">
                <CandidateLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/candidate/applied-jobs" element={<AppliedJobs />} />
            <Route path="/candidate/saved-jobs" element={<SavedJobs />} />
            <Route path="/saved-jobs" element={<SavedJobs />} />
            <Route path="/candidate/resumes" element={<CandidateResumes />} />
            <Route path="/candidate/trash" element={<TrashPage />} />
          </Route>

          {/* Tuyến đường giao diện chính (Mở tự do như các trang web bình thường) */}
          <Route element={<MainLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/jobs" element={<JobList />} />
            <Route path="/jobs/search" element={<JobList />} />
            <Route path="/jobs/:id" element={<JobDetail />} />
            <Route path="/companies" element={<Companies />} />
            <Route path="/salary-report" element={<SalaryReport />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/about" element={<About />} />
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <Notifications />
                </ProtectedRoute>
              }
            />

            <Route path="/support" element={<Support />} />
            <Route path="/flappy-bird" element={<FlappyBirdGame />} />
            <Route path="*" element={<NotFoundPlaceholder />} />
          </Route>
        </Routes>
      <ToastHost />
      </BrowserRouter>
    </AuthProvider>
  );
}
