import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
  CloudRain,
  Radio,
  Clock,
  CheckCircle2,
  Timer,
  Flag,
  Sparkles,
  Zap,
  Copy,
  Check,
  Flame,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { api } from '../../api';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

export const FocusTimerPage = () => {
  const { toast } = useNotification();
  const location = useLocation();
  const navigate = useNavigate();

  // Mode: 'pomodoro' | 'stopwatch'
  const [activeTab, setActiveTab] = useState(() => {
    const params = new URLSearchParams(location.search);
    return params.get('tab') === 'stopwatch' || params.get('mode') === 'stopwatch'
      ? 'stopwatch'
      : 'pomodoro';
  });

  // Connected Task from Kanban (Connected App Bridge)
  const [linkedTaskId, setLinkedTaskId] = useState(null);
  const [linkedTaskTitle, setLinkedTaskTitle] = useState('');
  const [linkedTeamId, setLinkedTeamId] = useState(null);
  const [taskCompleted, setTaskCompleted] = useState(false);

  // Sync tab & linked task with URL query parameter
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const modeParam = params.get('tab') || params.get('mode');
    if (modeParam === 'stopwatch' && activeTab !== 'stopwatch') {
      setActiveTab('stopwatch');
    } else if (modeParam === 'pomodoro' && activeTab !== 'pomodoro') {
      setActiveTab('pomodoro');
    }

    const tid = params.get('taskId');
    const ttitle = params.get('taskTitle');
    const tTeam = params.get('teamId');
    if (tTeam) setLinkedTeamId(tTeam);

    if (tid && ttitle) {
      setLinkedTaskId(tid);
      const decoded = decodeURIComponent(ttitle);
      setLinkedTaskTitle(decoded);
      setSessionTag(decoded.slice(0, 30));
    }
  }, [location.search]);

  // ==========================================
  // POMODORO TIMER STATE
  // ==========================================
  const [mode, setMode] = useState('work');
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [ambientSound, setAmbientSound] = useState('none');
  const [sessionTag, setSessionTag] = useState('Deep Work');
  const [sessions, setSessions] = useState([]);
  const timerRef = useRef(null);

  useEffect(() => {
    let mins = 25;
    if (mode === 'shortBreak') mins = 5;
    if (mode === 'longBreak') mins = 15;
    setDurationMinutes(mins);
    setTimeLeft(mins * 60);
    setIsRunning(false);
    sounds.stopAmbient();
    setAmbientSound('none');
  }, [mode]);

  useEffect(() => {
    api
      .getFocusSessions()
      .then((res) => {
        setSessions(res.data || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            handleSessionComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [isRunning]);

  const handleSessionComplete = async () => {
    setIsRunning(false);
    sounds.stopAmbient();
    sounds.playBell(0.8);

    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 },
    });

    toast(
      mode === 'work'
        ? 'Great focus! Work session complete. Time for a break! 🎉'
        : 'Break over! Ready to get back into flow?',
      'success',
      6000
    );

    try {
      const res = await api.logFocusSession({
        type: mode,
        durationMinutes,
        tag: sessionTag,
        taskId: linkedTaskId || null,
        taskTitle: linkedTaskTitle || null,
      });
      setSessions((prev) => [res.data, ...prev]);

      // If connected to a Kanban task, log minutes to the task directly!
      if (linkedTaskId && mode === 'work') {
        try {
          if (linkedTeamId) {
            await api.logTeamTaskFocusTime(linkedTeamId, linkedTaskId, durationMinutes);
            window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
            toast(`Logged ${durationMinutes} mins of deep focus to Team Task "${linkedTaskTitle}"! ⏱️`, 'success');
          } else {
            const todosRes = await api.getTodos();
            const target = (todosRes.data || []).find((t) => t._id === linkedTaskId);
            if (target) {
              const updatedMins = (target.focusMinutes || 0) + durationMinutes;
              await api.updateTodo(linkedTaskId, { focusMinutes: updatedMins, status: 'in_progress' });
              window.dispatchEvent(new CustomEvent('seyal_todos_updated'));
              window.dispatchEvent(new CustomEvent('seyal_dashboard_updated'));
              toast(`Logged ${durationMinutes} mins of focus to "${linkedTaskTitle}"! ⏱️`, 'success');
            }
          }
        } catch (taskErr) {
          console.error('Failed to update task focus time:', taskErr);
        }
      }
    } catch (e) {}

    if (mode === 'work') {
      setMode('shortBreak');
    } else {
      setMode('work');
    }
  };

  const toggleTimer = () => {
    sounds.playClick();
    const nextRunning = !isRunning;
    setIsRunning(nextRunning);

    if (nextRunning && ambientSound !== 'none') {
      sounds.startAmbient(ambientSound, 0.25);
    } else if (!nextRunning) {
      sounds.stopAmbient();
    }
  };

  const resetTimer = () => {
    sounds.playClick();
    setIsRunning(false);
    sounds.stopAmbient();
    setTimeLeft(durationMinutes * 60);
  };

  const skipTimer = () => {
    sounds.playClick();
    handleSessionComplete();
  };

  const handleAmbientChange = (type) => {
    sounds.playClick();
    setAmbientSound(type);
    if (isRunning) {
      if (type === 'none') {
        sounds.stopAmbient();
      } else {
        sounds.startAmbient(type, 0.25);
      }
    }
  };

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const totalSeconds = durationMinutes * 60;
  const progressPercent = ((totalSeconds - timeLeft) / totalSeconds) * 100;
  const radius = 115;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressPercent / 100) * circumference;

  // ==========================================
  // PRECISION STOPWATCH STATE
  // ==========================================
  const [stopwatchElapsed, setStopwatchElapsed] = useState(0); // in ms
  const [isStopwatchRunning, setIsStopwatchRunning] = useState(false);
  const [laps, setLaps] = useState([]);
  const [copiedLaps, setCopiedLaps] = useState(false);
  const stopwatchStartTimeRef = useRef(0);
  const stopwatchRafRef = useRef(null);

  useEffect(() => {
    if (isStopwatchRunning) {
      stopwatchStartTimeRef.current = performance.now() - stopwatchElapsed;
      const updateLoop = () => {
        setStopwatchElapsed(performance.now() - stopwatchStartTimeRef.current);
        stopwatchRafRef.current = requestAnimationFrame(updateLoop);
      };
      stopwatchRafRef.current = requestAnimationFrame(updateLoop);
    } else {
      if (stopwatchRafRef.current) cancelAnimationFrame(stopwatchRafRef.current);
    }
    return () => {
      if (stopwatchRafRef.current) cancelAnimationFrame(stopwatchRafRef.current);
    };
  }, [isStopwatchRunning]);

  const toggleStopwatch = () => {
    sounds.playClick();
    setIsStopwatchRunning((prev) => !prev);
  };

  const resetStopwatch = () => {
    sounds.playClick();
    setIsStopwatchRunning(false);
    setStopwatchElapsed(0);
    setLaps([]);
  };

  const recordLap = () => {
    sounds.playClick();
    const previousTotal = laps.length > 0 ? laps[0].overallTime : 0;
    const lapDiff = stopwatchElapsed - previousTotal;

    const newLap = {
      id: Date.now(),
      lapNumber: laps.length + 1,
      lapTime: lapDiff,
      overallTime: stopwatchElapsed,
    };
    setLaps([newLap, ...laps]);
  };

  // Format ms to hh:mm:ss.cs
  const formatTime = (ms) => {
    const totalSec = Math.floor(ms / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const centis = Math.floor((ms % 1000) / 10);

    const pad = (n) => String(n).padStart(2, '0');
    if (hrs > 0) {
      return `${pad(hrs)}:${pad(mins)}:${pad(secs)}.${pad(centis)}`;
    }
    return `${pad(mins)}:${pad(secs)}.${pad(centis)}`;
  };

  // Find fastest & slowest lap
  let fastestLapId = null;
  let slowestLapId = null;
  if (laps.length > 1) {
    const sorted = [...laps].sort((a, b) => a.lapTime - b.lapTime);
    fastestLapId = sorted[0].id;
    slowestLapId = sorted[sorted.length - 1].id;
  }

  const handleCopyLaps = () => {
    if (laps.length === 0) return;
    const lines = laps
      .map(
        (l) =>
          `Lap #${l.lapNumber}: ${formatTime(l.lapTime)} (Total: ${formatTime(l.overallTime)})`
      )
      .join('\n');
    navigator.clipboard.writeText(`Seyal Stopwatch Session:\n${lines}`);
    setCopiedLaps(true);
    toast('Laps summary copied to clipboard! 📋', 'success');
    setTimeout(() => setCopiedLaps(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-12">
      {/* Primary Tool Switcher (Pomodoro Focus vs Precision Stopwatch) */}
      <div className="flex items-center justify-center">
        <div className="inline-flex p-1.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setActiveTab('pomodoro');
              navigate('/focus?tab=pomodoro', { replace: true });
            }}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              activeTab === 'pomodoro'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Clock size={15} />
            <span>Pomodoro Focus</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setActiveTab('stopwatch');
              navigate('/focus?tab=stopwatch', { replace: true });
            }}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              activeTab === 'stopwatch'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Timer size={15} />
            <span>Precision Stopwatch</span>
            {isStopwatchRunning && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            )}
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 1. POMODORO TIMER VIEW                                  */}
      {/* ======================================================== */}
      {activeTab === 'pomodoro' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          <div className="rounded-3xl p-6 md:p-10 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-center shadow-sm transition-colors">
            {/* Connected Task Banner (Bridge between Todos and Focus) */}
            {linkedTaskTitle && (
              <div className="mb-6 p-3.5 rounded-2xl bg-gradient-to-r from-purple-500/10 via-indigo-500/10 to-transparent border border-purple-200 dark:border-purple-800/60 flex items-center justify-between gap-3 text-left animate-in fade-in">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <Sparkles size={16} />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400 block">
                      Connected Task Focus
                    </span>
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {linkedTaskTitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      sounds.playComplete();
                      confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
                      await api.updateTodo(linkedTaskId, { completed: true, status: 'done' });
                      setTaskCompleted(true);
                      window.dispatchEvent(new CustomEvent('seyal_todos_updated'));
                      window.dispatchEvent(new CustomEvent('seyal_dashboard_updated'));
                      toast('Task completed! 🏆', 'success');
                    }}
                    disabled={taskCompleted}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition shadow-2xs ${
                      taskCompleted
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    }`}
                  >
                    <Check size={13} strokeWidth={3} />
                    <span>{taskCompleted ? 'Completed!' : 'Mark Done'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate(`/todos?id=${linkedTaskId}`)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold transition"
                  >
                    View in Kanban →
                  </button>
                </div>
              </div>
            )}

            {/* Mode Selector */}
            <div className="inline-flex p-1.5 rounded-2xl bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 mb-8">
              {[
                { id: 'work', label: 'Pomodoro (25m)' },
                { id: 'shortBreak', label: 'Short Break (5m)' },
                { id: 'longBreak', label: 'Long Break (15m)' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                    mode === m.id
                      ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Circular Dial */}
            <div className="relative w-72 h-72 mx-auto my-4 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="144"
                  cy="144"
                  r={radius}
                  stroke="currentColor"
                  strokeWidth="9"
                  className="text-slate-100 dark:text-zinc-800"
                  fill="transparent"
                />
                <circle
                  cx="144"
                  cy="144"
                  r={radius}
                  stroke="#6366f1"
                  strokeWidth="9"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  className="transition-all duration-1000 ease-linear"
                  fill="transparent"
                />
              </svg>

              {/* Time digits display */}
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-5xl md:text-6xl font-black tracking-tighter text-slate-900 dark:text-white">
                  {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
                </span>
                <span className="text-xs uppercase tracking-widest font-bold text-indigo-600 dark:text-indigo-400 mt-2">
                  {mode === 'work' ? sessionTag : 'Rest & Recharge'}
                </span>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-4 my-6">
              <button
                onClick={resetTimer}
                title="Reset Timer"
                className="p-3.5 rounded-2xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-200 transition"
              >
                <RotateCcw size={18} />
              </button>

              <button
                onClick={toggleTimer}
                className="w-16 h-16 rounded-3xl bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shadow-sm transition transform active:scale-95"
              >
                {isRunning ? <Pause size={28} /> : <Play size={28} className="ml-1" fill="white" />}
              </button>

              <button
                onClick={skipTimer}
                title="Skip Session"
                className="p-3.5 rounded-2xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-200 transition"
              >
                <SkipForward size={18} />
              </button>
            </div>

            {/* Ambient Sound Selector */}
            <div className="pt-6 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center justify-center gap-2">
              <span className="text-xs text-slate-500 dark:text-zinc-300 font-semibold mr-2 flex items-center gap-1.5">
                <Radio size={14} className="text-indigo-600 dark:text-indigo-400" /> Ambient Noise:
              </span>
              {[
                { id: 'none', label: 'Off', icon: VolumeX },
                { id: 'rain', label: 'Rain Effect', icon: CloudRain },
                { id: 'whitenoise', label: 'White Noise', icon: Volume2 },
                { id: 'tick', label: 'Clock Tick', icon: Clock },
              ].map((snd) => {
                const Icon = snd.icon;
                return (
                  <button
                    key={snd.id}
                    onClick={() => handleAmbientChange(snd.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                      ambientSound === snd.id
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/40'
                        : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon size={13} />
                    <span>{snd.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Focus History */}
          <div className="rounded-3xl p-6 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm transition-colors">
            <h3 className="font-bold text-slate-900 dark:text-white text-base mb-4 flex items-center gap-2">
              <CheckCircle2 size={18} className="text-emerald-500" />
              <span>Recent Focus Sessions</span>
            </h3>

            {sessions.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-zinc-400 text-center py-4">
                Completed focus sessions will be logged here automatically.
              </p>
            ) : (
              <div className="space-y-2">
                {sessions.slice(0, 5).map((s) => (
                  <div
                    key={s._id}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          s.type === 'work' ? 'bg-indigo-600' : 'bg-cyan-500'
                        }`}
                      />
                      <span className="font-semibold text-slate-800 dark:text-zinc-100 capitalize">{s.type}</span>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-500 dark:text-zinc-400">{s.tag || 'General'}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-indigo-600 dark:text-indigo-400 font-bold">
                        {s.durationMinutes} mins
                      </span>
                      <span className="text-slate-400 dark:text-zinc-400 text-[10px]">
                        {new Date(s.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. PRECISION STOPWATCH VIEW (WITH LAPS & MILLISECONDS)    */}
      {/* ======================================================== */}
      {activeTab === 'stopwatch' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          <div className="rounded-3xl p-6 md:p-10 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-center shadow-sm relative overflow-hidden transition-colors">
            {/* Status Pill */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 dark:bg-zinc-800 text-xs font-semibold mb-6">
              <span
                className={`w-2 h-2 rounded-full ${
                  isStopwatchRunning
                    ? 'bg-emerald-500 animate-ping'
                    : stopwatchElapsed > 0
                    ? 'bg-amber-500'
                    : 'bg-slate-400'
                }`}
              />
              <span className="text-slate-700 dark:text-zinc-200 uppercase tracking-wider text-[11px] font-bold">
                {isStopwatchRunning ? 'Stopwatch Active' : stopwatchElapsed > 0 ? 'Paused' : 'Ready'}
              </span>
            </div>

            {/* Glowing Big Digital Time Display */}
            <div className="my-6">
              <div className="inline-block p-6 sm:p-8 rounded-3xl bg-slate-50 dark:bg-zinc-950/80 border border-slate-200 dark:border-zinc-800 shadow-inner">
                <span className="font-mono text-5xl sm:text-7xl md:text-8xl font-black tracking-tight text-slate-900 dark:text-white select-none">
                  {formatTime(stopwatchElapsed)}
                </span>
              </div>
              <p className="text-xs text-slate-400 dark:text-zinc-400 font-medium mt-3">
                High-precision millisecond timer with lap telemetry
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-center gap-3 sm:gap-4 my-6">
              {/* Reset */}
              <button
                type="button"
                onClick={resetStopwatch}
                disabled={stopwatchElapsed === 0 && laps.length === 0}
                className="px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold transition flex items-center gap-2 disabled:opacity-40 cursor-pointer"
                title="Reset stopwatch and laps"
              >
                <RotateCcw size={16} />
                <span className="hidden sm:inline">Reset</span>
              </button>

              {/* Start / Pause */}
              <button
                type="button"
                onClick={toggleStopwatch}
                className={`px-8 py-3.5 rounded-2xl text-white text-sm font-black transition flex items-center gap-2.5 shadow-md active:scale-95 cursor-pointer ${
                  isStopwatchRunning
                    ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/20'
                    : 'bg-purple-600 hover:bg-purple-500 shadow-purple-500/25'
                }`}
              >
                {isStopwatchRunning ? (
                  <>
                    <Pause size={18} />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play size={18} fill="white" />
                    <span>{stopwatchElapsed > 0 ? 'Resume' : 'Start Timer'}</span>
                  </>
                )}
              </button>

              {/* Lap Button */}
              <button
                type="button"
                onClick={recordLap}
                disabled={!isStopwatchRunning}
                className="px-5 py-3 rounded-2xl bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/60 dark:hover:bg-purple-900/60 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800 text-xs font-bold transition flex items-center gap-2 disabled:opacity-40 cursor-pointer"
                title="Record lap / split time"
              >
                <Flag size={16} />
                <span>Lap</span>
              </button>
            </div>
          </div>

          {/* Laps Record Table */}
          <div className="rounded-3xl p-6 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm transition-colors space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base flex items-center gap-2">
                <Flag size={18} className="text-purple-600 dark:text-purple-400" />
                <span>Recorded Laps ({laps.length})</span>
              </h3>

              {laps.length > 0 && (
                <button
                  type="button"
                  onClick={handleCopyLaps}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition"
                >
                  {copiedLaps ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                  <span>{copiedLaps ? 'Copied!' : 'Copy Laps'}</span>
                </button>
              )}
            </div>

            {laps.length === 0 ? (
              <div className="py-8 text-center text-slate-400 dark:text-zinc-400 text-xs">
                Press <strong>Lap</strong> while stopwatch is running to record split timestamps.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-zinc-800/80 max-h-72 overflow-y-auto">
                {laps.map((lap, idx) => {
                  const isFastest = lap?.id === fastestLapId;
                  const isSlowest = lap?.id === slowestLapId;

                  return (
                    <div
                      key={lap?.id || idx}
                      className="py-2.5 px-3 flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-zinc-800/40 rounded-xl transition"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold text-slate-500 dark:text-zinc-300 w-14">
                          Lap #{lap.lapNumber}
                        </span>
                        {isFastest && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 flex items-center gap-1">
                            <Zap size={10} /> Fastest
                          </span>
                        )}
                        {isSlowest && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                            Slowest
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-6">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          +{formatTime(lap.lapTime)}
                        </span>
                        <span className="font-mono text-slate-400 dark:text-zinc-400 text-[11px] w-20 text-right">
                          {formatTime(lap.overallTime)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
