import React, { useState, useEffect } from 'react';
import { Sparkles, Zap, ShieldCheck, Activity } from 'lucide-react';

const EXECUTIVE_INSIGHTS = [
  {
    tag: 'Linear Flow',
    tip: 'High-performing engineering teams maintain WIP ≤ 2 tasks per engineer to maximize delivery velocity.',
  },
  {
    tag: 'Sprint Velocity',
    tip: 'Story points velocity stabilizes across consistent 2-week cadence cycles, reducing sprint spillover by 35%.',
  },
  {
    tag: 'Async Efficiency',
    tip: 'Writing explicit acceptance criteria and reproduction steps cuts PR/task review turnaround time in half.',
  },
  {
    tag: 'Deep Work',
    tip: 'Unbroken 50-minute focus blocks yield 2.4x higher output than fragmented intervals across the workday.',
  },
  {
    tag: 'Continuous Delivery',
    tip: 'Shipping small, well-isolated increments lowers regression risk and accelerates user feedback loops.',
  },
];

/**
 * High-fidelity, zero-layout-shift Skeleton Screen with optional Executive SaaS Telemetry Ticker.
 * Types: 'analytics' | 'dashboard' | 'todos' | 'calendar'
 */
export const PageSkeleton = ({ type = 'analytics', showTips = true }) => {
  const [insightIndex, setInsightIndex] = useState(0);
  const [fade, setFade] = useState(true);

  useEffect(() => {
    if (!showTips) return;
    const interval = setInterval(() => {
      setFade(false);
      setTimeout(() => {
        setInsightIndex((prev) => (prev + 1) % EXECUTIVE_INSIGHTS.length);
        setFade(true);
      }, 250);
    }, 4000);
    return () => clearInterval(interval);
  }, [showTips]);

  const activeInsight = EXECUTIVE_INSIGHTS[insightIndex];

  return (
    <div className="w-full space-y-6 animate-pulse select-none" aria-busy="true" aria-label="Loading content">
      {/* Executive Telemetry Ticker (Engaging, dignified SaaS advice while loading) */}
      {showTips && (
        <div className="w-full px-4 py-2.5 rounded-2xl bg-indigo-50/70 dark:bg-zinc-900/80 border border-indigo-100 dark:border-zinc-800/80 flex items-center justify-between gap-3 text-xs shadow-2xs transition-opacity duration-300">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-600 text-white font-extrabold text-[10px] shrink-0 tracking-wide uppercase">
              <Zap size={11} className="fill-white" />
              {activeInsight.tag}
            </span>
            <p
              className={`text-slate-600 dark:text-zinc-300 font-medium truncate text-xs transition-opacity duration-300 ${
                fade ? 'opacity-100' : 'opacity-0'
              }`}
            >
              {activeInsight.tip}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 text-[11px] font-mono font-semibold text-indigo-600 dark:text-indigo-400">
            <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping inline-block" />
            <span className="hidden sm:inline">Syncing telemetry...</span>
          </div>
        </div>
      )}

      {/* RENDER BY TYPE */}
      {type === 'analytics' && <AnalyticsSkeleton />}
      {type === 'dashboard' && <DashboardSkeleton />}
      {type === 'todos' && <TodosSkeleton />}
      {type === 'calendar' && <CalendarSkeleton />}
    </div>
  );
};

