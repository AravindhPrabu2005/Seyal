import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Bell,
  Search,
  HelpCircle,
  Mic,
  Menu,
  ChevronRight,
  PanelLeft,
  Lock,
  Users,
  Building2,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';

const PATH_SECTIONS = {
  '/dashboard': { label: 'Dashboard', path: '/dashboard' },
  '/calendar': { label: 'Calendar', path: '/calendar' },
  '/notes': { label: 'Notes', path: '/notes' },
  '/reminders': { label: 'Reminders', path: '/reminders' },
  '/alarms': { label: 'Alarms', path: '/alarms' },
  '/todos': { label: 'To-Do', path: '/todos' },
  '/habits': { label: 'Habit Tracker', path: '/habits' },
  '/focus': { label: 'Focus Timer', path: '/focus' },
  '/analytics': { label: 'Analytics', path: '/analytics' },
  '/profile': { label: 'Profile', path: '/profile' },
  '/pricing': { label: 'Plans & Pricing', path: '/pricing' },
  '/team/dashboard': { label: 'Team Dashboard', path: '/team/dashboard' },
  '/team/members': { label: 'Members', path: '/team/members' },
  '/team/calendar': { label: 'Team Calendar', path: '/team/calendar' },
  '/team/analytics': { label: 'Team Analytics', path: '/team/analytics' },
  '/team/create': { label: 'Create Team', path: '/team/create' },
  '/enterprise/dashboard': { label: 'Organization Hub', path: '/enterprise/dashboard' },
};

