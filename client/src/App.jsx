import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { AppLayout } from './components/Layout/AppLayout';

// Pages
import { LandingPage } from './pages/Landing/LandingPage';
import { PricingPage } from './pages/Pricing/PricingPage';
import { AuthPage } from './pages/Auth/AuthPage';
import { DashboardPage } from './pages/Dashboard/DashboardPage';
import { CalendarPage } from './pages/Calendar/CalendarPage';
import { NotesPage } from './pages/Notes/NotesPage';
import { PublicNotePage } from './pages/Notes/PublicNotePage';
import { RemindersPage } from './pages/Reminders/RemindersPage';
import { AlarmsPage } from './pages/Alarms/AlarmsPage';
import { TodosPage } from './pages/Todos/TodosPage';
import { HabitsPage } from './pages/Habits/HabitsPage';
import { FocusTimerPage } from './pages/FocusTimer/FocusTimerPage';
import { AnalyticsPage } from './pages/Analytics/AnalyticsPage';
import { ProfilePage } from './pages/Profile/ProfilePage';

// Team & Enterprise Pages
import { TeamDashboardPage } from './pages/Teams/TeamDashboardPage';
import { TeamTasksPage } from './pages/Teams/TeamTasksPage';
import { TeamMembersPage } from './pages/Teams/TeamMembersPage';
import { TeamCalendarPage } from './pages/Teams/TeamCalendarPage';
import { TeamAnalyticsPage } from './pages/Teams/TeamAnalyticsPage';
import { CreateTeamPage } from './pages/Teams/CreateTeamPage';
import { EnterpriseOrgPage } from './pages/Enterprise/EnterpriseOrgPage';
import { SetupOrgPage } from './pages/Enterprise/SetupOrgPage';
import { SalesDashboardPage } from './pages/Sales/SalesDashboardPage';
import { CustomerDetailPage } from './pages/Sales/CustomerDetailPage';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading, user } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }

  // Sales Role Isolation: Sales team only operates within /sales
  const isSalesOnly = user?.role === 'sales' || user?.email === 'sales@email.com';
  if (isSalesOnly && !location.pathname.startsWith('/sales') && location.pathname !== '/profile') {
    return <Navigate to="/sales" replace />;
  }

  return children;
};

const PublicRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

// Root Route: If logged in, redirect to /dashboard (or /sales); otherwise display LandingPage
const RootRoute = () => {
  const { isAuthenticated, loading, user } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isAuthenticated) {
    const isSalesOnly = user?.role === 'sales' || user?.email === 'sales@email.com';
    return <Navigate to={isSalesOnly ? '/sales' : '/dashboard'} replace />;
  }

  return <LandingPage />;
};

export function App() {
  return (
    <Routes>
      {/* Root Route: Dynamic Auth Check */}
      <Route path="/" element={<RootRoute />} />

      {/* Explicit Landing Page: Always accessible */}
      <Route path="/landing" element={<LandingPage />} />

      {/* Public ChatGPT-style Pricing & Plan Choosing Page */}
      <Route path="/pricing" element={<PricingPage />} />

      {/* Public Notion-style Note Share View */}
      <Route path="/share/note/:shareId" element={<PublicNotePage />} />

      {/* Auth */}
      <Route
        path="/auth"
        element={
          <PublicRoute>
            <AuthPage />
          </PublicRoute>
        }
      />

      {/* Main Protected Application */}
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/notes" element={<NotesPage />} />
        <Route path="/reminders" element={<RemindersPage />} />
        <Route path="/alarms" element={<AlarmsPage />} />
        <Route path="/todos" element={<TodosPage />} />
        <Route path="/habits" element={<HabitsPage />} />
        <Route path="/focus" element={<FocusTimerPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/profile" element={<ProfilePage />} />

        {/* Team Workspace Routes */}
        <Route path="/team/dashboard" element={<TeamDashboardPage />} />
        <Route path="/team/tasks" element={<Navigate to="/todos" replace />} />
        <Route path="/team/todos" element={<Navigate to="/todos" replace />} />
        <Route path="/team/members" element={<TeamMembersPage />} />
        <Route path="/team/calendar" element={<TeamCalendarPage />} />
        <Route path="/team/analytics" element={<TeamAnalyticsPage />} />
        <Route path="/team/create" element={<CreateTeamPage />} />

        {/* Enterprise Organization Routes */}
        <Route path="/enterprise/dashboard" element={<EnterpriseOrgPage />} />
        <Route path="/enterprise/setup" element={<SetupOrgPage />} />
        <Route path="/enterprise/create" element={<SetupOrgPage />} />

        {/* Sales & Growth Hub */}
        <Route path="/sales" element={<SalesDashboardPage />} />
        <Route path="/sales/customer/:userId" element={<CustomerDetailPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
