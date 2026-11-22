import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Check,
  Minus,
  Sparkles,
  ArrowRight,
  Shield,
  ShieldAlert,
  Users,
  Building2,
  User,
  CheckCircle2,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  FileText,
  Calendar,
  CheckSquare,
  BarChart3,
  AlarmClock,
  Layers,
  Lock,
  Globe,
  Sun,
  Moon,
  Info,
  Archive,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useNotification } from '../../context/NotificationContext';
import { useTheme } from '../../context/ThemeContext';
import { Logo } from '../../components/Common/Logo';
import { sounds } from '../../utils/audio';

export const PricingPage = () => {
  const { user, isAuthenticated, updatePlan } = useAuth();
  const { teams, activeTeam, refreshTeams, refreshOrgs, switchWorkspace } = useWorkspace();
  const { toast } = useNotification();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const currentPlan = user?.plan || 'individual';
  const [billingAudience, setBillingAudience] = useState('all'); // 'all' | 'personal' | 'business'
  const [switchingTo, setSwitchingTo] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);
  const [selectedKeepTeamId, setSelectedKeepTeamId] = useState(null);
  const [expandedFaq, setExpandedFaq] = useState(0);

  // Close modal on Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && confirmModal) {
        setConfirmModal(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmModal]);

  // Handle plan choice
  const handleSelectPlan = async (planKey) => {
    sounds.playClick();
    if (!isAuthenticated) {
      // Redirect visitor to register with this plan preselected
      navigate(`/auth?mode=register&plan=${planKey}`);
      return;
    }

    if (currentPlan === planKey) {
      toast(`You are already on the ${planKey.toUpperCase()} Plan.`, 'info');
      return;
    }

    // Default keepTeamId if downgrading enterprise -> team
    if (currentPlan === 'enterprise' && planKey === 'team' && teams && teams.length > 0) {
      setSelectedKeepTeamId(activeTeam?._id || teams[0]._id);
    }

    // Open confirmation modal
    setConfirmModal(planKey);
  };

  const handleConfirmPlanSwitch = async () => {
    if (!confirmModal) return;
    setSwitchingTo(confirmModal);
    try {
      const options = {};
      if (currentPlan === 'enterprise' && confirmModal === 'team' && selectedKeepTeamId) {
        options.keepTeamId = selectedKeepTeamId;
      }
      const res = await updatePlan(confirmModal, options);
      sounds.playSuccess();
      toast(res.message || `Switched to ${confirmModal.toUpperCase()} Plan! 🎉`, 'success');

      // Refresh workspaces to reflect the updated team / org linking
      await Promise.all([
        refreshTeams ? refreshTeams() : Promise.resolve(),
        refreshOrgs ? refreshOrgs() : Promise.resolve(),
      ]);

      // Route smoothly to the corresponding home
      if (confirmModal === 'enterprise') {
        if (switchWorkspace) switchWorkspace('enterprise');
        navigate('/enterprise/dashboard');
      } else if (confirmModal === 'team') {
        const teamIdToActivate = selectedKeepTeamId || activeTeam?._id;
        if (switchWorkspace) switchWorkspace('team', teamIdToActivate);
        navigate('/team/dashboard');
      } else {
        if (switchWorkspace) switchWorkspace('personal');
        navigate('/dashboard');
      }
    } catch (err) {
      toast(err.message || 'Failed to switch plan', 'error');
    } finally {
      setSwitchingTo(null);
      setConfirmModal(null);
    }
  };

  const PLANS = [
    {
      id: 'individual',
      name: 'Individual',
      audience: 'personal',
      badge: null,
      badgeColor: '',
      headline: 'For personal focus, notes & execution',
      price: '₹0',
      period: 'Free forever',
      originalPrice: null,
      cta: isAuthenticated && currentPlan === 'individual' ? 'Current Plan' : 'Choose Individual',
      isCurrent: isAuthenticated && currentPlan === 'individual',
      description: 'Everything you need to master personal productivity and deep focus.',
      highlights: [
        'Dedicated private personal workspace',
        'Notion-style rich text Notes & Docs',
        'Smart To-Do Manager with priorities',
        'Daily Habit tracker & streaks',
        'Interactive Calendar & schedule',
        'Alarms & Chimes with sound alerts',
        'Browser reminders & notifications',
        'Pomodoro Focus Timer with ambient audio',
        'Personal productivity analytics',
      ],
    },
    {
      id: 'team',
      name: 'Team Plan',
      subname: 'Single Team',
      audience: 'business',
      badge: 'POPULAR FOR SQUADS',
      badgeColor: 'bg-indigo-600 text-white',
      headline: 'Collaborate on projects, tasks, & notes',
      price: '₹0',
      period: 'Free during Beta',
      originalPrice: '₹1,999/mo',
      cta: isAuthenticated && currentPlan === 'team' ? 'Current Plan' : 'Choose Team Plan',
      isCurrent: isAuthenticated && currentPlan === 'team',
      featured: true,
      description: 'Empower a team workspace with member assignments, discussions, and shared docs.',
      highlights: [
        'Includes all Individual features, plus:',
        'Create one dedicated team workspace',
        'Invite team members through email',
        'Shared team dashboard & calendar',
        'Create and assign tasks to members',
        'Task comments, discussions & status',
        'Task priorities and deadlines',
        'Shared team notes & documentation',
        'Team reminders & announcements',
        'Team productivity analytics',
        'Member activity tracking & logs',
        'Member roles (Admin, Lead, Member)',
        'Shared file attachments (5GB)',
        'Personal workspace remains strictly private',
      ],
    },
    {
      id: 'enterprise',
      name: 'Enterprise',
      subname: 'Multiple Teams',
      audience: 'business',
      badge: 'ENTERPRISE SCALE',
      badgeColor: 'bg-purple-600 text-white',
      headline: 'Multi-team governance & organization control',
      price: '₹0',
      period: 'Free during Beta',
      originalPrice: '₹10,000/mo',
      cta: isAuthenticated && currentPlan === 'enterprise' ? 'Current Plan' : 'Choose Enterprise',
      isCurrent: isAuthenticated && currentPlan === 'enterprise',
      description: 'Govern multiple squads with cross-team analytics and centralized management.',
      highlights: [
        'Includes everything in Team Plan, plus:',
        'Create and manage multiple teams',
        'Centralized organization dashboard',
        'Assign team admins and team leads',
        'Add or remove members across teams',
        'Transfer members between teams',
        'View individual team analytics',
        'Compare productivity across teams',
        'Organization-wide calendar',
        'Organization-wide announcements',
        'Centralized team management directory',
        'Organization-level settings & permissions',
        'Dedicated priority support & data export',
      ],
    },
  ];

  const filteredPlans = PLANS.filter((p) => {
    if (billingAudience === 'all') return true;
    return p.audience === billingAudience;
  });

  const COMPARISON_SECTIONS = [
    {
      category: 'Workspace & Architecture',
      rows: [
        { name: 'Private Personal Sandbox', individual: 'Included', team: 'Included (Private)', enterprise: 'Included (Private)' },
        { name: 'Team Workspaces', individual: '—', team: '1 Dedicated Team', enterprise: 'Unlimited Teams' },
        { name: 'Centralized Org Dashboard', individual: '—', team: '—', enterprise: '✓ Included' },
        { name: 'Multi-team Directory', individual: '—', team: '—', enterprise: '✓ Included' },
        { name: 'Cloud Sync & Offline Storage', individual: '✓', team: '✓', enterprise: '✓' },
      ],
    },
    {
      category: 'Team & Member Governance',
      rows: [
        { name: 'Invite Members via Email', individual: '—', team: '✓ Unlimited', enterprise: '✓ Unlimited' },
        { name: 'Team Roles (Admin, Team Lead, Member)', individual: '—', team: '✓', enterprise: '✓' },
        { name: 'Cross-team Member Transfers', individual: '—', team: '—', enterprise: '✓' },
        { name: 'Member Activity Tracking & Logs', individual: '—', team: '✓', enterprise: '✓' },
        { name: 'Organization-Level Permissions', individual: '—', team: '—', enterprise: '✓' },
      ],
    },
    {
      category: 'Tasks & Project Execution',
      rows: [
        { name: 'Smart To-Do & Kanban Manager', individual: '✓', team: '✓', enterprise: '✓' },
        { name: 'Assign Tasks to Team Members', individual: '—', team: '✓', enterprise: '✓' },
        { name: 'Task Comments & Discussions', individual: '—', team: '✓', enterprise: '✓' },
        { name: 'Task Priorities & Deadlines', individual: '✓', team: '✓', enterprise: '✓' },
        { name: 'Subtask Progress Tracking', individual: '✓', team: '✓', enterprise: '✓' },
      ],
    },
    {
      category: 'Notes & Documentation',
      rows: [
        { name: 'Notion-Style WYSIWYG Editor', individual: '✓', team: '✓', enterprise: '✓' },
        { name: 'Custom Banner Cropper (3:1 Ratio)', individual: '✓', team: '✓', enterprise: '✓' },
        { name: 'Shared Team Notes Hub', individual: '—', team: '✓', enterprise: '✓' },
        { name: 'Real-Time Collaborator Sync', individual: 'Public view', team: '✓ Live Sync', enterprise: '✓ Live Sync' },
        { name: 'Public Note Share Links', individual: '✓', team: '✓', enterprise: '✓' },
      ],
    },
    {
      category: 'Calendar, Alarms & Broadcasts',
      rows: [
        { name: 'Personal Calendar & Event Schedule', individual: '✓', team: '✓', enterprise: '✓' },
        { name: 'Shared Team Calendar', individual: '—', team: '✓', enterprise: '✓' },
        { name: 'Organization-Wide Calendar', individual: '—', team: '—', enterprise: '✓' },
        { name: 'Auditory Alarms & Chimes', individual: '✓', team: '✓', enterprise: '✓' },
        { name: 'Team Announcements', individual: '—', team: '✓', enterprise: '✓' },
        { name: 'Organization-Wide Broadcasts', individual: '—', team: '—', enterprise: '✓' },
      ],
    },
    {
      category: 'Analytics & Reporting',
      rows: [
        { name: 'Personal Productivity Analytics', individual: '✓', team: '✓', enterprise: '✓' },
        { name: 'Team Productivity Velocity', individual: '—', team: '✓', enterprise: '✓' },
        { name: 'Compare Productivity Across Teams', individual: '—', team: '—', enterprise: '✓' },
        { name: 'File Storage Attachments', individual: '500 MB', team: '5 GB', enterprise: 'Unlimited' },
        { name: 'Support SLA', individual: 'Community', team: 'Priority', enterprise: '24/7 Dedicated' },
      ],
    },
  ];

  const FAQS = [
    {
      q: 'Are all three plans really free right now?',
      a: 'Yes! During our public beta, Individual, Team (Single Team), and Enterprise (Multiple Teams) plans are completely free of charge. You can select any plan to instantly unlock its full capabilities without entering credit card details.',
    },
    {
      q: 'How does personal workspace privacy work in a Team or Enterprise plan?',
      a: 'Every user in Seyal receives a dedicated private sandbox. Your personal habits, private notes, focus sessions, and individual to-dos are strictly isolated and cryptographically scoped to your user account. Team leads and org admins can never view your private workspace.',
    },
    {
      q: 'What is the key difference between Team Plan and Enterprise Plan?',
      a: 'The Team Plan is designed for a single team workspace (assigning tasks, team notes, and announcements for one team). The Enterprise Plan is built for organizations managing multiple distinct teams (e.g. Engineering, Product, Marketing) with a centralized organization dashboard, cross-team productivity comparisons, and member transfers between squads.',
    },
    {
      q: 'Can I switch between Team and Enterprise plans?',
      a: 'Yes, seamlessly with zero data lost! When upgrading from Team to Enterprise, your existing team workspace instantly becomes the founding squad of your new Enterprise Organization Hub. When switching from Enterprise to Team, you simply select which single team workspace to keep active—your other teams are safely preserved in archive and will automatically restore if you ever switch back to Enterprise.',
    },
    {
      q: 'Can I invite members with different permission roles on the Team Plan?',
      a: 'Yes. The Team Plan includes three distinct roles: Admin (full workspace governance), Team Lead (manage projects, assign tasks, broadcast announcements), and Member (collaborate on tasks, shared documents, and calendar events).',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white selection:bg-indigo-500 selection:text-white transition-colors">
      {/* 1. HEADER */}
      <header className="sticky top-0 z-50 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md border-b border-slate-200 dark:border-zinc-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 group">
            <Logo size={32} showText={true} textClassName="text-lg text-slate-900 dark:text-white" />
            <span className="text-slate-400 dark:text-zinc-500 text-sm">/ Pricing</span>
          </Link>

          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              to="/"
              className="text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition"
            >
              Home
            </Link>

            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
              title="Toggle light / dark mode"
            >
              {isDark ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            {isAuthenticated ? (
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 uppercase">
                  Active: {currentPlan}
                </span>
                <Link
                  to="/dashboard"
                  className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-bold transition flex items-center gap-1 shadow-sm"
                >
                  <span>Dashboard</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/auth?mode=login"
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition"
                >
                  Log In
                </Link>
                <Link
                  to="/auth?mode=register"
                  className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-sm"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* 2. PRICING HERO & AUDIENCE PILL TOGGLE */}
      <section className="pt-12 pb-16 px-4 sm:px-6 lg:px-8 text-center max-w-5xl mx-auto space-y-4">
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
          Seyal Plans & Tiers
        </span>
        <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-slate-900 dark:text-white">
          Pricing
        </h1>
        <p className="max-w-2xl mx-auto text-sm sm:text-base text-slate-600 dark:text-zinc-400">
          Simple and flexible options for individuals, small squads, and multi-team enterprises.
        </p>

        {/* 100% Free Callout Notice */}
        <div className="pt-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>All plans are currently 100% Free during Beta • Choose your plan below</span>
          </div>
        </div>

        {/* Audience Segment Switcher (Personal vs Business) */}
        <div className="pt-4 flex justify-center">
          <div className="p-1 rounded-2xl bg-slate-200/80 dark:bg-zinc-900 border border-slate-300/80 dark:border-zinc-800 inline-flex items-center gap-1 shadow-2xs">
            <button
              onClick={() => setBillingAudience('all')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition ${
                billingAudience === 'all'
                  ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Plans (3)
            </button>
            <button
              onClick={() => setBillingAudience('personal')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition ${
                billingAudience === 'personal'
                  ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Personal Focus
            </button>
            <button
              onClick={() => setBillingAudience('business')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition ${
                billingAudience === 'business'
                  ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Teams & Enterprise
            </button>
          </div>
        </div>
      </section>

      {/* 3. THE 3 CHATGPT-STYLE PLAN CARDS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {filteredPlans.map((plan) => {
            const isSelected = plan.isCurrent;
            const isFeatured = plan.featured;

            return (
              <div
                key={plan.id}
                className={`rounded-3xl p-6 sm:p-8 flex flex-col justify-between transition-all duration-200 relative ${
                  isFeatured
                    ? 'bg-indigo-50/40 dark:bg-zinc-900 border-2 border-indigo-600 shadow-xl shadow-indigo-500/10'
                    : 'bg-white dark:bg-zinc-900/80 border border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 shadow-sm hover:shadow-md'
                }`}
              >
                {/* Popular or Scale Badge */}
                {plan.badge && (
                  <div className={`absolute -top-3.5 right-6 px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider shadow-sm ${plan.badgeColor}`}>
                    {plan.badge}
                  </div>
                )}

                <div className="space-y-6">
                  {/* Plan Header */}
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-xl font-black text-slate-900 dark:text-white">{plan.name}</h3>
                      {plan.subname && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                          {plan.subname}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 min-h-[32px]">{plan.headline}</p>
                  </div>

                  {/* Pricing Display */}
                  <div className="pb-4 border-b border-slate-100 dark:border-zinc-800">
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
                        {plan.price}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-zinc-400 font-semibold">{plan.period}</span>
                    </div>
                    {plan.originalPrice && (
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-slate-400 dark:text-zinc-500 line-through">{plan.originalPrice}</span>
                        <span className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-400 px-1.5 rounded bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800/40">
                          100% Off Beta
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Primary Action Button */}
                  <button
                    type="button"
                    onClick={() => handleSelectPlan(plan.id)}
                    disabled={isSelected || switchingTo === plan.id}
                    className={`w-full py-3 px-4 rounded-2xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-sm ${
                      isSelected
                        ? 'bg-slate-100 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 border border-slate-200 dark:border-zinc-700 cursor-default'
                        : isFeatured
                        ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/30 hover:shadow-lg'
                        : 'bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 hover:shadow'
                    }`}
                  >
                    {switchingTo === plan.id ? (
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : isSelected ? (
                      <>
                        <CheckCircle2 size={15} className="text-emerald-500 dark:text-emerald-400" />
                        <span>Current Active Plan</span>
                      </>
                    ) : (
                      <>
                        <span>{plan.cta}</span>
                        <ArrowRight size={14} />
                      </>
                    )}
                  </button>

                  {/* Feature Checklist */}
                  <div className="space-y-2.5 pt-2">
                    <p className="text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
                      Included Capabilities:
                    </p>
                    {plan.highlights.map((feat, idx) => {
                      const isHeader = feat.includes('Includes all') || feat.includes('Includes everything');
                      return (
                        <div
                          key={idx}
                          className={`flex items-start gap-2.5 text-xs leading-relaxed ${
                            isHeader
                              ? 'font-bold text-indigo-600 dark:text-indigo-400 pt-1 pb-0.5'
                              : 'text-slate-600 dark:text-zinc-300'
                          }`}
                        >
                          {!isHeader && (
                            <Check size={14} className="text-emerald-500 dark:text-emerald-400 shrink-0 mt-0.5" />
                          )}
                          <span>{feat}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 dark:border-zinc-800/80 flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-zinc-500">
                  <Shield size={12} className="text-slate-400 dark:text-zinc-400" />
                  <span>Private personal isolation guaranteed</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. TRUSTED TEAMS MONOCHROME LOGOS (ChatGPT Style) */}
      <section className="py-12 border-y border-slate-200 dark:border-zinc-800 bg-slate-100/60 dark:bg-zinc-950/60 transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-500">
            Trusted by creators, agile squads, and multi-team organizations
          </p>
          <div className="flex flex-wrap items-center justify-center gap-8 sm:gap-16 opacity-60 grayscale hover:grayscale-0 transition-all text-sm font-black text-slate-500 dark:text-zinc-400">
            <span>LINEAR</span>
            <span>VERCEL</span>
            <span>NOTION</span>
            <span>SUPABASE</span>
            <span>FIGMA</span>
            <span>KLARNA</span>
          </div>
        </div>
      </section>

      {/* 5. EXTENSIVE COMPARISON MATRIX (Directly matching user screenshot) */}
      <section className="py-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            Compare features across plans
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
            Detailed breakdown of individual, team workspace, and multi-team enterprise capabilities.
          </p>
        </div>

        {/* Feature Comparison Table */}
        <div className="rounded-3xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden shadow-lg dark:shadow-2xl backdrop-blur-xl">
          {/* Table Header */}
          <div className="grid grid-cols-4 p-4 sm:p-6 bg-slate-100 dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 text-xs font-bold sticky top-16 z-20">
            <div className="text-slate-500 dark:text-zinc-400 font-extrabold uppercase tracking-wider">
              Feature Specification
            </div>
            <div className="text-center text-slate-900 dark:text-white">Individual</div>
            <div className="text-center text-indigo-600 dark:text-indigo-400 font-extrabold">Team Plan (Single Team)</div>
            <div className="text-center text-purple-600 dark:text-purple-400 font-extrabold">Enterprise (Multi-Team)</div>
          </div>

          {/* Categories */}
          {COMPARISON_SECTIONS.map((section, sIdx) => (
            <div key={sIdx} className="border-b border-slate-200 dark:border-zinc-800/80 last:border-b-0">
              <div className="px-4 sm:px-6 py-3 bg-slate-50 dark:bg-zinc-950/70 text-xs font-extrabold text-slate-600 dark:text-zinc-400 uppercase tracking-wider border-b border-slate-200 dark:border-zinc-800/40">
                {section.category}
              </div>

              {section.rows.map((row, rIdx) => (
                <div
                  key={rIdx}
                  className="grid grid-cols-4 px-4 sm:px-6 py-3.5 border-b border-slate-100 dark:border-zinc-800/40 last:border-b-0 hover:bg-slate-50 dark:hover:bg-zinc-800/30 transition text-xs items-center"
                >
                  <div className="font-medium text-slate-800 dark:text-zinc-300 pr-2">
                    {row.name}
                  </div>

                  <div className="text-center text-slate-500 dark:text-zinc-400">
                    {row.individual === '✓' ? (
                      <Check size={15} className="text-emerald-500 dark:text-emerald-400 mx-auto" />
                    ) : row.individual === '—' ? (
                      <Minus size={14} className="text-slate-300 dark:text-zinc-600 mx-auto" />
                    ) : (
                      <span>{row.individual}</span>
                    )}
                  </div>

                  <div className="text-center text-slate-800 dark:text-zinc-200 font-semibold">
                    {row.team === '✓' ? (
                      <Check size={15} className="text-indigo-600 dark:text-indigo-400 mx-auto" />
                    ) : row.team === '—' ? (
                      <Minus size={14} className="text-slate-300 dark:text-zinc-600 mx-auto" />
                    ) : (
                      <span className="text-indigo-600 dark:text-indigo-300">{row.team}</span>
                    )}
                  </div>

                  <div className="text-center text-slate-900 dark:text-white font-bold">
                    {row.enterprise === '✓' ? (
                      <Check size={15} className="text-purple-600 dark:text-purple-400 mx-auto" />
                    ) : row.enterprise === '—' ? (
                      <Minus size={14} className="text-slate-300 dark:text-zinc-600 mx-auto" />
                    ) : (
                      <span className="text-purple-600 dark:text-purple-300">{row.enterprise}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* 6. FAQ ACCORDION SECTION */}
      <section className="py-16 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10 space-y-2">
          <h2 className="text-2xl font-black text-slate-900 dark:text-white">Frequently asked questions</h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">Everything you need to know about Seyal plans and governance.</p>
        </div>

        <div className="space-y-3">
          {FAQS.map((faq, idx) => {
            const isOpen = expandedFaq === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 overflow-hidden shadow-xs transition"
              >
                <button
                  type="button"
                  onClick={() => setExpandedFaq(isOpen ? -1 : idx)}
                  className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 font-bold text-sm text-slate-800 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white"
                >
                  <span>{faq.q}</span>
                  {isOpen ? <ChevronUp size={16} className="text-slate-400 dark:text-zinc-400 shrink-0" /> : <ChevronDown size={16} className="text-slate-400 dark:text-zinc-400 shrink-0" />}
                </button>
                {isOpen && (
                  <div className="px-4 pb-5 sm:px-5 text-xs text-slate-600 dark:text-zinc-400 leading-relaxed border-t border-slate-100 dark:border-zinc-800/60 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. PLAN CONFIRMATION SWITCH MODAL */}
      {confirmModal && (() => {
        const isUpgradeToEnterprise = currentPlan === 'team' && confirmModal === 'enterprise';
        const isEnterpriseToTeam = currentPlan === 'enterprise' && confirmModal === 'team';
        const hasMultipleTeams = teams && teams.length > 1;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-md animate-fadeIn"
            onClick={() => setConfirmModal(null)}
          >
            <div
              className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl space-y-4 text-center max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header Icon */}
              <div className="flex justify-center">
                {isUpgradeToEnterprise ? (
                  <div className="w-13 h-13 rounded-2xl bg-purple-50 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center shadow-xs">
                    <Building2 size={26} />
                  </div>
                ) : isEnterpriseToTeam && hasMultipleTeams ? (
                  <div className="w-13 h-13 rounded-2xl bg-amber-50 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-xs">
                    <ShieldAlert size={26} />
                  </div>
                ) : confirmModal === 'team' ? (
                  <div className="w-13 h-13 rounded-2xl bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shadow-xs">
                    <Users size={26} />
                  </div>
                ) : confirmModal === 'enterprise' ? (
                  <div className="w-13 h-13 rounded-2xl bg-purple-50 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center shadow-xs">
                    <Sparkles size={26} />
                  </div>
                ) : (
                  <div className="w-13 h-13 rounded-2xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center shadow-xs">
                    <User size={26} />
                  </div>
                )}
              </div>

              {/* Title & Core Description */}
              <div>
                <h3 className="text-xl font-black text-slate-900 dark:text-white">
                  {isUpgradeToEnterprise
                    ? 'Upgrade to Enterprise Plan'
                    : isEnterpriseToTeam && hasMultipleTeams
                    ? 'Consolidate to Team Plan'
                    : `Switch to ${confirmModal === 'enterprise' ? 'Enterprise' : confirmModal === 'team' ? 'Team' : 'Individual'} Plan?`}
                </h3>
                <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1.5 leading-relaxed">
                  {isUpgradeToEnterprise
                    ? 'Unlock multi-team governance, central org analytics, and unlimited squads.'
                    : isEnterpriseToTeam && hasMultipleTeams
                    ? 'The Team Plan is designed for 1 standalone team workspace.'
                    : confirmModal === 'enterprise'
                    ? 'Unlock multi-team management, centralized organization dashboards, and cross-team analytics.'
                    : confirmModal === 'team'
                    ? 'Unlock team workspace collaboration, task assignments, shared notes, and team dashboard.'
                    : 'Return to the solo individual productivity plan with private focus tools.'}
                </p>
              </div>

              {/* Frictionless Upgrade Notice (Team -> Enterprise) */}
              {isUpgradeToEnterprise && (
                <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-50 via-indigo-50/50 to-purple-50/20 dark:from-purple-950/40 dark:via-indigo-950/30 dark:to-zinc-900 border border-purple-200 dark:border-purple-800/60 text-left space-y-1.5 shadow-xs">
                  <div className="flex items-center gap-2 text-purple-700 dark:text-purple-300 font-bold text-xs">
                    <Sparkles size={16} className="shrink-0 text-purple-600 dark:text-purple-400" />
                    <span>Seamless Upgrade — Zero Data Loss</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                    Your current team workspace <strong className="text-slate-900 dark:text-white font-semibold">{activeTeam?.name ? `"${activeTeam.name}"` : 'Squad'}</strong> will automatically become the founding department of your new Enterprise Organization Hub. All members, tasks, notes, documents, and calendar events stay 100% intact.
                  </p>
                </div>
              )}

              {/* Guarded Consolidation Selector (Enterprise -> Team with >1 teams) */}
              {isEnterpriseToTeam && hasMultipleTeams && (
                <div className="text-left space-y-3">
                  <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-start gap-2.5">
                    <ShieldAlert size={17} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                      <span className="font-bold block mb-0.5">Choose your primary active squad</span>
                      Select which team workspace to retain as your active standalone team. Other teams are safely archived without data loss.
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider block">
                      Select Team to Keep Active:
                    </label>
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {teams.map((t) => {
                        const isSelected = (selectedKeepTeamId || activeTeam?._id) === t._id;
                        return (
                          <button
                            key={t._id}
                            type="button"
                            onClick={() => setSelectedKeepTeamId(t._id)}
                            className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between transition ${
                              isSelected
                                ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/50 dark:border-indigo-500 ring-2 ring-indigo-500/20'
                                : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900/60'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-lg shrink-0">{t.icon || '👥'}</span>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{t.name}</p>
                                <p className="text-[10px] text-slate-500 dark:text-zinc-400">
                                  {t.members?.length || 1} {t.members?.length === 1 ? 'member' : 'members'}
                                  {activeTeam?._id === t._id ? ' • Currently Active' : ''}
                                </p>
                              </div>
                            </div>
                            <div
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                isSelected ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 dark:border-zinc-600'
                              }`}
                            >
                              {isSelected && <Check size={11} strokeWidth={3} />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700/60 flex items-center gap-2 text-[11px] text-slate-600 dark:text-zinc-400">
                    <Archive size={14} className="shrink-0 text-slate-500 dark:text-zinc-400" />
                    <span>Archived teams restore automatically whenever you upgrade back to Enterprise.</span>
                  </div>
                </div>
              )}

              {/* Price Banner */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-zinc-300">
                <span>Beta Billing</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-extrabold">₹0 / Free of Cost</span>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmModal(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPlanSwitch}
                  disabled={!!switchingTo}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white shadow-sm transition flex items-center justify-center gap-2"
                >
                  {switchingTo ? (
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <span>
                      {isUpgradeToEnterprise
                        ? 'Upgrade to Enterprise'
                        : isEnterpriseToTeam && hasMultipleTeams
                        ? 'Consolidate & Switch'
                        : 'Confirm Switch'}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 8. FOOTER */}
      <footer className="border-t border-slate-200 dark:border-zinc-800 py-12 text-xs text-slate-500 dark:text-zinc-500 bg-white dark:bg-zinc-950 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Logo size={24} showText={false} />
            <span className="font-extrabold text-slate-800 dark:text-zinc-300">Seyal Workspace</span>
            <span>•</span>
            <span>Individual • Team • Enterprise Tiers</span>
          </div>

          <div className="flex items-center gap-6">
            <Link to="/" className="hover:text-slate-900 dark:hover:text-white transition">
              Home
            </Link>
            <Link to="/auth" className="hover:text-slate-900 dark:hover:text-white transition">
              Account
            </Link>
            <span>© {new Date().getFullYear()} Seyal Inc. All rights reserved.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
