import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Flame,
  Users,
  AlertTriangle,
  ArrowUpRight,
  TrendingUp,
} from 'lucide-react';
import { api } from '../../api';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useNotification } from '../../context/NotificationContext';

export const TeamAnalyticsPage = () => {
  const { activeTeam, activeTeamId } = useWorkspace();
  const { toast } = useNotification();

  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnalytics = async () => {
      if (!activeTeamId) return;
      try {
        setLoading(true);
        const res = await api.getTeamAnalytics(activeTeamId);
        setAnalytics(res.data);
      } catch (err) {
        toast('Failed to load team analytics', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchAnalytics();
  }, [activeTeamId]);

  if (loading || !analytics) {
    return (
      <div className="py-20 text-center text-xs text-slate-400">
        Loading team analytics...
      </div>
    );
  }

  const { totalTasks, completedTasks, completionRate, statusBreakdown, priorityBreakdown, memberContributions } = analytics;

  return (
    <div className="space-y-6 pb-12">
      {/* 1. HEADER */}
      <div className="pb-2 border-b border-slate-200/80 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Performance Metrics
          </span>
        </div>
        <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
          Team Productivity Analytics
        </h1>
        <p className="text-xs text-slate-500 dark:text-zinc-400">
          Real-time delivery velocity, member contributions, and milestone completion stats.
        </p>
      </div>

      {/* 2. OVERALL VELOCITY CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase">Velocity Rate</span>
          <p className="text-3xl font-black text-indigo-600 dark:text-indigo-400">{completionRate}%</p>
          <p className="text-[11px] text-slate-500">Overall milestone completion</p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase">Completed</span>
          <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400">{completedTasks}</p>
          <p className="text-[11px] text-slate-500">Tasks delivered successfully</p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase">In Flight</span>
          <p className="text-3xl font-black text-amber-500">
            {statusBreakdown.inProgress + statusBreakdown.underReview + statusBreakdown.todo}
          </p>
          <p className="text-[11px] text-slate-500">Active tasks remaining</p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase">Total Tasks</span>
          <p className="text-3xl font-black text-slate-900 dark:text-white">{totalTasks}</p>
          <p className="text-[11px] text-slate-500">Across entire team workspace</p>
        </div>
      </div>

      {/* 3. BREAKDOWNS: STATUS & PRIORITY */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Status Breakdown */}
        <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
          <h3 className="font-bold text-sm text-slate-800 dark:text-zinc-200">
            Execution Status Distribution
          </h3>
          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between mb-1 font-semibold text-slate-700 dark:text-zinc-300">
                <span>Completed Tasks</span>
                <span>{statusBreakdown.completed} ({totalTasks > 0 ? Math.round((statusBreakdown.completed / totalTasks) * 100) : 0}%)</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full"
                  style={{ width: `${totalTasks > 0 ? (statusBreakdown.completed / totalTasks) * 100 : 0}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1 font-semibold text-slate-700 dark:text-zinc-300">
                <span>In Progress</span>
                <span>{statusBreakdown.inProgress}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full"
                  style={{ width: `${totalTasks > 0 ? (statusBreakdown.inProgress / totalTasks) * 100 : 0}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1 font-semibold text-slate-700 dark:text-zinc-300">
                <span>Under Review</span>
                <span>{statusBreakdown.underReview}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-purple-500 rounded-full"
                  style={{ width: `${totalTasks > 0 ? (statusBreakdown.underReview / totalTasks) * 100 : 0}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1 font-semibold text-slate-700 dark:text-zinc-300">
                <span>To Do (Backlog)</span>
                <span>{statusBreakdown.todo}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-slate-400 rounded-full"
                  style={{ width: `${totalTasks > 0 ? (statusBreakdown.todo / totalTasks) * 100 : 0}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Priority Breakdown */}
        <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
          <h3 className="font-bold text-sm text-slate-800 dark:text-zinc-200">
            Priority Breakdown
          </h3>
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40">
              <span className="text-[10px] font-extrabold text-rose-600 dark:text-rose-400 uppercase">Urgent</span>
              <p className="text-xl font-black text-rose-700 dark:text-rose-300">{priorityBreakdown.urgent}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40">
              <span className="text-[10px] font-extrabold text-amber-600 dark:text-amber-400 uppercase">High</span>
              <p className="text-xl font-black text-amber-700 dark:text-amber-300">{priorityBreakdown.high}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/40">
              <span className="text-[10px] font-extrabold text-indigo-600 dark:text-indigo-400 uppercase">Medium</span>
              <p className="text-xl font-black text-indigo-700 dark:text-indigo-300">{priorityBreakdown.medium}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase">Low</span>
              <p className="text-xl font-black text-slate-800 dark:text-zinc-200">{priorityBreakdown.low}</p>
            </div>
          </div>
        </div>
      </div>

      {/* 4. MEMBER CONTRIBUTION LEADERBOARD */}
      <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
        <h3 className="font-bold text-sm text-slate-800 dark:text-zinc-200">
          Member Execution & Delivery Breakdown
        </h3>

        <div className="divide-y divide-slate-100 dark:divide-zinc-800 text-xs">
          {memberContributions.map((m) => (
            <div key={m.email} className="py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {m.name.charAt(0).toUpperCase()}
                </div>
                <div className="truncate">
                  <p className="font-bold text-slate-900 dark:text-white truncate">{m.name}</p>
                  <p className="text-[10px] text-slate-400 truncate">{m.email} • {m.role}</p>
                </div>
              </div>

              <div className="flex items-center gap-6 shrink-0">
                <div className="text-right">
                  <span className="text-slate-400 text-[10px] block">Assigned Tasks</span>
                  <span className="font-bold text-slate-800 dark:text-zinc-200">{m.assigned}</span>
                </div>
                <div className="text-right">
                  <span className="text-emerald-500 text-[10px] block font-bold">Completed</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">{m.completed}</span>
                </div>
                <div className="text-right min-w-[60px]">
                  <span className="text-slate-400 text-[10px] block">Completion</span>
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">
                    {m.assigned > 0 ? Math.round((m.completed / m.assigned) * 100) : 100}%
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
