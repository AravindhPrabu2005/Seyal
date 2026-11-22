import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Flame,
  Users,
  AlertTriangle,
  ArrowUpRight,
  TrendingUp,
  RefreshCw,
  Copy,
  Check,
  Zap,
  Target,
  Sparkles,
} from 'lucide-react';
import { api } from '../../api';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

export const TeamAnalyticsPage = () => {
  const { activeTeam, activeTeamId } = useWorkspace();
  const { toast } = useNotification();

  // Instant SWR Cache Initialization
  const [analytics, setAnalytics] = useState(() => {
    if (!activeTeamId) return null;
    try {
      const cached = localStorage.getItem(`seyal_team_analytics_${activeTeamId}`);
      return cached ? JSON.parse(cached) : null;
    } catch (e) {
      return null;
    }
  });

  const [loading, setLoading] = useState(() => {
    if (!activeTeamId) return true;
    try {
      return !localStorage.getItem(`seyal_team_analytics_${activeTeamId}`);
    } catch (e) {
      return true;
    }
  });

  const [isRevalidating, setIsRevalidating] = useState(false);
  const [copiedStandup, setCopiedStandup] = useState(false);
  const [timeFilter, setTimeFilter] = useState('sprint'); // 'sprint' | '14d' | '30d' | 'all'
  const [lastSynced, setLastSynced] = useState(() => {
    if (!activeTeamId) return null;
    try {
      return localStorage.getItem(`seyal_team_analytics_time_${activeTeamId}`) || null;
    } catch (e) {
      return null;
    }
  });

  // Fetch telemetry in background with SWR hydration
  const fetchAnalytics = useCallback(async (silent = false) => {
    if (!activeTeamId) return;
    try {
      if (!silent) {
        // Only set full loading if no cached data exists
        if (!analytics) setLoading(true);
      }
      setIsRevalidating(true);
      const res = await api.getTeamAnalytics(activeTeamId);
      if (res?.data) {
        setAnalytics(res.data);
        const timeStr = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        setLastSynced(timeStr);
        try {
          localStorage.setItem(`seyal_team_analytics_${activeTeamId}`, JSON.stringify(res.data));
          localStorage.setItem(`seyal_team_analytics_time_${activeTeamId}`, timeStr);
        } catch (e) {
          // ignore quota error
        }
      }
    } catch (err) {
      if (!analytics) {
        toast('Failed to load team analytics telemetry', 'error');
      }
    } finally {
      setLoading(false);
      setIsRevalidating(false);
    }
  }, [activeTeamId, analytics, toast]);

  useEffect(() => {
    // Check if we switched team, reload cached entry for the new team immediately
    if (activeTeamId) {
      try {
        const cached = localStorage.getItem(`seyal_team_analytics_${activeTeamId}`);
        if (cached) {
          setAnalytics(JSON.parse(cached));
          setLoading(false);
        } else {
          setLoading(true);
        }
        const timeCached = localStorage.getItem(`seyal_team_analytics_time_${activeTeamId}`);
        setLastSynced(timeCached || null);
      } catch (e) {}
      fetchAnalytics(true);
    }
  }, [activeTeamId]);

  // Copy Executive Standup Summary to Clipboard
  const handleCopyStandup = () => {
    if (!analytics) return;
    sounds?.playClick && sounds.playClick();

    const {
      totalTasks,
      completedTasks,
      completionRate,
      pointsVelocityRate,
      completedPoints,
      totalPoints,
      totalHoursLogged,
      statusBreakdown,
      priorityBreakdown,
    } = analytics;

    const inFlight = (statusBreakdown?.inProgress || 0) + (statusBreakdown?.underReview || 0) + (statusBreakdown?.todo || 0);

    const summaryText = [
      `📊 *${activeTeam?.name || 'Team'} Sprint & Productivity Telemetry*`,
      `• Completion Velocity: ${completionRate}% (${completedTasks}/${totalTasks} tasks delivered)`,
      pointsVelocityRate !== undefined ? `• Story Points Delivered: ${completedPoints || 0}/${totalPoints || 0} pts (${pointsVelocityRate}%)` : null,
      `• In-Flight: ${inFlight} tasks (${statusBreakdown?.inProgress || 0} In Progress, ${statusBreakdown?.underReview || 0} In Review, ${statusBreakdown?.todo || 0} To-Do)`,
      totalHoursLogged ? `• Logged Engineering Time: ${totalHoursLogged} hrs` : null,
      `• Priority Items: ${priorityBreakdown?.urgent || 0} urgent, ${priorityBreakdown?.high || 0} high`,
      `_Generated via Seyal Workspace • ${new Date().toLocaleDateString()}_`,
    ].filter(Boolean).join('\n');

    navigator.clipboard.writeText(summaryText).then(() => {
      setCopiedStandup(true);
      toast('Executive standup summary copied to clipboard! 📋', 'success');
      setTimeout(() => setCopiedStandup(false), 2500);
    });
  };

  // Directly render UI with progressive population (No blocking loading screens or banners)
  const currentData = analytics || {
    totalTasks: 0,
    completedTasks: 0,
    completionRate: 0,
    pointsVelocityRate: 0,
    totalPoints: 0,
    completedPoints: 0,
    totalHoursLogged: '0.0',
    onTimeRate: 100,
    statusBreakdown: { todo: 0, inProgress: 0, underReview: 0, completed: 0 },
    priorityBreakdown: { urgent: 0, high: 0, medium: 0, low: 0 },
    memberContributions: (activeTeam?.members || []).map((m) => ({
      name: m.name || m.email,
      email: m.email,
      avatar: m.avatar,
      role: m.role || 'Member',
      assigned: 0,
      completed: 0,
      pointsCompleted: 0,
    })),
  };

  const {
    totalTasks,
    completedTasks,
    completionRate,
    pointsVelocityRate,
    totalPoints,
    completedPoints,
    totalHoursLogged,
    onTimeRate,
    statusBreakdown,
    priorityBreakdown,
    memberContributions,
  } = currentData;

  const inFlightCount =
    (statusBreakdown.inProgress || 0) +
    (statusBreakdown.underReview || 0) +
    (statusBreakdown.todo || 0);

  return (
    <div className="space-y-6 pb-12 animate-fadeIn">
      {/* 1. EXECUTIVE HEADER & TELEMETRY CONTROLS */}
      <div className="pb-3 border-b border-slate-200/90 dark:border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
              <Zap size={13} className="fill-indigo-600" />
              Engineering Telemetry & Velocity
            </span>
            <span className="text-slate-300 dark:text-zinc-700">•</span>
            {/* Live Cache & Revalidation Pill */}
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-zinc-400">
              <span
                className={`w-2 h-2 rounded-full ${
                  isRevalidating ? 'bg-indigo-500 animate-ping' : 'bg-emerald-500'
                }`}
              />
              <span>
                {isRevalidating
                  ? 'Revalidating telemetry...'
                  : `Synced ${lastSynced ? `at ${lastSynced}` : 'live'}`}
              </span>
            </div>
          </div>

          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Team Productivity Velocity
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Real-time delivery throughput, story point burndown, and member execution analytics.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Timeframe Filter Pills */}
          <div className="flex items-center p-1 bg-slate-100 dark:bg-zinc-800/80 rounded-xl border border-slate-200/80 dark:border-zinc-700/60 text-xs font-semibold">
            {[
              { id: 'sprint', label: 'Current Sprint' },
              { id: '14d', label: '14 Days' },
              { id: '30d', label: '30 Days' },
              { id: 'all', label: 'All Time' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setTimeFilter(f.id);
                  sounds?.playClick && sounds.playClick();
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  timeFilter === f.id
                    ? 'bg-white dark:bg-zinc-700 text-indigo-600 dark:text-indigo-300 shadow-2xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Standup Copy Button */}
          <button
            type="button"
            onClick={handleCopyStandup}
            className="h-9 px-3.5 rounded-xl bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 text-xs font-bold text-slate-700 dark:text-zinc-200 flex items-center gap-1.5 transition shadow-2xs cursor-pointer group"
            title="Copy formatted standup summary to clipboard"
          >
            {copiedStandup ? (
              <Check size={14} className="text-emerald-500" />
            ) : (
              <Copy size={14} className="text-slate-400 group-hover:text-indigo-500 transition" />
            )}
            <span>{copiedStandup ? 'Copied!' : 'Copy Standup'}</span>
          </button>

          {/* Manual Re-sync Button */}
          <button
            type="button"
            onClick={() => fetchAnalytics(false)}
            disabled={isRevalidating}
            className="h-9 w-9 rounded-xl bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 flex items-center justify-center transition shadow-2xs cursor-pointer disabled:opacity-50"
            title="Refresh analytics telemetry"
          >
            <RefreshCw
              size={14}
              className={`${isRevalidating ? 'animate-spin text-indigo-600' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* 2. OVERALL VELOCITY KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Task Velocity */}
        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1 transition hover:border-indigo-500/30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Task Velocity
            </span>
            <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
              <TrendingUp size={14} />
            </div>
          </div>
          <p className="text-3xl font-black text-indigo-600 dark:text-indigo-400">
            {completionRate}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400">
            {completedTasks} of {totalTasks} tasks closed
          </p>
        </div>

        {/* Story Points Throughput */}
        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1 transition hover:border-emerald-500/30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Points Burndown
            </span>
            <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 size={14} />
            </div>
          </div>
          <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
            {pointsVelocityRate}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400">
            {completedPoints} of {totalPoints} story points burned
          </p>
        </div>

        {/* In-Flight Work */}
        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1 transition hover:border-amber-500/30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              In-Flight WIP
            </span>
            <div className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
              <Clock size={14} />
            </div>
          </div>
          <p className="text-3xl font-black text-amber-500">{inFlightCount}</p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400">
            {statusBreakdown.inProgress} active • {statusBreakdown.underReview} in review
          </p>
        </div>

        {/* Engineering Hours & On-Time Rate */}
        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1 transition hover:border-purple-500/30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              On-Time SLA
            </span>
            <div className="p-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400">
              <Sparkles size={14} />
            </div>
          </div>
          <p className="text-3xl font-black text-slate-900 dark:text-white">
            {onTimeRate}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400">
            {totalHoursLogged} hrs total engineering logged
          </p>
        </div>
      </div>

      {/* 3. BREAKDOWNS: EXECUTION STATUS & PRIORITY DISTRIBUTION */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Status Distribution */}
        <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 dark:text-zinc-100 flex items-center gap-2">
              <BarChart3 size={16} className="text-indigo-600 dark:text-indigo-400" />
              <span>Execution Status Distribution</span>
            </h3>
            <span className="text-[11px] font-mono text-slate-400 font-bold">
              {totalTasks} total tasks
            </span>
          </div>

          <div className="space-y-3.5 text-xs">
            <div>
              <div className="flex justify-between mb-1.5 font-semibold text-slate-700 dark:text-zinc-300">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Completed (Done)
                </span>
                <span className="font-mono">
                  {statusBreakdown.completed} ({totalTasks > 0 ? Math.round((statusBreakdown.completed / totalTasks) * 100) : 0}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${totalTasks > 0 ? (statusBreakdown.completed / totalTasks) * 100 : 0}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1.5 font-semibold text-slate-700 dark:text-zinc-300">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-indigo-500" />
                  In Progress (Active)
                </span>
                <span className="font-mono">
                  {statusBreakdown.inProgress} ({totalTasks > 0 ? Math.round((statusBreakdown.inProgress / totalTasks) * 100) : 0}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                  style={{ width: `${totalTasks > 0 ? (statusBreakdown.inProgress / totalTasks) * 100 : 0}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1.5 font-semibold text-slate-700 dark:text-zinc-300">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-purple-500" />
                  Under Review (QA/Code Review)
                </span>
                <span className="font-mono">
                  {statusBreakdown.underReview} ({totalTasks > 0 ? Math.round((statusBreakdown.underReview / totalTasks) * 100) : 0}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-purple-500 rounded-full transition-all duration-500"
                  style={{ width: `${totalTasks > 0 ? (statusBreakdown.underReview / totalTasks) * 100 : 0}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1.5 font-semibold text-slate-700 dark:text-zinc-300">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-slate-400 dark:bg-zinc-600" />
                  To-Do (Backlog Ready)
                </span>
                <span className="font-mono">
                  {statusBreakdown.todo} ({totalTasks > 0 ? Math.round((statusBreakdown.todo / totalTasks) * 100) : 0}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-slate-400 dark:bg-zinc-600 rounded-full transition-all duration-500"
                  style={{ width: `${totalTasks > 0 ? (statusBreakdown.todo / totalTasks) * 100 : 0}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Priority Breakdown */}
        <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 dark:text-zinc-100 flex items-center gap-2">
              <AlertTriangle size={16} className="text-amber-500" />
              <span>Priority Load Distribution</span>
            </h3>
            <span className="text-[11px] font-mono text-slate-400 font-bold">
              Severity breakdown
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40">
              <span className="text-[10px] font-extrabold text-rose-600 dark:text-rose-400 uppercase tracking-wider">
                Urgent Blocker
              </span>
              <p className="text-2xl font-black text-rose-700 dark:text-rose-300 mt-1">
                {priorityBreakdown.urgent}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40">
              <span className="text-[10px] font-extrabold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                High Priority
              </span>
              <p className="text-2xl font-black text-amber-700 dark:text-amber-300 mt-1">
                {priorityBreakdown.high}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/40">
              <span className="text-[10px] font-extrabold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                Medium Standard
              </span>
              <p className="text-2xl font-black text-indigo-700 dark:text-indigo-300 mt-1">
                {priorityBreakdown.medium}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700/80">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
                Low Maintenance
              </span>
              <p className="text-2xl font-black text-slate-800 dark:text-zinc-200 mt-1">
                {priorityBreakdown.low}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 4. MEMBER CONTRIBUTION LEADERBOARD */}
      <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900 dark:text-zinc-100 flex items-center gap-2">
            <Users size={16} className="text-indigo-600 dark:text-indigo-400" />
            <span>Member Throughput & Individual Contribution</span>
          </h3>
          <span className="text-[11px] font-mono text-slate-400 font-bold">
            {memberContributions.length} active member{memberContributions.length !== 1 ? 's' : ''}
          </span>
        </div>

        {memberContributions.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">
            No member assignments recorded for this team yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-zinc-800 text-xs">
            {memberContributions.map((m) => {
              const completionPct =
                m.assigned > 0 ? Math.round((m.completed / m.assigned) * 100) : 100;
              return (
                <div key={m.email} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {m.avatar ? (
                      <img
                        src={m.avatar}
                        alt={m.name}
                        className="w-9 h-9 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-zinc-700"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                        {m.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="truncate">
                      <p className="font-bold text-slate-900 dark:text-white truncate">{m.name}</p>
                      <p className="text-[10px] text-slate-400 truncate">
                        {m.email} • <span className="capitalize">{m.role || 'Member'}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 shrink-0">
                    <div className="text-right">
                      <span className="text-slate-400 text-[10px] block font-semibold uppercase">Assigned</span>
                      <span className="font-mono font-bold text-slate-800 dark:text-zinc-200">
                        {m.assigned}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-emerald-500 text-[10px] block font-semibold uppercase">Completed</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {m.completed}
                      </span>
                    </div>
                    {m.pointsCompleted !== undefined && (
                      <div className="text-right hidden sm:block">
                        <span className="text-purple-500 text-[10px] block font-semibold uppercase">Points</span>
                        <span className="font-mono font-bold text-purple-600 dark:text-purple-400">
                          {m.pointsCompleted}
                        </span>
                      </div>
                    )}
                    <div className="text-right min-w-[70px]">
                      <span className="text-slate-400 text-[10px] block font-semibold uppercase">Completion</span>
                      <span
                        className={`font-mono font-bold ${
                          completionPct >= 75
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : completionPct >= 40
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-amber-500'
                        }`}
                      >
                        {completionPct}%
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
