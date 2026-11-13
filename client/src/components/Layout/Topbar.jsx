import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Bell,
  Search,
  Timer,
  Play,
  Pause,
  RotateCcw,
  X,
  Flag,
  Hourglass,
  Plus,
  Minus,
  Sparkles,
  HelpCircle,
  Mic,
  Menu,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { sounds } from '../../utils/audio';

const TITLES = {
  '/dashboard': 'Dashboard Overview',
  '/calendar': 'Calendar & Events',
  '/notes': 'Notes & Documents',
  '/reminders': 'Reminders',
  '/alarms': 'Alarms & Chimes',
  '/todos': 'To-Do',
  '/habits': 'Habit Tracker',
  '/focus': 'Focus Timer',
  '/analytics': 'Productivity Analytics',
  '/profile': 'Profile & Settings',
  '/team/dashboard': 'Team Dashboard',
  '/team/tasks': 'Project Kanban',
  '/team/members': 'Team Members & Roles',
  '/team/calendar': 'Shared Team Calendar',
  '/team/analytics': 'Team Productivity Analytics',
  '/team/create': 'Create Team Workspace',
  '/enterprise/dashboard': 'Organization Hub',
};

const TIMER_PRESETS = [
  { label: '5m', sec: 5 * 60, title: 'Quick Break' },
  { label: '10m', sec: 10 * 60, title: 'Short Sprint' },
  { label: '15m', sec: 15 * 60, title: 'Coffee / Review' },
  { label: '25m', sec: 25 * 60, title: 'Pomodoro Focus' },
  { label: '45m', sec: 45 * 60, title: 'Deep Work' },
  { label: '60m', sec: 60 * 60, title: 'Power Session' },
];