export const Topbar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const { soundEnabled, setSoundEnabled, requestBrowserPermission } = useNotification();
  const { user } = useAuth();
  const { workspaceType, activeTeam, activeOrg } = useWorkspace();

  const [currentTime, setCurrentTime] = useState(new Date());
  const [isZenMode, setIsZenMode] = useState(false);

  // Clock in subtitle
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleZenChange = (e) => {
      setIsZenMode(e.detail?.active ?? false);
    };
    window.addEventListener('seyal_zen_mode_changed', handleZenChange);
    return () => window.removeEventListener('seyal_zen_mode_changed', handleZenChange);
  }, []);

  if (isZenMode) return null;

  // Determine Interactive Breadcrumb Trail
  const currentSection = PATH_SECTIONS[location.pathname] || {
    label: location.pathname.replace('/', '').replace(/-/g, ' ').toUpperCase() || 'Workspace',
    path: location.pathname,
  };

  const workspaceLabel =
    workspaceType === 'enterprise'
      ? activeOrg?.name || 'Organization'
      : workspaceType === 'team'
      ? activeTeam?.name || 'Team Workspace'
      : 'Personal Space';

  const WorkspaceIcon =
    workspaceType === 'enterprise'
      ? Building2
      : workspaceType === 'team'
      ? Users
      : Lock;

  return (
    <header className="h-14 sm:h-16 px-3 sm:px-6 md:px-8 border-b border-slate-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md flex items-center justify-between sticky top-0 z-20 transition-colors">
      {/* Interactive Breadcrumb Path & Sidebar Toggles */}
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 pr-1">
        {/* Mobile Hamburger Drawer Trigger */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('seyal_toggle_mobile_sidebar'))}
          className="md:hidden p-1.5 -ml-1 rounded-xl text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition shrink-0"
          title="Open Navigation Menu"
        >
          <Menu size={18} />
        </button>

        {/* Desktop Sidebar Toggle Icon */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('seyal_toggle_sidebar_collapse'))}
          className="hidden md:flex p-1.5 rounded-lg text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition shrink-0 cursor-pointer"
          title="Toggle Sidebar (Ctrl + B)"
        >
          <PanelLeft size={16} />
        </button>

        {/* Breadcrumb Path */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 min-w-0 text-xs sm:text-sm">
          {/* Workspace Root Node */}
          <button
            type="button"
            onClick={() => {
              if (workspaceType === 'enterprise') navigate('/enterprise/dashboard');
              else if (workspaceType === 'team') navigate('/team/dashboard');
              else navigate('/dashboard');
            }}
            className="flex items-center gap-1.5 font-bold text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white transition px-1.5 py-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-zinc-800 truncate cursor-pointer max-w-[110px] sm:max-w-[160px]"
            title={`Workspace: ${workspaceLabel}`}
          >
            <WorkspaceIcon size={12} className="text-purple-600 dark:text-purple-400 shrink-0" />
            <span className="truncate">{workspaceLabel}</span>
          </button>

          <ChevronRight size={12} className="text-slate-300 dark:text-zinc-700 shrink-0" />

          {/* Active Section Node */}
          <span className="font-extrabold text-slate-900 dark:text-white truncate px-1.5 py-0.5 rounded-md bg-slate-100/70 dark:bg-zinc-800/60 border border-slate-200/60 dark:border-zinc-700/60 text-xs sm:text-sm">
            {currentSection.label}
          </span>
        </nav>
      </div>

      {/* Prominent Global Workspace Search Bar */}
      <div className="hidden sm:flex flex-1 max-w-xs md:max-w-md lg:max-w-lg mx-3 md:mx-6 min-w-0">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('seyal_open_global_search'))}
          title="Global Search across workspace (Ctrl+K / ⌘K)"
          className="w-full flex items-center justify-between h-9 md:h-10 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200/70 dark:bg-zinc-900 dark:hover:bg-zinc-800/90 border border-slate-200/90 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 text-xs md:text-sm font-medium transition cursor-pointer shadow-2xs group hover:border-purple-300 dark:hover:border-purple-750"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Search size={16} className="text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform shrink-0" />
            <span className="truncate">Search notes, tasks, events, habits...</span>
          </div>
          <div className="flex items-center gap-1 shrink-0 ml-2">
            <kbd className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-bold bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700/80 rounded text-slate-400 dark:text-zinc-400 shadow-2xs">
              Ctrl K
            </kbd>
          </div>
        </button>
      </div>

      {/* Action Controls */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {/* Mobile-Only Search Trigger */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('seyal_open_global_search'))}
          title="Global Search"
          className="sm:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 transition"
        >
          <Search size={16} className="text-purple-600 dark:text-purple-400" />
        </button>

        {/* 1-Click Clean Light / Dark Mode Toggle */}
        <button
          onClick={toggleTheme}
          title={isDark ? 'Switch to Clean White Light Mode' : 'Switch to Dark Mode'}
          className="p-1.5 sm:p-2 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
        >
          {isDark ? (
            <Sun size={15} className="text-amber-400" />
          ) : (
            <Moon size={15} className="text-indigo-600" />
          )}
        </button>

        {/* Voice Quick-Capture Trigger */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('seyal_open_voice_capture'))}
          title="Voice Quick-Capture & Audio Memo"
          className="p-1.5 sm:p-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800/80 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer group"
        >
          <Mic size={15} className="group-hover:scale-110 transition text-rose-500" />
        </button>

        {/* Sound toggle */}
        <button
          onClick={() => setSoundEnabled(!soundEnabled)}
          title={soundEnabled ? 'Mute Audio Chimes' : 'Enable Audio Chimes'}
          className={`hidden sm:flex p-2 rounded-xl border transition cursor-pointer ${
            soundEnabled
              ? 'bg-slate-100 dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-indigo-600 dark:text-indigo-400'
              : 'bg-transparent border-transparent text-slate-400 dark:text-zinc-600'
          }`}
        >
          {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>

        {/* Keyboard Shortcuts Trigger (Desktop only) */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('seyal_open_shortcuts'))}
          title="Keyboard Shortcuts (?)"
          className="hidden md:flex p-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800/80 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
        >
          <HelpCircle size={15} />
        </button>

        {/* Push Notification permission */}
        <button
          onClick={requestBrowserPermission}
          title="Enable Notifications"
          className="hidden md:flex p-2 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
        >
          <Bell size={15} />
        </button>

        {/* Profile Avatar */}
        <div
          onClick={() => navigate('/profile')}
          className="cursor-pointer ml-0.5 sm:ml-1 flex items-center gap-1.5 p-0.5 sm:p-1 sm:pr-2.5 rounded-full bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:border-slate-400 dark:hover:border-zinc-600 transition"
        >
          <img
            src={user?.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${user?.name || 'User'}`}
            alt={user?.name}
            className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-slate-200 dark:bg-zinc-800 object-cover"
          />
          <span className="hidden sm:inline text-xs font-bold text-slate-800 dark:text-zinc-200">
            {user?.name?.split(' ')[0] || 'User'}
          </span>
        </div>
      </div>
    </header>
  );
};
