import React, { useState, useEffect, useRef } from 'react';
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
  CheckCheck,
  Trash2,
  ExternalLink,
  MessageSquare,
  CheckSquare,
  Rocket,
  Megaphone,
  Target,
  X,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { api } from '../../api';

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

  // In-App Notification Center State
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifFilter, setNotifFilter] = useState('all'); // 'all' | 'unread'
  const notifRef = useRef(null);

  // Close notifications modal on click outside or Escape key
  useEffect(() => {
    if (!notifOpen) return;
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifOpen]);

  const fetchNotifications = async () => {
    try {
      const res = await api.getNotifications();
      if (res && res.success) {
        setNotifications(res.data || []);
        setUnreadCount(res.unreadCount || 0);
      }
    } catch (e) {}
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 25000);
    return () => clearInterval(interval);
  }, []);

  const handleMarkAsRead = async (id, link) => {
    try {
      await api.markNotificationAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, read: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      if (link) {
        setNotifOpen(false);
        navigate(link);
      }
    } catch (e) {}
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (e) {}
  };

  const handleClearAllNotifs = async () => {
    try {
      await api.clearAllNotifications();
      setNotifications([]);
      setUnreadCount(0);
    } catch (e) {}
  };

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
          className={`hidden sm:flex p-2 rounded-xl border transition cursor-pointer group ${
            soundEnabled
              ? 'bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800/80 border-slate-200 dark:border-zinc-800 text-sky-500 dark:text-sky-400'
              : 'bg-transparent border-transparent text-slate-400 dark:text-zinc-600'
          }`}
        >
          {soundEnabled ? (
            <Volume2 size={15} className="group-hover:scale-110 transition text-sky-500 dark:text-sky-400" />
          ) : (
            <VolumeX size={15} className="group-hover:scale-110 transition" />
          )}
        </button>

        {/* Keyboard Shortcuts Trigger (Desktop only) */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('seyal_open_shortcuts'))}
          title="Keyboard Shortcuts & Help (?)"
          className="hidden md:flex p-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800/80 border border-slate-200 dark:border-zinc-800 text-emerald-500 dark:text-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-300 transition cursor-pointer group"
        >
          <HelpCircle size={15} className="group-hover:scale-110 transition text-emerald-500 dark:text-emerald-400" />
        </button>

        {/* In-App Notification Center Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              if (!notifOpen) fetchNotifications();
            }}
            title="Notifications Inbox"
            className={`relative p-2 rounded-xl border transition cursor-pointer group ${
              notifOpen
                ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400'
                : 'bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800/80 border-slate-200 dark:border-zinc-800 text-purple-500 dark:text-purple-400'
            }`}
          >
            <Bell size={15} className="group-hover:scale-110 transition text-purple-500 dark:text-purple-400" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white font-mono text-[10px] font-black flex items-center justify-center shadow-xs animate-pulse">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Dropdown Panel */}
          {notifOpen && (
            <div className="absolute right-0 mt-2 z-50 w-[calc(100vw-2rem)] max-w-sm sm:w-96 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-2xl p-4 space-y-3 animate-in fade-in duration-150">
                {/* Header */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
                  <div className="flex items-center gap-2">
                    <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                      Notifications Inbox
                    </h4>
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50">
                        {unreadCount} unread
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        title="Mark all as read"
                        className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500 hover:text-indigo-600 dark:text-zinc-400 transition text-[11px] font-semibold flex items-center gap-1"
                      >
                        <CheckCheck size={13} />
                        <span className="hidden sm:inline">Mark read</span>
                      </button>
                    )}
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearAllNotifs}
                        title="Clear all notifications"
                        className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-rose-600 transition"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Filter Pills */}
                <div className="flex items-center gap-1 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setNotifFilter('all')}
                    className={`px-2.5 py-1 rounded-lg transition ${
                      notifFilter === 'all'
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-zinc-900'
                        : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    All ({notifications.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifFilter('unread')}
                    className={`px-2.5 py-1 rounded-lg transition ${
                      notifFilter === 'unread'
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-zinc-900'
                        : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    Unread ({unreadCount})
                  </button>
                </div>

                {/* Notifications List */}
                <div className="max-h-[360px] overflow-y-auto space-y-2 pr-1">
                  {notifications
                    .filter((n) => (notifFilter === 'unread' ? !n.read : true))
                    .length === 0 ? (
                    <div className="py-8 text-center space-y-1">
                      <p className="text-2xl">🎉</p>
                      <p className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                        All caught up!
                      </p>
                      <p className="text-[11px] text-slate-400">
                        No {notifFilter === 'unread' ? 'unread' : 'new'} notifications
                      </p>
                    </div>
                  ) : (
                    notifications
                      .filter((n) => (notifFilter === 'unread' ? !n.read : true))
                      .map((item) => (
                        <div
                          key={item._id}
                          onClick={() => handleMarkAsRead(item._id, item.link)}
                          className={`p-3 rounded-2xl border transition cursor-pointer flex items-start gap-2.5 ${
                            !item.read
                              ? 'bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-900/40'
                              : 'bg-slate-50/70 dark:bg-zinc-800/40 border-slate-100 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-800/70'
                          }`}
                        >
                          <div className="w-8 h-8 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 font-bold text-xs shadow-2xs mt-0.5">
                            {item.type === 'task_assigned' && <CheckSquare size={14} />}
                            {item.type === 'task_comment' && <MessageSquare size={14} />}
                            {item.type === 'task_unblocked' && <Rocket size={14} />}
                            {item.type === 'announcement' && <Megaphone size={14} />}
                            {item.type === 'milestone_completed' && <Target size={14} />}
                            {(!item.type || item.type === 'system') && <Bell size={14} />}
                          </div>

                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <h5 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                                {item.title}
                              </h5>
                              {!item.read && (
                                <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0" />
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                              {item.message}
                            </p>
                            <span className="text-[10px] text-slate-400 block pt-0.5 font-medium">
                              {new Date(item.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>
          )}
        </div>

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
