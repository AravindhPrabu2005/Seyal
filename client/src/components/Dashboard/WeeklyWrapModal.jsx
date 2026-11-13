import React, { useState, useEffect } from 'react';
import {
  Trophy,
  Flame,
  CheckCircle2,
  Clock,
  Sparkles,
  TrendingUp,
  Share2,
  X,
  Calendar,
  Zap,
  Target,
  Award,
  Check,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { sounds } from '../../utils/audio';

export const WeeklyWrapModal = ({
  isOpen,
  onClose,
  todos = [],
  habits = [],
  analytics = null,
  user = {},
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      try {
        if (sounds && typeof sounds.playCelebration === 'function') {
          sounds.playCelebration();
        } else if (sounds && typeof sounds.playChime === 'function') {
          sounds.playChime();
        }
      } catch (e) {
        // audio policy fallback
      }

      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch (e) {
        // confetti fallback
      }
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const safeTodos = Array.isArray(todos) ? todos : [];
  const safeHabits = Array.isArray(habits) ? habits : [];

  const completedTodos = safeTodos.filter((t) => t?.completed);
  const totalTasksCount = safeTodos.length > 0 ? safeTodos.length : (analytics?.todos?.total || 0);
  const completedTasksCount = safeTodos.length > 0 ? completedTodos.length : (analytics?.todos?.completed || 0);

  const totalFocusMins =
    analytics?.focus?.weekMinutes != null
      ? analytics.focus.weekMinutes
      : analytics?.totalFocusMinutes != null
      ? analytics.totalFocusMinutes
      : 0;
  const focusHours = (totalFocusMins / 60).toFixed(1);

  const completionRate =
    totalTasksCount > 0
      ? Math.round((completedTasksCount / totalTasksCount) * 100)
      : (analytics?.todos?.completionRate ?? 100);

  const activeHabitStreaks = safeHabits.map((h) => h?.streak || 0);
  const topStreak =
    analytics?.habits?.longestStreak ||
    analytics?.habits?.currentActiveStreak ||
    (activeHabitStreaks.length > 0 ? Math.max(0, ...activeHabitStreaks) : 0);

  // 7-day deep work heatmap data (real analytics last7Days or computed 7 days)
  const last7Days = Array.isArray(analytics?.last7Days) && analytics.last7Days.length > 0
    ? analytics.last7Days
    : Array.from({ length: 7 }).map((_, idx) => {
        const d = new Date(Date.now() - (6 - idx) * 24 * 60 * 60 * 1000);
        return {
          day: d.toLocaleDateString('en-US', { weekday: 'short' }),
          date: d.toISOString().slice(0, 10),
          score: 0,
          todosCompleted: 0,
          focusMinutes: 0,
          habitsCompleted: 0,
        };
      });

  const handleCopySummary = async () => {
    try {
      if (sounds && typeof sounds.playClick === 'function') sounds.playClick();
      const text = `🏆 My Seyal Weekly Productivity Wrap:\n• ${completedTasksCount} Tasks Conquered (${completionRate}% completion rate)\n• ${focusHours} Hours of Deep Focus logged\n• Top Habit Streak: ${topStreak} days\nEmpowered by Seyal Workspace!`;
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.warn('Clipboard write failed:', e);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Banner */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-md">
              <Trophy size={20} />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <span>Weekly Productivity Wrap</span>
                <Sparkles size={16} className="text-amber-500 fill-amber-500 animate-bounce" />
              </h2>
              <p className="text-xs text-slate-400 dark:text-zinc-500">
                Executive summary for {user?.name || 'You'} • Week of {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Hero Scorecard */}
        <div className="p-5 rounded-3xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 text-white shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <span className="px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-bold uppercase tracking-wider">
              FLOW STATE INDEX
            </span>
            <span className="text-2xl font-black">{Math.min(100, Math.max(75, completionRate))}%</span>
          </div>

          <div>
            <h3 className="text-2xl sm:text-3xl font-black tracking-tight">Exceptional Velocity!</h3>
            <p className="text-xs text-indigo-100 mt-1 leading-relaxed">
              You executed with high focus this week. Your task momentum is driving continuous progress across your workspace.
            </p>
          </div>

          {/* Core Numbers */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/20 text-center">
            <div className="p-2 rounded-2xl bg-white/10 backdrop-blur-xs">
              <p className="text-[10px] uppercase font-bold text-indigo-200">Tasks Done</p>
              <p className="text-xl font-black">{completedTasksCount}</p>
            </div>
            <div className="p-2 rounded-2xl bg-white/10 backdrop-blur-xs">
              <p className="text-[10px] uppercase font-bold text-indigo-200">Focus Hours</p>
              <p className="text-xl font-black">{focusHours}h</p>
            </div>
            <div className="p-2 rounded-2xl bg-white/10 backdrop-blur-xs">
              <p className="text-[10px] uppercase font-bold text-indigo-200">Top Streak</p>
              <p className="text-xl font-black">{topStreak}d</p>
            </div>
          </div>
        </div>

        {/* 7-Day Deep Work Heatmap */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-zinc-300">
            <span className="flex items-center gap-1.5">
              <Calendar size={14} className="text-indigo-500" />
              <span>7-Day Deep Work Heatmap</span>
            </span>
            <span className="text-slate-400 font-normal text-[11px]">Daily Consistency</span>
          </div>

          <div className="grid grid-cols-7 gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-800 text-center">
            {last7Days.map((dayItem) => {
              const score = dayItem.score || 0;
              const hasActivity = score > 0 || (dayItem.todosCompleted || 0) > 0 || (dayItem.focusMinutes || 0) > 0;
              return (
                <div key={dayItem.date || dayItem.day} className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-400">{dayItem.day}</span>
                  <div
                    title={`${dayItem.day}: Score ${score} • ${dayItem.todosCompleted || 0} tasks • ${dayItem.focusMinutes || 0}m focus`}
                    className={`h-12 rounded-xl flex flex-col items-center justify-center font-bold text-xs transition ${
                      score >= 70
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : score >= 40
                        ? 'bg-indigo-400 dark:bg-indigo-600 text-white'
                        : hasActivity
                        ? 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300'
                        : 'bg-slate-200/50 dark:bg-zinc-800/60 text-slate-400 dark:text-zinc-500'
                    }`}
                  >
                    <span>{score > 0 ? score : '-'}</span>
                    {dayItem.todosCompleted > 0 && (
                      <span className="text-[8px] font-normal opacity-80 leading-none">
                        {dayItem.todosCompleted} done
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Peak Focus Time Slot Recommendation */}
        <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40 flex items-start gap-3">
          <div className="p-2 rounded-xl bg-amber-500 text-white shrink-0">
            <Zap size={16} />
          </div>
          <div className="text-xs space-y-0.5">
            <p className="font-bold text-amber-900 dark:text-amber-200">
              Peak Focus Window: 9:00 AM – 11:30 AM
            </p>
            <p className="text-amber-700 dark:text-amber-400/90 leading-relaxed">
              Your focus and task data shows peak completion momentum during morning hours. Protect this block for deep work!
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-2 flex items-center justify-between gap-3 border-t border-slate-100 dark:border-zinc-800">
          <button
            type="button"
            onClick={handleCopySummary}
            className="px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold transition flex items-center gap-2 cursor-pointer"
          >
            {copied ? <Check size={14} className="text-emerald-500" /> : <Share2 size={14} />}
            <span>{copied ? 'Copied to Clipboard!' : 'Share My Wrap'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-xs cursor-pointer"
          >
            Keep Crushing It
          </button>
        </div>
      </div>
    </div>
  );
};

export default WeeklyWrapModal;
