import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const studentNav = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/area-interest', label: 'Area Interest' },
  { to: '/pre-bid', label: 'Pre-Bidding' },
  { to: '/demand', label: 'Demand' },
  { to: '/final-bid', label: 'Final Bid' },
  { to: '/results', label: 'Results' },
];

const adminNav = [
  { to: '/admin/dashboard', label: 'Dashboard' },
  { to: '/admin/phases', label: 'Phases' },
  { to: '/admin/students', label: 'Students' },
  { to: '/admin/courses', label: 'Courses' },
  { to: '/admin/hyperparameters', label: 'Hyperparams' },
  { to: '/admin/responses', label: 'Responses' },
  { to: '/admin/allocate', label: 'Allocate' },
  { to: '/admin/notifications', label: 'Notifications' },
  { to: '/admin/audit-log', label: 'Audit Log' },
];

export default function Layout({ children, isAdmin = false }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const nav = isAdmin ? adminNav : studentNav;

  function handleLogout() {
    logout();
    navigate(isAdmin ? '/admin/login' : '/login');
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-blue-900 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <span className="text-white font-bold text-lg">IIM Indore</span>
            <span className="text-blue-300 text-sm">Term 7 Bidding</span>
            {isAdmin && (
              <span className="bg-yellow-100 text-yellow-800 text-xs font-medium px-2 py-0.5 rounded-full">
                Admin
              </span>
            )}
          </div>
          <div className="flex items-center gap-4">
            <span className="text-blue-200 text-sm">{user?.name || user?.username}</span>
            <button
              onClick={handleLogout}
              className="text-blue-300 hover:text-white text-sm transition-colors"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex gap-6">
        <nav className="w-44 shrink-0">
          <ul className="space-y-1">
            {nav.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className={`block px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    location.pathname === item.to
                      ? 'bg-blue-700 text-white'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
