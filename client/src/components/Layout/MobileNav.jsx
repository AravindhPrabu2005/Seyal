import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CheckSquare,
  Flame,
  Timer,
  Menu,
  X,
  Calendar,
  FileText,
  Bell,
  AlarmClock,
  BarChart3,
  Settings,
  Users,
  Building2,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { WorkspaceSwitcher } from '../Teams/WorkspaceSwitcher';
import { Logo } from '../Common/Logo';

export const MobileNav = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const { workspaceType } = useWorkspace();

  const PRIMARY_NAV = [
    { path: '/dashboard', label: 'Home', icon: LayoutDashboard },
    { path: '/todos', label: 'To-Do', icon: CheckSquare },
    { path: '/notes', label: 'Notes', icon: FileText },
    { path: '/habits', label: 'Habits', icon: Flame },
  ];

  const SECONDARY_NAV = [
    { path: '/focus', label: 'Focus Timer', icon: Timer },
    { path: '/calendar', label: 'Calendar', icon: Calendar },
    { path: '/reminders', label: 'Reminders', icon: Bell },
    { path: '/alarms', label: 'Alarms', icon: AlarmClock },
    { path: '/analytics', label: 'Analytics', icon: BarChart3 },
    { path: '/profile', label: 'Settings', icon: Settings },
  ];

  return (
    <>
      {/* Bottom Sticky Nav for Mobile */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-zinc-950/95 border-t border-slate-200 dark:border-zinc-800 backdrop-blur-xl px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] flex items-center justify-around shadow-lg">
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={(e) => {
                if (item.path === '/notes') {
                  e.preventDefault();
                  navigate('/notes');
                  window.dispatchEvent(new CustomEvent('seyal_reset_notes_home'));
                }
              }}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-3 rounded-xl transition ${
                  isActive
                    ? 'text-indigo-600 dark:text-indigo-400 font-bold'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`
              }
            >
              <Icon size={19} />
              <span className="text-[10px] mt-0.5">{item.label}</span>
            </NavLink>
          );
        })}
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition ${
            menuOpen
              ? 'text-indigo-600 dark:text-indigo-400'
              : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
          }`}
        >
          {menuOpen ? <X size={19} /> : <Menu size={19} />}
          <span className="text-[10px] mt-0.5">More</span>
        </button>
      </div>

      {/* Drawer Menu for other modules */}
      {menuOpen && (
        <div
          onClick={() => setMenuOpen(false)}
          className="md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex flex-col justify-end p-3 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 mb-[calc(4.25rem+env(safe-area-inset-bottom,0px))] shadow-2xl space-y-3 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
              <Logo size={24} showText={true} textClassName="text-sm" />
              <button
                onClick={() => setMenuOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white text-xs p-1"
              >
                ✕ Close
              </button>
            </div>

            <div className="mb-2">
              <WorkspaceSwitcher />
            </div>

            {workspaceType !== 'personal' && (
              <div className="pt-1">
                <p className="text-[11px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider mb-1.5">
                  {workspaceType === 'enterprise' ? 'Enterprise Workspace' : 'Team Workspace'}
                </p>
                <div className="grid grid-cols-2 gap-2 mb-3">
                  {workspaceType === 'enterprise' ? (
                    <NavLink
                      to="/enterprise/dashboard"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 p-2.5 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 text-xs font-semibold"
                    >
                      <Building2 size={15} />
                      <span>Org Hub</span>
                    </NavLink>
                  ) : (
                    <NavLink
                      to="/team/dashboard"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 p-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold"
                    >
                      <LayoutDashboard size={15} />
                      <span>Team Hub</span>
                    </NavLink>
                  )}
                  <NavLink
                    to="/team/tasks"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 p-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold"
                  >
                    <CheckSquare size={15} />
                    <span>Team Tasks</span>
                  </NavLink>
                  <NavLink
                    to="/team/members"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 p-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold"
                  >
                    <Users size={15} />
                    <span>Members</span>
                  </NavLink>
                  <NavLink
                    to="/team/calendar"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 p-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold"
                  >
                    <Calendar size={15} />
                    <span>Team Cal</span>
                  </NavLink>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              {SECONDARY_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 p-3 rounded-xl border text-xs font-semibold transition ${
                        isActive
                          ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800/40 text-indigo-700 dark:text-indigo-300'
                          : 'bg-slate-50 dark:bg-zinc-800/50 border-slate-200 dark:border-zinc-700/50 text-slate-700 dark:text-zinc-300'
                      }`
                    }
                  >
                    <Icon size={16} className="text-indigo-600 dark:text-indigo-400" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
