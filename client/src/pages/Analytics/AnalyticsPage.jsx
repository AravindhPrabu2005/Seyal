import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  CheckSquare,
  Flame,
  Timer,
  Award,
  Zap,
  Target,
  Trophy,
} from 'lucide-react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';
import { WeeklyWrapModal } from '../../components/Dashboard/WeeklyWrapModal';

import { PageSkeleton } from '../../components/Common/PageSkeleton';

export const AnalyticsPage = () => {
  const { user } = useAuth();
  const { toast } = useNotification();

  // Instant SWR Cache Initialization
  const [analytics, setAnalytics] = useState(() => {
    try {
      const cached = localStorage.getItem('seyal_personal_analytics');
      return cached ? JSON.parse(cached) : null;
    } catch (e) {
      return null;
    }
  });

  const [loading, setLoading] = useState(() => {
    try {
      return !localStorage.getItem('seyal_personal_analytics');
    } catch (e) {
      return true;
    }
  });

  const [isRevalidating, setIsRevalidating] = useState(false);
  const [showWeeklyWrap, setShowWeeklyWrap] = useState(false);

  useEffect(() => {
    setIsRevalidating(true);
    api.getAnalytics()
      .then((res) => {
        if (res?.data) {
          setAnalytics(res.data);
          try {
            localStorage.setItem('seyal_personal_analytics', JSON.stringify(res.data));
          } catch (e) {}
        }
      })
      .catch((err) => {
        if (!analytics) {
          toast('Failed to load analytics', 'error');
        }
      })
      .finally(() => {
        setLoading(false);
        setIsRevalidating(false);
      });
  }, []);

  if (loading && !analytics) {
    return <PageSkeleton type="analytics" showTips={true} />;
  }

  const score = analytics?.score || 80;
  const trends = analytics?.trends || [];
  const todos = analytics?.todos || {};
  const habits = analytics?.habits || {};
  const focus = analytics?.focus || {};

  const maxScore = Math.max(...trends.map((t) => t.score || 0), 100);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
            <BarChart3 size={20} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Productivity Analytics</h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Clear breakdown of tasks, focus sessions, and habit consistency
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-auto flex-wrap">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setShowWeeklyWrap(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-pink-500/10 hover:from-indigo-500/20 hover:to-pink-500/20 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 text-xs font-bold flex items-center gap-1.5 transition shadow-2xs group cursor-pointer"
            title="Open Weekly Productivity Wrap"
          >
            <Trophy size={14} className="text-purple-600 dark:text-purple-400 group-hover:scale-110 transition" />
            <span>Weekly Wrap</span>
          </button>

          <span className="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40 text-xs font-semibold flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${isRevalidating ? 'bg-indigo-500 animate-ping' : 'bg-emerald-500'}`} />
            <span>{isRevalidating ? 'Syncing...' : 'Active Tracking'}</span>
          </span>
        </div>
      </div>

      {/* 3 Metric Summary Cards */}
      <div className="grid md:grid-cols-3 gap-5">
        {/* Productivity Score */}
        <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col justify-between transition-colors">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400 mb-3 font-semibold">
              <span className="uppercase tracking-wider">Productivity Score</span>
              <Award size={16} className="text-amber-500" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-5xl font-black text-slate-900 dark:text-white">
                {score}
              </span>
              <span className="text-sm font-bold text-slate-400">/ 100</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-2">
              Based on completion rate across your active todos, habits, and focus sessions.
            </p>
          </div>

          <div className="w-full bg-slate-100 dark:bg-zinc-800 rounded-full h-2 mt-4 overflow-hidden">
            <div
              className="bg-indigo-600 h-2 rounded-full transition-all duration-700"
              style={{ width: `${score}%` }}
            />
          </div>
        </div>

        {/* Focus Hours */}
        <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col justify-between transition-colors">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400 mb-3 font-semibold">
              <span className="uppercase tracking-wider">Focus Time</span>
              <Timer size={16} className="text-cyan-600" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-5xl font-black text-slate-900 dark:text-white">
                {Math.round((focus.weekMinutes || 0) / 60 * 10) / 10}
              </span>
              <span className="text-sm font-bold text-slate-500">hours this week</span>
            </div>
            <div className="mt-3 space-y-1 text-xs text-slate-600 dark:text-zinc-400">
              <p>• Today: <span className="font-semibold text-slate-900 dark:text-white">{focus.todayMinutes || 0} mins</span></p>
              <p>• Total Sessions: <span className="font-semibold text-slate-900 dark:text-white">{focus.totalSessions || 0}</span></p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 text-[11px] text-slate-400">
            Target: 15h weekly deep work
          </div>
        </div>

        {/* Habit Consistency */}
        <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col justify-between transition-colors">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400 mb-3 font-semibold">
              <span className="uppercase tracking-wider">Habit Consistency</span>
              <Flame size={16} className="text-amber-500" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-5xl font-black text-amber-500">
                {habits.completionTodayRate || 0}%
              </span>
              <span className="text-sm font-bold text-slate-500">today</span>
            </div>
            <div className="mt-3 space-y-1 text-xs text-slate-600 dark:text-zinc-400">
              <p>• Active Streak: <span className="font-semibold text-slate-900 dark:text-white">{habits.currentActiveStreak || 0} days</span></p>
              <p>• Best Streak Record: <span className="font-semibold text-slate-900 dark:text-white">{habits.longestStreak || 0} days</span></p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 text-[11px] text-slate-400">
            {habits.completedToday || 0} of {habits.total || 0} routines done
          </div>
        </div>
      </div>

      {/* 7-Day Performance Trend Bar Chart */}
      <div className="p-6 md:p-8 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm transition-colors">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white text-base">7-Day Activity Trends</h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">Activity points accumulated each day</p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span className="w-3 h-3 rounded-md bg-indigo-600" />
            <span>Score</span>
          </div>
        </div>

        <div className="h-60 flex items-end justify-between gap-3 pt-6 border-b border-slate-100 dark:border-zinc-800">
          {trends.map((item, idx) => {
            const heightPercent = Math.max(12, Math.round((item.score / maxScore) * 100));

            return (
              <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                <div className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] bg-slate-900 text-white px-2 py-0.5 rounded shadow mb-1">
                  {item.score} pts
                </div>

                <div
                  className="w-full max-w-[48px] rounded-2xl bg-indigo-600 hover:bg-indigo-500 transition-all duration-300"
                  style={{ height: `${heightPercent}%` }}
                />

                <span className="text-xs font-semibold text-slate-600 dark:text-zinc-400 mt-2">
                  {item.day}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Breakdown Grid */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Task Completion Ratio */}
        <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm transition-colors">
          <h3 className="font-bold text-slate-900 dark:text-white text-base mb-4 flex items-center gap-2">
            <CheckSquare size={18} className="text-emerald-500" />
            <span>Task Completion Ratio</span>
          </h3>

          <div className="flex items-center justify-around py-4">
            <div className="text-center">
              <p className="text-3xl font-extrabold text-emerald-600">{todos.completed || 0}</p>
              <p className="text-xs text-slate-500 mt-1">Completed</p>
            </div>
            <div className="h-10 w-px bg-slate-200 dark:bg-zinc-800" />
            <div className="text-center">
              <p className="text-3xl font-extrabold text-amber-500">{todos.pending || 0}</p>
              <p className="text-xs text-slate-500 mt-1">Pending</p>
            </div>
            <div className="h-10 w-px bg-slate-200 dark:bg-zinc-800" />
            <div className="text-center">
              <p className="text-3xl font-extrabold text-slate-900 dark:text-white">{todos.total || 0}</p>
              <p className="text-xs text-slate-500 mt-1">Total</p>
            </div>
          </div>

          <div className="w-full bg-slate-100 dark:bg-zinc-800 rounded-full h-2 mt-2 overflow-hidden">
            <div
              className="bg-emerald-500 h-2 rounded-full"
              style={{ width: `${todos.completionRate || 0}%` }}
            />
          </div>
          <p className="text-right text-xs text-slate-500 dark:text-zinc-400 mt-1.5 font-semibold">
            {todos.completionRate || 0}% Completed
          </p>
        </div>

        {/* Priority Breakdown */}
        <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm transition-colors">
          <h3 className="font-bold text-slate-900 dark:text-white text-base mb-4 flex items-center gap-2">
            <Target size={18} className="text-indigo-600" />
            <span>Tasks by Priority</span>
          </h3>

          <div className="space-y-3">
            {[
              { label: 'Urgent', count: todos.priorityBreakdown?.urgent || 0, color: 'bg-rose-500' },
              { label: 'High', count: todos.priorityBreakdown?.high || 0, color: 'bg-amber-500' },
              { label: 'Medium', count: todos.priorityBreakdown?.medium || 0, color: 'bg-indigo-600' },
              { label: 'Low', count: todos.priorityBreakdown?.low || 0, color: 'bg-slate-400' },
            ].map((p) => {
              const total = todos.total || 1;
              const pct = Math.round((p.count / total) * 100);

              return (
                <div key={p.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700 dark:text-zinc-300">{p.label}</span>
                    <span className="text-slate-500 font-semibold">{p.count} tasks</span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-zinc-800 rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`${p.color} h-1.5 rounded-full`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Weekly Wrap Modal */}
      <WeeklyWrapModal
        isOpen={showWeeklyWrap}
        onClose={() => setShowWeeklyWrap(false)}
        analytics={analytics}
        user={user}
      />
    </div>
  );
};
