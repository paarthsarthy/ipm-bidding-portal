import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './hooks/useAuth';

// Student pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import AreaInterest from './pages/AreaInterest';
import PreBid from './pages/PreBid';
import DemandDashboard from './pages/DemandDashboard';
import FinalBid from './pages/FinalBid';
import Results from './pages/Results';

// Admin pages
import AdminLogin from './admin/AdminLogin';
import AdminDashboard from './admin/AdminDashboard';
import AdminPhases from './admin/AdminPhases';
import AdminStudents from './admin/AdminStudents';
import AdminStudentDetail from './admin/AdminStudentDetail';
import AdminCourses from './admin/AdminCourses';
import AdminHyperparameters from './admin/AdminHyperparameters';
import AdminResponses from './admin/AdminResponses';
import AdminAllocate from './admin/AdminAllocate';
import AdminNotifications from './admin/AdminNotifications';
import AdminAuditLog from './admin/AdminAuditLog';

function StudentRoute({ children }) {
  const { token, user } = useAuth();
  if (!token || user?.role === 'ADMIN') return <Navigate to="/login" replace />;
  return children;
}

function AdminRoute({ children }) {
  const { token, user } = useAuth();
  if (!token || user?.role !== 'ADMIN') return <Navigate to="/admin/login" replace />;
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/login" element={<Login />} />
      <Route path="/admin/login" element={<AdminLogin />} />

      {/* Student */}
      <Route path="/dashboard" element={<StudentRoute><Dashboard /></StudentRoute>} />
      <Route path="/area-interest" element={<StudentRoute><AreaInterest /></StudentRoute>} />
      <Route path="/pre-bid" element={<StudentRoute><PreBid /></StudentRoute>} />
      <Route path="/demand" element={<StudentRoute><DemandDashboard /></StudentRoute>} />
      <Route path="/final-bid" element={<StudentRoute><FinalBid /></StudentRoute>} />
      <Route path="/results" element={<StudentRoute><Results /></StudentRoute>} />

      {/* Admin */}
      <Route path="/admin/dashboard" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
      <Route path="/admin/phases" element={<AdminRoute><AdminPhases /></AdminRoute>} />
      <Route path="/admin/students" element={<AdminRoute><AdminStudents /></AdminRoute>} />
      <Route path="/admin/students/:id" element={<AdminRoute><AdminStudentDetail /></AdminRoute>} />
      <Route path="/admin/courses" element={<AdminRoute><AdminCourses /></AdminRoute>} />
      <Route path="/admin/hyperparameters" element={<AdminRoute><AdminHyperparameters /></AdminRoute>} />
      <Route path="/admin/responses" element={<AdminRoute><AdminResponses /></AdminRoute>} />
      <Route path="/admin/allocate" element={<AdminRoute><AdminAllocate /></AdminRoute>} />
      <Route path="/admin/notifications" element={<AdminRoute><AdminNotifications /></AdminRoute>} />
      <Route path="/admin/audit-log" element={<AdminRoute><AdminAuditLog /></AdminRoute>} />

      {/* Redirects */}
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
      <AppRoutes />
    </AuthProvider>
  );
}