// 1. ANALYTICS SKELETON (Team Analytics & Personal Analytics)
const AnalyticsSkeleton = () => (
  <div className="space-y-6">
    {/* Header placeholder */}
    <div className="pb-3 border-b border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-2">
        <div className="h-3 w-28 bg-slate-200 dark:bg-zinc-800 rounded-md" />
        <div className="h-7 w-64 bg-slate-200 dark:bg-zinc-800 rounded-xl" />
        <div className="h-3 w-80 max-w-full bg-slate-100 dark:bg-zinc-800/60 rounded-md" />
      </div>
      <div className="flex items-center gap-2">
        <div className="h-8 w-24 bg-slate-200 dark:bg-zinc-800 rounded-xl" />
        <div className="h-8 w-32 bg-slate-200 dark:bg-zinc-800 rounded-xl" />
      </div>
    </div>

    {/* 4 Metric KPI Cards */}
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <div className="h-3 w-20 bg-slate-200 dark:bg-zinc-800 rounded" />
            <div className="w-7 h-7 rounded-xl bg-slate-100 dark:bg-zinc-800" />
          </div>
          <div className="h-8 w-16 bg-slate-200 dark:bg-zinc-800 rounded-lg" />
          <div className="h-2.5 w-32 bg-slate-100 dark:bg-zinc-800/60 rounded" />
        </div>
      ))}
    </div>

    {/* Distribution Cards */}
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Execution Status Breakdown */}
      <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
        <div className="flex justify-between items-center">
          <div className="h-4 w-44 bg-slate-200 dark:bg-zinc-800 rounded" />
          <div className="h-3 w-16 bg-slate-100 dark:bg-zinc-800 rounded" />
        </div>
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-1.5">
              <div className="flex justify-between">
                <div className="h-3 w-24 bg-slate-100 dark:bg-zinc-800 rounded" />
                <div className="h-3 w-12 bg-slate-100 dark:bg-zinc-800 rounded" />
              </div>
              <div className="h-2 w-full bg-slate-100 dark:bg-zinc-800 rounded-full" />
            </div>
          ))}
        </div>
      </div>

      {/* Priority Distribution Grid */}
      <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
        <div className="h-4 w-36 bg-slate-200 dark:bg-zinc-800 rounded" />
        <div className="grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 space-y-2 text-center flex flex-col items-center justify-center"
            >
              <div className="h-2.5 w-14 bg-slate-200 dark:bg-zinc-700 rounded" />
              <div className="h-6 w-10 bg-slate-200 dark:bg-zinc-700 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>

    {/* Leaderboard / Contributor Table */}
    <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
      <div className="h-4 w-52 bg-slate-200 dark:bg-zinc-800 rounded" />
      <div className="space-y-3 divide-y divide-slate-100 dark:divide-zinc-800/80">
        {[1, 2, 3].map((i) => (
          <div key={i} className="pt-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-zinc-800" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-28 bg-slate-200 dark:bg-zinc-800 rounded" />
                <div className="h-2.5 w-40 bg-slate-100 dark:bg-zinc-800/60 rounded" />
              </div>
            </div>
            <div className="flex items-center gap-6">
              <div className="h-4 w-12 bg-slate-200 dark:bg-zinc-800 rounded" />
              <div className="h-4 w-12 bg-slate-200 dark:bg-zinc-800 rounded" />
              <div className="h-4 w-12 bg-slate-200 dark:bg-zinc-800 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

// 2. DASHBOARD SKELETON
const DashboardSkeleton = () => (
  <div className="space-y-6">
    <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-2">
        <div className="h-7 w-48 bg-slate-200 dark:bg-zinc-800 rounded-xl" />
        <div className="h-3.5 w-72 bg-slate-100 dark:bg-zinc-800/60 rounded-md" />
      </div>
      <div className="flex gap-2">
        <div className="h-9 w-28 bg-slate-200 dark:bg-zinc-800 rounded-xl" />
        <div className="h-9 w-32 bg-slate-200 dark:bg-zinc-800 rounded-xl" />
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div
          key={i}
          className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-3 min-h-[180px]"
        >
          <div className="flex justify-between items-center">
            <div className="h-4 w-32 bg-slate-200 dark:bg-zinc-800 rounded" />
            <div className="w-5 h-5 rounded-lg bg-slate-100 dark:bg-zinc-800" />
          </div>
          <div className="space-y-2 pt-2">
            <div className="h-10 w-full bg-slate-100 dark:bg-zinc-800/50 rounded-xl" />
            <div className="h-10 w-full bg-slate-100 dark:bg-zinc-800/50 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

// 3. TODOS SKELETON
const TodosSkeleton = () => (
  <div className="space-y-4">
    <div className="h-12 w-full rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((col) => (
        <div
          key={col}
          className="p-4 rounded-3xl bg-slate-50/70 dark:bg-zinc-900/60 border border-slate-200/80 dark:border-zinc-800 min-h-[400px] space-y-3"
        >
          <div className="flex justify-between items-center pb-2 border-b border-slate-200 dark:border-zinc-800">
            <div className="h-4 w-24 bg-slate-200 dark:bg-zinc-800 rounded" />
            <div className="w-6 h-6 rounded-lg bg-slate-200 dark:bg-zinc-800" />
          </div>
          {[1, 2].map((card) => (
            <div
              key={card}
              className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-2"
            >
              <div className="h-3 w-16 bg-slate-200 dark:bg-zinc-800 rounded" />
              <div className="h-4 w-full bg-slate-100 dark:bg-zinc-800 rounded" />
              <div className="flex justify-between items-center pt-2">
                <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-zinc-800" />
                <div className="h-3 w-12 bg-slate-100 dark:bg-zinc-800 rounded" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  </div>
);

// 4. CALENDAR SKELETON
const CalendarSkeleton = () => (
  <div className="space-y-4">
    <div className="h-14 w-full rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800" />
    <div className="grid grid-cols-7 gap-2">
      {Array.from({ length: 28 }).map((_, i) => (
        <div
          key={i}
          className="h-28 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-2 space-y-2"
        >
          <div className="h-3 w-5 bg-slate-200 dark:bg-zinc-800 rounded" />
          {i % 3 === 0 && <div className="h-4 w-full bg-indigo-50 dark:bg-indigo-950/40 rounded-lg" />}
        </div>
      ))}
    </div>
  </div>
);
