import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Calendar as CalendarIcon,
  FileText,
  Bell,
  AlarmClock,
  CheckSquare,
  Flame,
  Timer,
  BarChart3,
  Settings,
  LogOut,
  Sparkles,
  Users,
  Building2,
  Lock,
  X,
  DollarSign,
  CreditCard,
  Ticket,
  UserX,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { WorkspaceSwitcher } from '../Teams/WorkspaceSwitcher';
import { Logo } from '../Common/Logo';
import { sounds } from '../../utils/audio';

const PERSONAL_NAV = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/calendar', label: 'Calendar', icon: CalendarIcon },
  { path: '/notes', label: 'Notes', icon: FileText },
  { path: '/reminders', label: 'Reminders', icon: Bell },
  { path: '/alarms', label: 'Alarms', icon: AlarmClock },
  { path: '/todos', label: 'To-Do', icon: CheckSquare, key: 'todos' },
  { path: '/habits', label: 'Habit Tracker', icon: Flame, key: 'habits' },
  { path: '/focus', label: 'Focus Timer', icon: Timer },
  { path: '/analytics', label: 'Analytics', icon: BarChart3 },
];

const TEAM_NAV = [
  { path: '/team/dashboard', label: 'Team Dashboard', icon: LayoutDashboard },
  { path: '/todos', label: 'To-Do', icon: CheckSquare, key: 'todos' },
  { path: '/notes', label: 'Shared Notes', icon: FileText },
  { path: '/team/calendar', label: 'Team Calendar', icon: CalendarIcon },
  { path: '/team/members', label: 'Members & Roles', icon: Users },
  { path: '/team/analytics', label: 'Team Analytics', icon: BarChart3 },
];

const ENTERPRISE_NAV = [
  { path: '/enterprise/dashboard', label: 'Organization Hub', icon: Building2 },
  { path: '/todos', label: 'To-Do', icon: CheckSquare, key: 'todos' },
  { path: '/notes', label: 'Shared Notes', icon: FileText },
  { path: '/team/calendar', label: 'Org Calendar', icon: CalendarIcon },
  { path: '/team/members', label: 'Members Directory', icon: Users },
];

const SALES_NAV = [
  { path: '/sales?tab=overview', label: 'Overview & Velocity', icon: BarChart3, tab: 'overview' },
  { path: '/sales?tab=crm', label: 'Customer CRM & Storage', icon: Users, tab: 'crm' },
  { path: '/sales?tab=pricing', label: 'Pricing & Plans', icon: CreditCard, tab: 'pricing' },
  { path: '/sales?tab=coupons', label: 'Coupons & Discounts', icon: Ticket, tab: 'coupons' },
  { path: '/sales?tab=churn', label: 'Churn & Feedback', icon: UserX, tab: 'churn' },
];