export const Topbar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const { soundEnabled, setSoundEnabled, requestBrowserPermission, toast, sendBrowserNotification } = useNotification();
  const { user } = useAuth();
  const { workspaceType, activeTeam, activeOrg } = useWorkspace();

  const [currentTime, setCurrentTime] = useState(new Date());

  // Quick Popover Active Tab: 'timer' | 'stopwatch'
  const [activeTab, setActiveTab] = useState('timer');
  const [showPopover, setShowPopover] = useState(false);

  // --- COUNTDOWN TIMER STATE ---
  const [timerDuration, setTimerDuration] = useState(25 * 60); // default 25 min
  const [timerRemaining, setTimerRemaining] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    let interval = null;
    if (timerRunning) {
      interval = setInterval(() => {
        setTimerRemaining((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            setTimerRunning(false);
            if (soundEnabled) sounds.playBell();
            toast('Countdown Timer Complete! ⏰ Great work staying focused.', 'success');
            sendBrowserNotification('Timer Finished', {
              body: 'Your countdown timer has completed!',
            });
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [timerRunning, soundEnabled, toast, sendBrowserNotification]);

  const formatCountdown = (totalSec) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad = (n) => String(n).padStart(2, '0');
    if (hrs > 0) {
      return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
    }
    return `${pad(mins)}:${pad(secs)}`;
  };

  const handleSelectPreset = (sec) => {
    setTimerDuration(sec);
    setTimerRemaining(sec);
    setTimerRunning(false);
  };

  const handleAdjustTimer = (deltaSec) => {
    setTimerRemaining((prev) => {
      const updated = Math.max(60, prev + deltaSec);
      setTimerDuration(updated);
      return updated;
    });
  };

  // --- PRECISION STOPWATCH STATE ---
  const [swTime, setSwTime] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [swLaps, setSwLaps] = useState([]);
  const swStartTimeRef = useRef(0);
  const swRafRef = useRef(null);

  useEffect(() => {
    if (swRunning) {
      swStartTimeRef.current = performance.now() - swTime;
      const loop = () => {
        setSwTime(performance.now() - swStartTimeRef.current);
        swRafRef.current = requestAnimationFrame(loop);
      };
      swRafRef.current = requestAnimationFrame(loop);
    } else {
      if (swRafRef.current) cancelAnimationFrame(swRafRef.current);
    }
    return () => {
      if (swRafRef.current) cancelAnimationFrame(swRafRef.current);
    };
  }, [swRunning]);

  const formatSw = (ms) => {
    const totalSec = Math.floor(ms / 1000);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const centis = Math.floor((ms % 1000) / 10);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(mins)}:${pad(secs)}.${pad(centis)}`;
  };

  // Clock in title
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  let pageTitle = TITLES[location.pathname] || 'Seyal';
  if (location.pathname === '/todos') {
    pageTitle = workspaceType === 'team' || workspaceType === 'enterprise'
      ? `${activeTeam?.name || 'Team'} Work & Tasks`
      : 'Personal To-Do';
  }

  return (
    <header className="h-14 sm:h-16 px-3 sm:px-6 md:px-8 border-b border-slate-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md flex items-center justify-between sticky top-0 z-20 transition-colors">
      {/* Title & Mobile Hamburger Toggle */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 pr-1">
        {/* Mobile Hamburger Drawer Trigger */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('seyal_toggle_mobile_sidebar'))}
          className="md:hidden p-1.5 -ml-1 rounded-xl text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition shrink-0"
          title="Open Navigation Menu"
        >
          <Menu size={20} />
        </button>

        <div className="min-w-0">
          <h1 className="text-sm sm:text-base md:text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-1.5 sm:gap-2 truncate">
            <span className="truncate max-w-[120px] sm:max-w-[200px] md:max-w-none">{pageTitle}</span>
            {workspaceType === 'enterprise' ? (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 shrink-0">
                🏢 {activeOrg?.name || 'Org'}
              </span>
            ) : workspaceType === 'team' ? (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 shrink-0">
                👥 {activeTeam?.name || 'Team'}
              </span>
            ) : null}
          </h1>
          <p className="hidden md:block text-[11px] text-slate-500 dark:text-zinc-400 font-medium">
            {currentTime.toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })}{' '}
            •{' '}
            <span className="font-mono text-slate-700 dark:text-zinc-300 font-semibold">
              {currentTime.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
          </p>
        </div>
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

        {/* Quick Timer & Stopwatch Trigger Button */}
        <button
          type="button"
          onClick={() => setShowPopover((prev) => !prev)}
          title="Open Quick Countdown Timer & Precision Stopwatch"
          className={`flex items-center gap-1.5 p-1.5 sm:px-3 sm:py-1.5 rounded-xl border transition text-xs font-semibold cursor-pointer ${
            timerRunning
              ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 animate-pulse'
              : swRunning
              ? 'bg-purple-50 dark:bg-purple-950/60 border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300 animate-pulse'
              : 'bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800/80 border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-200'
          }`}
        >
          {timerRunning ? (
            <>
              <Hourglass size={14} className="text-amber-600 dark:text-amber-400 animate-spin" />
              <span className="font-mono font-bold">{formatCountdown(timerRemaining)}</span>
            </>
          ) : swRunning ? (
            <>
              <Timer size={14} className="text-purple-600 dark:text-purple-400" />
              <span className="font-mono font-bold">{formatSw(swTime)}</span>
            </>
          ) : (
            <>
              <Timer size={14} className="text-indigo-600 dark:text-indigo-400" />
              <span className="hidden sm:inline">Timer</span>
            </>
          )}
        </button>

        {/* 1-Click Clean Light / Dark Mode Toggle */}
        <button
          onClick={toggleTheme}
          title={isDark ? 'Switch to Clean White Light Mode' : 'Switch to Dark Mode'}
          className="p-1.5 sm:p-2 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition flex items-center gap-1.5 text-xs font-semibold"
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

        {/* Sound toggle (Hidden on small mobile screens to keep Topbar uncluttered) */}
        <button
          onClick={() => setSoundEnabled(!soundEnabled)}
          title={soundEnabled ? 'Mute Audio Chimes' : 'Enable Audio Chimes'}
          className={`hidden sm:flex p-2 rounded-xl border transition ${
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

        {/* Push Notification permission (Tablet & Desktop) */}
        <button
          onClick={requestBrowserPermission}
          title="Enable Notifications"
          className="hidden md:flex p-2 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition"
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

      {/* Floating Quick Timer & Stopwatch Popover */}
      {showPopover && (
        <div className="absolute top-18 right-4 sm:right-8 z-50 w-84 max-w-[calc(100vw-2rem)] bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-2xl p-5 space-y-4 animate-in zoom-in-95 duration-150">
          {/* Header & Mode Switcher */}
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-3">
            <div className="p-0.5 rounded-xl bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center gap-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveTab('timer')}
                className={`px-3 py-1 rounded-lg transition flex items-center gap-1.5 ${
                  activeTab === 'timer'
                    ? 'bg-white dark:bg-zinc-700 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                <Hourglass size={13} />
                <span>Timer</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('stopwatch')}
                className={`px-3 py-1 rounded-lg transition flex items-center gap-1.5 ${
                  activeTab === 'stopwatch'
                    ? 'bg-white dark:bg-zinc-700 text-purple-600 dark:text-purple-400 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                <Timer size={13} />
                <span>Stopwatch</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowPopover(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
            >
              <X size={15} />
            </button>
          </div>

          {/* TAB 1: COUNTDOWN TIMER */}
          {activeTab === 'timer' && (
            <div className="space-y-4 animate-fadeIn">
              {/* Timer Digits */}
              <div className="text-center py-2">
                <div className="font-mono text-4xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
                  {formatCountdown(timerRemaining)}
                </div>
                {/* Progress bar */}
                <div className="w-full bg-slate-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden mt-3">
                  <div
                    className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                    style={{
                      width: `${timerDuration > 0 ? (timerRemaining / timerDuration) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>

              {/* Presets */}
              <div className="grid grid-cols-3 gap-1.5">
                {TIMER_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleSelectPreset(preset.sec)}
                    className={`py-1.5 px-2 rounded-xl text-xs font-bold transition border ${
                      timerDuration === preset.sec && !timerRunning
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 shadow-2xs'
                        : 'bg-slate-50 hover:bg-slate-100 dark:bg-zinc-800 dark:hover:bg-zinc-700 border-slate-200/80 dark:border-zinc-700 text-slate-700 dark:text-zinc-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Adjust buttons */}
              <div className="flex items-center justify-center gap-2 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => handleAdjustTimer(-60)}
                  disabled={timerRunning || timerRemaining <= 60}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-200 disabled:opacity-40"
                >
                  -1 min
                </button>
                <button
                  type="button"
                  onClick={() => handleAdjustTimer(60)}
                  disabled={timerRunning}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-200 disabled:opacity-40"
                >
                  +1 min
                </button>
                <button
                  type="button"
                  onClick={() => handleAdjustTimer(300)}
                  disabled={timerRunning}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-200 disabled:opacity-40"
                >
                  +5 min
                </button>
              </div>

              {/* Primary Controls */}
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerRemaining(timerDuration);
                  }}
                  className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-200 transition"
                  title="Reset Timer"
                >
                  <RotateCcw size={15} />
                </button>

                <button
                  type="button"
                  onClick={() => setTimerRunning((prev) => !prev)}
                  className={`px-6 py-2.5 rounded-xl font-bold text-xs text-white transition flex items-center gap-1.5 shadow-sm ${
                    timerRunning
                      ? 'bg-amber-500 hover:bg-amber-600'
                      : 'bg-indigo-600 hover:bg-indigo-500'
                  }`}
                >
                  {timerRunning ? <Pause size={14} /> : <Play size={14} fill="white" />}
                  <span>{timerRunning ? 'Pause' : timerRemaining < timerDuration ? 'Resume' : 'Start Timer'}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: PRECISION STOPWATCH */}
          {activeTab === 'stopwatch' && (
            <div className="space-y-4 animate-fadeIn">
              {/* Time digits */}
              <div className="text-center py-2">
                <div className="font-mono text-4xl font-black text-slate-900 dark:text-white tracking-tight">
                  {formatSw(swTime)}
                </div>
                <p className="text-[10px] text-slate-400 mt-1">Hours : Minutes : Seconds . Centiseconds</p>
              </div>

              {/* Controls */}
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSwRunning(false);
                    setSwTime(0);
                    setSwLaps([]);
                  }}
                  className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-200 transition"
                  title="Reset Stopwatch"
                >
                  <RotateCcw size={15} />
                </button>

                <button
                  type="button"
                  onClick={() => setSwRunning((prev) => !prev)}
                  className={`px-5 py-2.5 rounded-xl font-bold text-xs text-white transition flex items-center gap-1.5 shadow-sm ${
                    swRunning
                      ? 'bg-amber-500 hover:bg-amber-600'
                      : 'bg-purple-600 hover:bg-purple-500'
                  }`}
                >
                  {swRunning ? <Pause size={14} /> : <Play size={14} fill="white" />}
                  <span>{swRunning ? 'Pause' : swTime > 0 ? 'Resume' : 'Start'}</span>
                </button>

                <button
                  type="button"
                  disabled={!swRunning}
                  onClick={() => {
                    const prev = swLaps.length > 0 ? swLaps[0].total : 0;
                    setSwLaps([{ id: Date.now(), num: swLaps.length + 1, diff: swTime - prev, total: swTime }, ...swLaps]);
                  }}
                  className="p-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/60 dark:hover:bg-purple-900/60 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800 transition disabled:opacity-40"
                  title="Record Lap"
                >
                  <Flag size={15} />
                </button>
              </div>

              {/* Laps List */}
              {swLaps.length > 0 && (
                <div className="max-h-28 overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800/80 text-[11px] border-t border-slate-100 dark:border-zinc-800 pt-2">
                  {swLaps.slice(0, 4).map((l, lIdx) => (
                    <div key={l?.id || lIdx} className="py-1 px-1.5 flex justify-between">
                      <span className="font-semibold text-slate-500">Lap #{l.num}</span>
                      <span className="font-mono text-purple-600 dark:text-purple-400 font-bold">+{formatSw(l.diff)}</span>
                      <span className="font-mono text-slate-400">{formatSw(l.total)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Bottom link to Full Focus Hub */}
          <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 text-center">
            <button
              type="button"
              onClick={() => {
                setShowPopover(false);
                navigate('/focus');
              }}
              className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold hover:underline flex items-center justify-center gap-1 mx-auto"
            >
              <Sparkles size={13} />
              <span>Open Full Focus Hub & Audio Ambience →</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
