import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Sparkles,
  FileText,
  CheckSquare,
  Calendar,
  AlarmClock,
  Timer,
  BarChart3,
  Users,
  Building2,
  Shield,
  Layers,
  Zap,
  Globe,
  Sun,
  Moon,
  ChevronRight,
  Eye,
  Lock,
  Share2,
  Sliders,
  Play,
  Flame,
  Smartphone,
  Download,
  Apple,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { Logo, LogoIcon } from '../../components/Common/Logo';

export const LandingPage = () => {
  const { user, isAuthenticated } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('notes');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const PREVIEW_TABS = [
    {
      id: 'notes',
      label: 'Notes & Docs',
      icon: FileText,
      tagline: 'Notion-style rich text with banner cropping & real-time collaboration',
    },
    {
      id: 'tasks',
      label: 'Tasks & Projects',
      icon: CheckSquare,
      tagline: 'Priorities, deadlines, team assignments, and Kanban execution',
    },
    {
      id: 'calendar',
      label: 'Calendar & Alarms',
      icon: Calendar,
      tagline: 'Multi-day scheduling paired with customizable auditory alarms',
    },
    {
      id: 'team',
      label: 'Team & Enterprise',
      icon: Users,
      tagline: 'Shared team workspaces, member roles, and cross-team analytics',
    },
  ];

  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 selection:bg-indigo-100 selection:text-indigo-900 dark:selection:bg-indigo-900 dark:selection:text-indigo-200 transition-colors">
      {/* 1. TOP NOTION-INSPIRED NAVIGATION */}
      <header className="sticky top-0 z-50 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-zinc-800/80 transition-colors">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-15 sm:h-16 flex items-center justify-between">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <Logo size={32} showText={true} badge="2.0" textClassName="text-base sm:text-lg" />
          </Link>

          {/* Nav Links (Desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600 dark:text-zinc-400">
            <a href="#download-app" className="hover:text-slate-900 dark:hover:text-white transition flex items-center gap-1.5">
              <Smartphone size={15} className="text-indigo-600 dark:text-indigo-400" />
              <span>Mobile App</span>
            </a>
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition">
              Features
            </a>
            <a href="#solutions" className="hover:text-slate-900 dark:hover:text-white transition">
              Solutions
            </a>
            <Link to="/pricing" className="hover:text-slate-900 dark:hover:text-white transition flex items-center gap-1">
              <span>Pricing & Plans</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-200 dark:border-emerald-800/40">
                100% Free
              </span>
            </Link>
          </nav>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
              title="Toggle theme"
            >
              {isDark ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="px-3 sm:px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-bold flex items-center gap-1 sm:gap-1.5 shadow-sm transition"
              >
                <span>Dashboard</span>
                <ArrowRight size={13} />
              </Link>
            ) : (
              <>
                <Link
                  to="/auth?mode=login"
                  className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800/60 transition"
                >
                  Log In
                </Link>
                <Link
                  to="/auth?mode=register"
                  className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm hover:shadow transition flex items-center gap-1 sm:gap-1.5 shrink-0"
                >
                  <span>Get Free</span>
                  <ArrowRight size={13} />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 2. HERO SECTION */}
      <section className="relative pt-8 pb-14 sm:pt-20 sm:pb-28 overflow-hidden">
        {/* Subtle radial ambient glows */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[320px] sm:w-[600px] h-[250px] sm:h-[350px] bg-indigo-500/10 dark:bg-indigo-500/5 blur-[90px] sm:blur-[120px] rounded-full pointer-events-none" />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 space-y-4 sm:space-y-6">
          {/* Logo Brand Emblem */}
          <div className="flex justify-center mb-1">
            <div className="relative group">
              <div className="absolute -inset-2 rounded-3xl bg-gradient-to-r from-red-500 via-green-500 via-amber-400 to-blue-500 opacity-25 group-hover:opacity-50 blur-lg transition duration-700 animate-pulse" />
              <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white p-2 shadow-xl border border-slate-200/90 dark:border-zinc-700/80 flex items-center justify-center transform group-hover:scale-105 transition duration-300">
                <img
                  src="/logo.png"
                  alt="Seyal Logo"
                  className="w-full h-full object-contain select-none"
                />
              </div>
            </div>
          </div>

          {/* Pill Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xs max-w-full">
            <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-zinc-300 truncate">
              Seyal 2.0 • Unified Productivity Platform
            </span>
          </div>

          {/* Main Notion-Style Headline (Responsive sizes for mobile) */}
          <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-black tracking-tight text-slate-900 dark:text-white leading-[1.12] sm:leading-[1.08]">
            Think, write, organize, and execute together.
          </h1>

          {/* Subtitle */}
          <p className="max-w-2xl mx-auto text-sm sm:text-base md:text-lg text-slate-600 dark:text-zinc-400 font-normal leading-relaxed px-2">
            Seyal unites your private focus, Notion-grade documents, task manager, calendar, alarms, and team collaboration into one seamless workspace.
          </p>

          {/* 4 Pillars of Seyal Logo Identity (Mobile responsive grid) */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2 pt-1 max-w-md sm:max-w-xl mx-auto px-2">
            <span className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-900/40">
              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" /> Focus & Tasks
            </span>
            <span className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/40">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" /> Habit Streaks
            </span>
            <span className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-900/40">
              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" /> Time & Alarms
            </span>
            <span className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-900/40">
              <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" /> Notes & Docs
            </span>
          </div>

          {/* Dual CTAs (Full width and thumb-friendly on mobile) */}
          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 max-w-sm sm:max-w-none mx-auto">
            <Link
              to={isAuthenticated ? '/dashboard' : '/auth?mode=register'}
              className="px-6 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 group active:scale-95"
            >
              <span>{isAuthenticated ? 'Open Dashboard' : 'Get Started Free'}</span>
              <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
            </Link>

            <Link
              to="/pricing"
              className="px-6 py-3.5 rounded-2xl bg-slate-100 dark:bg-zinc-900 hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-200 font-bold text-sm border border-slate-200 dark:border-zinc-800 shadow-2xs transition flex items-center justify-center gap-2 active:scale-95"
            >
              <span>Explore All 3 Plans</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 font-extrabold">
                ₹0 Free
              </span>
            </Link>
          </div>

          <p className="text-[11px] sm:text-xs text-slate-400 dark:text-zinc-500 pt-1">
            No credit card required • Instant setup • Private personal space included
          </p>
        </div>

        {/* 3. INTERACTIVE PRODUCT PREVIEW SHOWCASE */}
        <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 mt-10 sm:mt-16 relative z-10">
          {/* Switcher Tabs (Scrollable on small phones) */}
          <div className="flex items-center gap-1.5 p-1.5 max-w-2xl mx-auto bg-slate-100 dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 mb-4 sm:mb-6 overflow-x-auto no-scrollbar">
            {PREVIEW_TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-sm border border-slate-200/60 dark:border-zinc-700'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon size={14} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Mock Window Container */}
          <div className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 shadow-2xl overflow-hidden backdrop-blur-xl">
            {/* Multi-Color Brand Hairline Top Accent */}
            <div className="h-1 w-full bg-gradient-to-r from-red-500 via-green-500 via-amber-400 to-blue-500" />

            {/* Window Titlebar */}
            <div className="h-10 px-3 sm:px-4 bg-slate-100/90 dark:bg-zinc-950/80 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span className="ml-1 sm:ml-2 font-mono text-[10px] sm:text-[11px] text-slate-400 dark:text-zinc-500">
                  app.seyal.workspace / {activeTab}
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-2 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                <span>{PREVIEW_TABS.find((t) => t.id === activeTab)?.tagline}</span>
              </div>
            </div>

            {/* Window Content Display */}
            <div className="p-4 sm:p-8 min-h-[320px] sm:min-h-[380px] flex flex-col justify-center">
              {activeTab === 'notes' && (
                <div className="space-y-3 sm:space-y-4 max-w-3xl mx-auto w-full animate-fadeIn">
                  {/* Mock Note Banner */}
                  <div className="h-20 sm:h-28 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 relative p-3 sm:p-4 flex items-end shadow-xs">
                    <span className="text-2xl sm:text-3xl bg-white dark:bg-zinc-900 p-1.5 sm:p-2 rounded-2xl shadow-sm">
                      🚀
                    </span>
                  </div>
                  <div>
                    <h3 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white leading-tight">
                      Q4 Strategic Roadmap & Architecture
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-400 mt-1">
                      Edited 2m ago by Alex Johnson • 3 Collaborators with live edit access
                    </p>
                  </div>
                  <div className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-zinc-300">
                    <p className="font-semibold text-slate-900 dark:text-zinc-100">
                      Key Deliverables & Objectives
                    </p>
                    <div className="space-y-1.5 pl-2 border-l-2 border-indigo-500">
                      <div className="flex items-center gap-2 text-xs">
                        <input type="checkbox" defaultChecked className="rounded text-indigo-600" readOnly />
                        <span className="line-through text-slate-400">Deploy high-performance Redis cache layer</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <input type="checkbox" defaultChecked className="rounded text-indigo-600" readOnly />
                        <span className="line-through text-slate-400">Enterprise multi-team workspace migration</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <input type="checkbox" className="rounded text-indigo-600" readOnly />
                        <span>Interactive canvas cropper with 3:1 banner recommendation</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'tasks' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 max-w-4xl mx-auto w-full animate-fadeIn">
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 space-y-2.5 sm:space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-zinc-300">
                      <span>To-Do (4)</span>
                      <span className="w-2 h-2 rounded-full bg-slate-400" />
                    </div>
                    <div className="p-3 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-700 shadow-2xs space-y-1.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                        High Priority
                      </span>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">Review Security Audits</p>
                      <p className="text-[10px] sm:text-[11px] text-slate-400">Assigned to Sarah M. • Due Tomorrow</p>
                    </div>
                  </div>

                  <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 space-y-2.5 sm:space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold text-amber-600 dark:text-amber-400">
                      <span>In Progress (2)</span>
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                    </div>
                    <div className="p-3 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-700 shadow-2xs space-y-1.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                        Development
                      </span>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">Implement Team Analytics</p>
                      <p className="text-[10px] sm:text-[11px] text-slate-400">Assigned to Dev Squad • 75% complete</p>
                    </div>
                  </div>

                  <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 space-y-2.5 sm:space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      <span>Completed (8)</span>
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    </div>
                    <div className="p-3 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-700 shadow-2xs space-y-1.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                        Done
                      </span>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">Notion Landing Page Design</p>
                      <p className="text-[10px] sm:text-[11px] text-emerald-600">Shipped with 0 defects</p>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'calendar' && (
                <div className="max-w-3xl mx-auto w-full space-y-4 animate-fadeIn">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-zinc-800">
                    <div>
                      <h4 className="font-bold text-base text-slate-900 dark:text-white">
                        Synchronized Team Calendar & Reminders
                      </h4>
                      <p className="text-xs text-slate-400">Automatic alarms with synthesized audio chimes</p>
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 text-xs font-bold">
                      Today: Nov 11, 2026
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200 dark:border-zinc-700 flex items-start gap-3">
                      <div className="p-2.5 rounded-xl bg-indigo-600 text-white shrink-0">
                        <Calendar size={16} />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">Sprint Retrospective</p>
                        <p className="text-[11px] text-slate-400">10:00 AM - 11:00 AM • Google Meet</p>
                        <span className="inline-block mt-2 text-[10px] px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold">
                          All Team Members
                        </span>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200 dark:border-zinc-700 flex items-start gap-3">
                      <div className="p-2.5 rounded-xl bg-amber-500 text-white shrink-0">
                        <AlarmClock size={16} />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">Product Launch Chime</p>
                        <p className="text-[11px] text-slate-400">02:30 PM • Sound: Ascending Harmony</p>
                        <span className="inline-block mt-2 text-[10px] px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 font-bold">
                          Alarm Armed 🔔
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'team' && (
                <div className="max-w-3xl mx-auto w-full space-y-4 animate-fadeIn">
                  <div className="p-5 rounded-3xl bg-gradient-to-tr from-indigo-900 to-slate-900 text-white shadow-xl flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                        Enterprise Multi-Team Governance
                      </span>
                      <h4 className="text-lg font-black mt-0.5">Seyal Engineering & Design Teams</h4>
                      <p className="text-xs text-slate-300 mt-1">
                        42 active members across 4 squads • 94% on-time milestone delivery
                      </p>
                    </div>
                    <div className="hidden sm:flex items-center -space-x-2">
                      {['A', 'J', 'S', 'D', 'M'].map((letter, i) => (
                        <div
                          key={i}
                          className="w-8 h-8 rounded-full bg-indigo-600 border-2 border-white dark:border-zinc-900 text-white text-xs font-bold flex items-center justify-center shadow-sm"
                        >
                          {letter}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
                      <p className="text-lg font-black text-indigo-600 dark:text-indigo-400">328</p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-semibold">Tasks Completed</p>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
                      <p className="text-lg font-black text-emerald-600 dark:text-emerald-400">100%</p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-semibold">Private Personal Isolation</p>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
                      <p className="text-lg font-black text-purple-600 dark:text-purple-400">4 Squads</p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-semibold">Central Management</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4. VALUE PROPOSITION PILLARS */}
      <section id="features" className="py-12 sm:py-20 bg-slate-50/70 dark:bg-zinc-900/40 border-y border-slate-200/80 dark:border-zinc-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-14 space-y-2.5 sm:space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              High-Craft Engineering
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
              Crafted for individual focus. Built for enterprise scale.
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
              Unlike clunky legacy tools, Seyal delivers instant responsiveness, offline-readiness, and uncompromising privacy.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {/* Pillar 1 */}
            <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-3 sm:space-y-4">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                <Shield size={22} />
              </div>
              <h3 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white">
                Personal Workspace Stays 100% Private
              </h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                Even when invited to a Team or Enterprise workspace, every member gets their own private sandbox. Your personal habits, private notes, and focus timer logs are never visible to admins.
              </p>
              <div className="pt-2 flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 size={14} />
                <span>Zero cross-contamination</span>
              </div>
            </div>

            {/* Pillar 2 */}
            <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-3 sm:space-y-4">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                <Layers size={22} />
              </div>
              <h3 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white">
                Notion-Style Rich Docs & Collaboration
              </h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                Full-featured WYSIWYG editing with bold, italic, highlights, code blocks, checklists, and 3:1 custom banner crop recommendations. Share with edit or view-only access at the click of a button.
              </p>
              <div className="pt-2 flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                <CheckCircle2 size={14} />
                <span>Public URLs & internal sharing</span>
              </div>
            </div>

            {/* Pillar 3 */}
            <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-3 sm:space-y-4">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
                <Building2 size={22} />
              </div>
              <h3 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white">
                Multi-Team Governance & Analytics
              </h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                Effortlessly manage multiple departments. Appoint Team Leads, transfer members between squads, broadcast organization-wide announcements, and track cross-team velocity in real time.
              </p>
              <div className="pt-2 flex items-center gap-1.5 text-xs font-bold text-purple-600 dark:text-purple-400">
                <CheckCircle2 size={14} />
                <span>Centralized org administration</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. THE 3 PLANS PREVIEW SECTION */}
      <section id="solutions" className="py-12 sm:py-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-8 sm:mb-12">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Scalable Tiers
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight mt-1">
              Choose the tier that matches your mission
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1">
              All three plans are completely free of cost during our beta launch. Select any plan to unlock full access.
            </p>
          </div>

          <Link
            to="/pricing"
            className="w-full sm:w-auto text-center px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm hover:scale-105 transition shrink-0"
          >
            <span>View Full Pricing Matrix</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        {/* 3 Plan Cards Snapshot */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
          {/* Plan 1: Individual */}
          <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 flex flex-col justify-between hover:border-slate-300 dark:hover:border-zinc-700 transition shadow-2xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Individual</span>
                <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">₹0 Free</span>
              </div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white">Solo Focus</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                For individuals seeking razor-sharp personal productivity and daily execution.
              </p>
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-zinc-800 text-xs text-slate-700 dark:text-zinc-300">
                <div className="flex items-center gap-2"><CheckCircle2 size={13} className="text-emerald-500" /> Private personal workspace</div>
                <div className="flex items-center gap-2"><CheckCircle2 size={13} className="text-emerald-500" /> Notion-grade notes & docs</div>
                <div className="flex items-center gap-2"><CheckCircle2 size={13} className="text-emerald-500" /> Habits, alarms & calendar</div>
                <div className="flex items-center gap-2"><CheckCircle2 size={13} className="text-emerald-500" /> Focus timer with audio noise</div>
              </div>
            </div>
            <Link
              to="/pricing"
              className="mt-6 w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-900 dark:text-white text-xs font-bold text-center block transition"
            >
              Choose Individual
            </Link>
          </div>

          {/* Plan 2: Team */}
          <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-indigo-50/40 dark:bg-indigo-950/20 border-2 border-indigo-600 flex flex-col justify-between shadow-lg relative">
            <div className="absolute -top-3 right-6 px-2.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black tracking-wide uppercase">
              Popular for Teams
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Team Plan</span>
                <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">₹0 Free</span>
              </div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white">Single Team Hub</h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                Create one team workspace with email invites, shared dashboard, and task assignment.
              </p>
              <div className="space-y-2 pt-2 border-t border-indigo-100 dark:border-indigo-900/60 text-xs text-slate-700 dark:text-zinc-300">
                <div className="flex items-center gap-2"><CheckCircle2 size={13} className="text-indigo-600" /> Everything in Individual, plus:</div>
                <div className="flex items-center gap-2"><CheckCircle2 size={13} className="text-indigo-600" /> Shared team dashboard & calendar</div>
                <div className="flex items-center gap-2"><CheckCircle2 size={13} className="text-indigo-600" /> Assign tasks with priorities & deadlines</div>
                <div className="flex items-center gap-2"><CheckCircle2 size={13} className="text-indigo-600" /> Member roles: Admin, Lead, Member</div>
                <div className="flex items-center gap-2"><CheckCircle2 size={13} className="text-indigo-600" /> Shared notes, files & discussions</div>
              </div>
            </div>
            <Link
              to="/pricing"
              className="mt-6 w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold text-center block shadow-sm transition"
            >
              Choose Team Plan
            </Link>
          </div>

          {/* Plan 3: Enterprise */}
          <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 flex flex-col justify-between hover:border-slate-300 dark:hover:border-zinc-700 transition shadow-2xs">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">Enterprise</span>
                <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">₹0 Free</span>
              </div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white">Multi-Team Org</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Centralized management across multiple teams with cross-team analytics and controls.
              </p>
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-zinc-800 text-xs text-slate-700 dark:text-zinc-300">
                <div className="flex items-center gap-2"><CheckCircle2 size={13} className="text-purple-600" /> Everything in Team Plan, plus:</div>
                <div className="flex items-center gap-2"><CheckCircle2 size={13} className="text-purple-600" /> Create & govern multiple teams</div>
                <div className="flex items-center gap-2"><CheckCircle2 size={13} className="text-purple-600" /> Transfer members between teams</div>
                <div className="flex items-center gap-2"><CheckCircle2 size={13} className="text-purple-600" /> Organization-wide calendar & alerts</div>
                <div className="flex items-center gap-2"><CheckCircle2 size={13} className="text-purple-600" /> Compare cross-team productivity</div>
              </div>
            </div>
            <Link
              to="/pricing"
              className="mt-6 w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-bold text-center block transition shadow-sm"
            >
              Choose Enterprise
            </Link>
          </div>
        </div>
      </section>

      {/* 6. NATIVE MOBILE APP (REACT NATIVE APK & IOS) */}
      <section id="download-app" className="py-14 sm:py-20 bg-slate-50 dark:bg-zinc-900/60 border-t border-b border-slate-200 dark:border-zinc-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-br from-indigo-900 via-slate-900 to-zinc-950 rounded-3xl p-6 sm:p-12 text-white shadow-2xl border border-indigo-500/20 relative overflow-hidden">
            {/* Ambient glows */}
            <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 blur-[100px] pointer-events-none rounded-full" />
            <div className="absolute bottom-0 left-0 w-96 h-96 bg-emerald-500/10 blur-[100px] pointer-events-none rounded-full" />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-bold">
                  <Smartphone size={14} />
                  <span>React Native • Android APK & iOS</span>
                </div>

                <h2 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                  Carry your entire productivity OS right in your pocket.
                </h2>

                <p className="text-slate-300 text-xs sm:text-sm leading-relaxed max-w-xl">
                  Built natively from the ground up for high-speed touch interactions. Lightning-fast task check-ins, Notion-grade offline notes, habit streaks, full-screen Pomodoro focus timer, and auditory alarms synced across all devices with AWS Lambda.
                </p>

                <div className="grid grid-cols-2 gap-3 pt-2 text-xs font-semibold text-slate-200">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                    <span>Real-time AWS Cloud Sync</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                    <span>Native Smooth Gestures</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                    <span>Vibration & Sound Feedback</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                    <span>100% Free & Open Ecosystem</span>
                  </div>
                </div>

                {/* Download Actions */}
                <div className="pt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <a
                    href="https://github.com/AravindhPrabu2005/Seyal/releases/download/android-latest/app-release.apk"
                    className="px-6 py-3.5 rounded-2xl bg-indigo-500 hover:bg-indigo-400 text-white font-black text-sm shadow-lg shadow-indigo-500/25 transition flex items-center justify-center gap-2.5 active:scale-95 group"
                  >
                    <Download size={18} className="group-hover:translate-y-0.5 transition-transform" />
                    <div className="text-left">
                      <div className="text-[10px] text-indigo-100 font-semibold uppercase leading-none">Direct Download</div>
                      <div className="text-sm font-black leading-tight">Android APK (.apk)</div>
                    </div>
                  </a>

                  <a
                    href="https://github.com/AravindhPrabu2005/Seyal/tree/main/mobile"
                    target="_blank"
                    rel="noreferrer"
                    className="px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm border border-white/10 backdrop-blur-md transition flex items-center justify-center gap-2.5 active:scale-95"
                  >
                    <Smartphone size={18} />
                    <div className="text-left">
                      <div className="text-[10px] text-slate-300 font-semibold uppercase leading-none">Universal Native</div>
                      <div className="text-sm font-black leading-tight">iOS & Android Source</div>
                    </div>
                  </a>
                </div>

                <p className="text-[11px] text-slate-400">
                  Version 2.0.0 Native • Signed Universal Release • Compatible with Android 8.0+ & iOS 14+
                </p>
              </div>

              {/* Phone Mockup Graphic */}
              <div className="lg:col-span-5 flex justify-center">
                <div className="relative w-64 sm:w-72 bg-zinc-900 border-4 border-zinc-700 rounded-[40px] p-3 shadow-2xl">
                  {/* Speaker Notch */}
                  <div className="w-20 h-4 bg-zinc-800 rounded-full mx-auto mb-3" />
                  
                  {/* Screen Content Preview */}
                  <div className="bg-slate-900 rounded-[30px] p-4 space-y-3 border border-zinc-800">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-indigo-600 flex items-center justify-center text-[10px] font-black">S</div>
                        <span className="text-xs font-bold text-white">Seyal Mobile</span>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono">AWS LIVE</span>
                    </div>

                    <div className="bg-zinc-800/80 p-2.5 rounded-xl border border-zinc-700/60">
                      <div className="text-[10px] text-slate-400">Daily Streak</div>
                      <div className="text-sm font-extrabold text-amber-400">🔥 12 Days Unbroken</div>
                    </div>

                    <div className="bg-zinc-800/80 p-2.5 rounded-xl border border-zinc-700/60 space-y-1.5">
                      <div className="text-[10px] text-slate-400">Next Priority Task</div>
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span className="w-3.5 h-3.5 rounded bg-emerald-500 text-[9px] flex items-center justify-center text-black font-black">✓</span>
                        <span>Deploy cross-platform mobile</span>
                      </div>
                    </div>

                    <div className="bg-indigo-950/60 p-2.5 rounded-xl border border-indigo-800/40 text-center">
                      <div className="text-lg font-black text-white">25:00</div>
                      <div className="text-[9px] font-bold text-indigo-300 uppercase tracking-wide">Deep Focus Interval</div>
                    </div>

                    {/* Bottom Nav Simulation */}
                    <div className="pt-2 border-t border-zinc-800 flex justify-between text-[11px] text-slate-400 px-2">
                      <span className="text-indigo-400 font-bold">Tasks</span>
                      <span>Docs</span>
                      <span>Habits</span>
                      <span>Focus</span>
                      <span>Profile</span>
                    </div>
                  </div>
                  {/* Home indicator bar */}
                  <div className="w-24 h-1 bg-zinc-600 rounded-full mx-auto mt-3" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. BOTTOM CALL TO ACTION */}
      <section className="relative bg-slate-900 text-white overflow-hidden">
        {/* Multi-Color Brand Hairline Top Accent */}
        <div className="h-1 w-full bg-gradient-to-r from-red-500 via-green-500 via-amber-400 to-blue-500" />
        
        {/* Ambient Radial Glows Matching Logo 4-Colors */}
        <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-72 h-72 bg-red-500/10 blur-[100px] pointer-events-none rounded-full" />
        <div className="absolute top-1/2 right-1/4 -translate-y-1/2 w-72 h-72 bg-blue-500/10 blur-[100px] pointer-events-none rounded-full" />

        <div className="py-14 sm:py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5 sm:space-y-6 relative z-10">
          {/* Official Seyal Logo with 4-Color Ambient Aura */}
          <div className="flex justify-center">
            <div className="relative group">
              <div className="absolute -inset-2 rounded-3xl bg-gradient-to-r from-red-500 via-green-500 via-amber-400 to-blue-500 opacity-40 group-hover:opacity-75 blur-xl transition duration-500" />
              <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white p-2 shadow-2xl flex items-center justify-center transform group-hover:scale-105 transition duration-300">
                <img
                  src="/logo.png"
                  alt="Seyal Logo"
                  className="w-full h-full object-contain select-none"
                />
              </div>
            </div>
          </div>

          <h2 className="text-2xl sm:text-4xl md:text-5xl font-black tracking-tight leading-tight">
            Ready to upgrade your personal and team workflow?
          </h2>
          <p className="text-slate-400 max-w-xl mx-auto text-xs sm:text-base">
            Join thousands of professionals, makers, and squads using Seyal for peak focus, organized documents, and execution.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 max-w-sm sm:max-w-none mx-auto">
            <Link
              to={isAuthenticated ? '/dashboard' : '/auth?mode=register'}
              className="px-6 py-3.5 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2 active:scale-95"
            >
              <span>{isAuthenticated ? 'Open Seyal Workspace' : 'Get Started Free'}</span>
              <ArrowRight size={16} />
            </Link>
            <Link
              to="/pricing"
              className="px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm backdrop-blur-sm transition flex items-center justify-center gap-2 active:scale-95"
            >
              <span>Compare All 3 Plans</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 7. FOOTER */}
      <footer className="border-t border-slate-200 dark:border-zinc-800 py-8 sm:py-12 bg-white dark:bg-zinc-950 text-xs text-slate-500 dark:text-zinc-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="flex items-center gap-3">
            <Logo size={26} showText={true} />
            <span>•</span>
            <span>செயல் — Unified Action & Peak Execution</span>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-4 sm:gap-6 font-medium">
            <Link to="/pricing" className="hover:text-slate-900 dark:hover:text-white transition">
              Pricing Plans
            </Link>
            <a href="#download-app" className="hover:text-slate-900 dark:hover:text-white transition flex items-center gap-1.5">
              <Smartphone size={15} className="text-indigo-600 dark:text-indigo-400" />
              <span>Mobile App</span>
            </a>
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition">
              Features
            </a>
            <Link to="/auth" className="hover:text-slate-900 dark:hover:text-white transition">
              Sign In
            </Link>
            <span>© {new Date().getFullYear()} Seyal Inc.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