export const Sidebar = () => {
  const { user, logout } = useAuth();
  const { workspaceType, switchWorkspace, activeTeamId } = useWorkspace();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Desktop Collapsible Rail Mode (Persisted)
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('seyal_sidebar_collapsed') === 'true';
    } catch (e) {
      return false;
    }
  });

  const toggleCollapse = () => {
    sounds.playClick();
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('seyal_sidebar_collapsed', String(next));
      } catch (e) {}
      window.dispatchEvent(new CustomEvent('seyal_sidebar_collapsed_changed', { detail: { collapsed: next } }));
      return next;
    });
  };

  // Keyboard shortcut Ctrl+B / Cmd+B for collapsing sidebar
  useEffect(() => {
    const handleKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        const tag = e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return;
        e.preventDefault();
        toggleCollapse();
      }
    };
    const handleCustomToggle = () => toggleCollapse();

    window.addEventListener('keydown', handleKey);
    window.addEventListener('seyal_toggle_sidebar_collapse', handleCustomToggle);

    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('seyal_toggle_sidebar_collapse', handleCustomToggle);
    };
  }, []);

  // Live Counter Badges (To-Do pending, Habits incomplete today)
  const [counts, setCounts] = useState({ todos: 0, habits: 0 });

  const updateCounts = () => {
    try {
      let uncompletedTodos = 0;
      if (workspaceType === 'personal') {
        const rawTodos = localStorage.getItem('todos');
        if (rawTodos) {
          const list = JSON.parse(rawTodos);
          if (Array.isArray(list)) {
            uncompletedTodos = list.filter((t) => !t.completed).length;
          }
        }
      } else {
        const tid = activeTeamId || localStorage.getItem('seyal_active_team_id');
        const rawTeamTasks = tid ? localStorage.getItem(`seyal_team_tasks_${tid}`) : null;
        if (rawTeamTasks) {
          const list = JSON.parse(rawTeamTasks);
          if (Array.isArray(list)) {
            uncompletedTodos = list.filter((t) => t.status !== 'done').length;
          }
        }
      }

      let pendingHabits = 0;
      const rawHabits = localStorage.getItem('habits');
      if (rawHabits) {
        const habitsList = JSON.parse(rawHabits);
        if (Array.isArray(habitsList)) {
          const todayStr = new Date().toISOString().split('T')[0];
          pendingHabits = habitsList.filter((h) => !(h.completedDates || []).includes(todayStr)).length;
        }
      }

      setCounts({ todos: uncompletedTodos, habits: pendingHabits });
    } catch (e) {
      // ignore
    }
  };

  useEffect(() => {
    updateCounts();
    window.addEventListener('seyal_todos_updated', updateCounts);
    window.addEventListener('seyal_habits_updated', updateCounts);
    window.addEventListener('seyal_team_tasks_updated', updateCounts);
    return () => {
      window.removeEventListener('seyal_todos_updated', updateCounts);
      window.removeEventListener('seyal_habits_updated', updateCounts);
      window.removeEventListener('seyal_team_tasks_updated', updateCounts);
    };
  }, [workspaceType, activeTeamId]);

  useEffect(() => {
    const handleToggle = () => setMobileOpen((prev) => !prev);
    const handleClose = () => setMobileOpen(false);

    window.addEventListener('seyal_toggle_mobile_sidebar', handleToggle);
    window.addEventListener('seyal_close_mobile_sidebar', handleClose);

    return () => {
      window.removeEventListener('seyal_toggle_mobile_sidebar', handleToggle);
      window.removeEventListener('seyal_close_mobile_sidebar', handleClose);
    };
  }, []);

  // Close mobile sidebar on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    navigate('/auth');
  };

  const isSalesOnly = user?.role === 'sales' || user?.email === 'sales@email.com';

  const navItems = isSalesOnly
    ? SALES_NAV
    : workspaceType === 'enterprise'
    ? ENTERPRISE_NAV
    : workspaceType === 'team'
    ? TEAM_NAV
    : PERSONAL_NAV;

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="md:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
          aria-hidden="true"
        />
      )}

      {/* Responsive Sidebar (Fixed Drawer on Mobile, Collapsible Persistent on Desktop) */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-50 md:z-30 flex flex-col h-[100dvh] bg-white dark:bg-zinc-950 border-r border-slate-200 dark:border-zinc-800 select-none transition-all duration-200 ease-in-out ${
          collapsed ? 'md:w-16 p-2.5' : 'w-72 max-w-[85vw] md:w-64 p-4'
        } ${
          mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className={`flex items-center mb-2 px-1 py-1.5 ${collapsed ? 'justify-center' : 'justify-between'}`}>
          <div
            className="flex items-center gap-3 cursor-pointer group"
            onClick={() => {
              setMobileOpen(false);
              navigate('/dashboard');
            }}
            title="Seyal Productivity"
          >
            <Logo
              size={collapsed ? 30 : 34}
              showText={!collapsed}
              badge={user?.plan || 'FREE'}
              badgeColor={
                user?.plan === 'enterprise'
                  ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800/40'
                  : user?.plan === 'team'
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800/40'
                  : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40'
              }
              subtitle="Productivity Workspace"
            />
          </div>

          {/* Desktop Collapse Toggle Button */}
          {!collapsed && (
            <button
              type="button"
              onClick={toggleCollapse}
              className="hidden md:flex p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              title="Collapse sidebar to icon mode (Ctrl + B)"
            >
              <PanelLeftClose size={16} />
            </button>
          )}

          {/* Close button for Mobile Drawer */}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="md:hidden p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
            title="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        {/* Expand Trigger when collapsed */}
        {collapsed && (
          <div className="hidden md:flex justify-center pb-2">
            <button
              type="button"
              onClick={toggleCollapse}
              className="p-1.5 rounded-xl text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              title="Expand sidebar (Ctrl + B)"
            >
              <PanelLeftOpen size={16} />
            </button>
          </div>
        )}

        {/* Multi-Color Brand Hairline Accent */}
        <div className="h-0.5 w-full bg-gradient-to-r from-red-500 via-green-500 via-amber-400 to-blue-500 opacity-60 rounded-full mb-3" />

        {/* Workspace Switcher */}
        {isSalesOnly ? (
          !collapsed && (
            <div className="mb-2 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              Sales & Revenue
            </div>
          )
        ) : (
          <>
            <WorkspaceSwitcher className="mb-3" collapsed={collapsed} />

            {!collapsed && workspaceType !== 'personal' && (
              <div className="mb-3 px-1">
                <button
                  onClick={() => {
                    switchWorkspace('personal');
                    setMobileOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 border border-indigo-200/60 dark:border-indigo-800/40 transition cursor-pointer"
                  title="Personal tasks, habits, alarms, and notes are kept strictly private to you"
                >
                  <span className="flex items-center gap-1.5">
                    <Lock className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
                    <span>Private Workspace</span>
                  </span>
                  <span className="text-[10px] font-bold opacity-75">Switch →</span>
                </button>
              </div>
            )}
          </>
        )}

        {/* Navigation List */}
        <nav className="flex-1 space-y-1 overflow-y-auto pr-0.5 no-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const count = item.key ? counts[item.key] || 0 : 0;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                title={collapsed ? `${item.label}${count > 0 ? ` (${count})` : ''}` : undefined}
                onClick={(e) => {
                  setMobileOpen(false);
                  if (item.path === '/notes') {
                    e.preventDefault();
                    navigate('/notes');
                    window.dispatchEvent(new CustomEvent('seyal_reset_notes_home'));
                  }
                }}
                className={({ isActive }) =>
                  `flex items-center rounded-xl text-xs font-semibold transition-all group relative ${
                    collapsed
                      ? 'justify-center p-2.5'
                      : 'justify-between px-3.5 py-2.5'
                  } ${
                    isActive
                      ? isSalesOnly
                        ? 'bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-white font-bold'
                        : 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/50 shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100/80 dark:hover:bg-zinc-900/60'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative">
                        <Icon
                          className={`w-4 h-4 transition-transform group-hover:scale-110 shrink-0 ${
                            isActive
                              ? isSalesOnly
                                ? 'text-slate-900 dark:text-white'
                                : 'text-purple-600 dark:text-purple-400'
                              : 'text-slate-400 dark:text-zinc-500 group-hover:text-slate-700 dark:group-hover:text-zinc-300'
                          }`}
                        />
                        {/* Notification Dot in collapsed mode */}
                        {collapsed && count > 0 && (
                          <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-purple-600 ring-2 ring-white dark:ring-zinc-950" />
                        )}
                      </div>
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </div>

                    {/* Live Counter Badge in expanded mode */}
                    {!collapsed && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {count > 0 && (
                          <span
                            className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                              isActive
                                ? 'bg-purple-600 text-white'
                                : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 border border-slate-200/80 dark:border-zinc-700'
                            }`}
                          >
                            {count}
                          </span>
                        )}
                        {isActive && (
                          <div className={`w-1.5 h-1.5 rounded-full ${isSalesOnly ? 'bg-slate-900 dark:bg-white' : 'bg-purple-600 dark:bg-purple-400'}`} />
                        )}
                      </div>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Workspace Plan Tier Card (Consumer Only) */}
        {!isSalesOnly && !collapsed && (
          <div className="pt-2">
            <div
              onClick={() => {
                setMobileOpen(false);
                navigate('/pricing');
              }}
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:border-purple-400 dark:hover:border-purple-500 transition cursor-pointer group shadow-2xs"
              title="Change or explore workspace plans"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Workspace Tier
                </span>
                <span
                  className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded uppercase ${
                    user?.plan === 'enterprise'
                      ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300'
                      : user?.plan === 'team'
                      ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                      : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {user?.plan || 'Free'}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800 dark:text-zinc-200 truncate pr-1">
                  {user?.plan === 'enterprise'
                    ? 'Enterprise Org'
                    : user?.plan === 'team'
                    ? 'Team Workspace'
                    : 'Individual Plan'}
                </span>
                <span className="text-[11px] text-purple-600 dark:text-purple-400 font-semibold group-hover:underline shrink-0">
                  Change →
                </span>
              </div>
            </div>
          </div>
        )}

        {/* User Footer Profile */}
        <div className="pt-2.5 mt-2 border-t border-slate-200 dark:border-zinc-800">
          {collapsed ? (
            <div className="flex flex-col items-center gap-2">
              <img
                src={user?.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${user?.name || 'User'}`}
                alt={user?.name}
                onClick={() => navigate('/profile')}
                className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-zinc-800 object-cover cursor-pointer hover:ring-2 hover:ring-purple-500 transition"
                title={`${user?.name || 'User'} (${user?.email})`}
              />
              <button
                onClick={handleLogout}
                title="Log Out"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 transition cursor-pointer"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-zinc-900/60 border border-slate-200 dark:border-zinc-800">
              <div
                onClick={() => {
                  setMobileOpen(false);
                  navigate('/profile');
                }}
                className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0 mr-2"
              >
                <img
                  src={user?.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${user?.name || 'User'}`}
                  alt={user?.name}
                  className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-zinc-800 object-cover border border-slate-300 dark:border-zinc-700"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 dark:text-zinc-200 truncate">
                    {user?.name || 'Seyal User'}
                  </p>
                  <p className="text-[10px] text-slate-400 dark:text-zinc-500 truncate">
                    {user?.email}
                  </p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                title="Log Out"
                className="p-1.5 rounded-lg text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition cursor-pointer"
              >
                <LogOut size={15} />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
