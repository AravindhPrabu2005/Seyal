import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Users,
  ArrowLeft,
  Sparkles,
  Plus,
  Trash2,
  Shield,
  Layers,
  CheckCircle2,
  TrendingUp,
  Megaphone,
  ArrowRight,
  Mail,
} from 'lucide-react';
import { api } from '../../api';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

const ORG_ICON_PRESETS = ['🏢', '🌐', '🚀', '🛡️', '💎', '⚡', '🏛️', '🦄', '💼', '🔬', '🎯', '📊'];

export const SetupOrgPage = () => {
  const navigate = useNavigate();
  const { refreshOrgs, refreshTeams, switchWorkspace } = useWorkspace();
  const { setUser } = useAuth();
  const { toast } = useNotification();

  // Basic Org info
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('🏢');
  const [loading, setLoading] = useState(false);

  // Initial Squads / Teams list
  const [initialTeams, setInitialTeams] = useState([
    { name: 'Engineering', description: 'Core product engineering & infrastructure', icon: '💻' },
    { name: 'Product & Design', description: 'Product roadmap, UX/UI, and research', icon: '🎨' },
  ]);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamDesc, setNewTeamDesc] = useState('');

  // Initial Squad Lead invites
  const [leadEmail, setLeadEmail] = useState('');
  const [leadTargetTeam, setLeadTargetTeam] = useState('Engineering');
  const [leadRole, setLeadRole] = useState('Team Lead'); // 'Team Lead' | 'Admin'
  const [pendingLeads, setPendingLeads] = useState([]);

  const handleAddTeam = (e) => {
    e.preventDefault();
    if (!newTeamName.trim()) {
      toast('Please enter a team squad name', 'error');
      return;
    }
    const exists = initialTeams.some((t) => t.name.toLowerCase() === newTeamName.trim().toLowerCase());
    if (exists) {
      toast('A squad with this name is already in the list', 'info');
      return;
    }
    setInitialTeams((prev) => [
      ...prev,
      {
        name: newTeamName.trim(),
        description: newTeamDesc.trim() || 'Squad under enterprise organization',
        icon: '👥',
      },
    ]);
    setNewTeamName('');
    setNewTeamDesc('');
    sounds.playClick();
  };

  const handleRemoveTeam = (teamName) => {
    setInitialTeams((prev) => prev.filter((t) => t.name !== teamName));
    setPendingLeads((prev) => prev.filter((l) => l.teamName !== teamName));
  };

  const handleAddLead = (e) => {
    e.preventDefault();
    if (!leadEmail || !leadEmail.includes('@')) {
      toast('Please enter a valid email address', 'error');
      return;
    }
    const emailNorm = leadEmail.trim().toLowerCase();
    if (pendingLeads.some((l) => l.email === emailNorm && l.teamName === leadTargetTeam)) {
      toast('Lead already assigned to this squad', 'info');
      return;
    }
    setPendingLeads((prev) => [
      ...prev,
      {
        email: emailNorm,
        teamName: leadTargetTeam,
        role: leadRole,
      },
    ]);
    setLeadEmail('');
    sounds.playClick();
  };

  const handleRemoveLead = (idx) => {
    setPendingLeads((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCreateOrganization = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast('Organization name is required', 'error');
      return;
    }

    setLoading(true);
    try {
      // 1. Create the enterprise organization
      const res = await api.createOrganization({
        name: name.trim(),
        description: description.trim() || 'Central organization orchestrating multiple squads.',
        icon,
      });

      const createdOrg = res.data;
      const orgId = createdOrg?._id;

      // 2. Automatically create initial squads under this organization
      const teamNameToId = {};
      if (orgId && initialTeams.length > 0) {
        for (const t of initialTeams) {
          try {
            const teamRes = await api.createOrganizationTeam(orgId, {
              name: t.name,
              description: t.description,
              icon: t.icon,
            });
            if (teamRes?.data?._id) {
              teamNameToId[t.name] = teamRes.data._id;
            }
          } catch (tErr) {
            console.warn('Failed to pre-create team squad:', t.name, tErr);
          }
        }
      }

      // 3. Assign any initial squad leads
      if (orgId && pendingLeads.length > 0) {
        for (const l of pendingLeads) {
          const tId = teamNameToId[l.teamName];
          if (tId) {
            try {
              await api.assignOrgLead(orgId, {
                teamId: tId,
                email: l.email,
                role: l.role,
              });
            } catch (leadErr) {
              console.warn('Failed to assign initial lead:', l.email, leadErr);
            }
          }
        }
      }

      // 4. Update local user plan to enterprise
      setUser((prev) => (prev ? { ...prev, plan: 'enterprise' } : prev));

      // 5. Refresh context state & switch active workspace
      await Promise.all([refreshOrgs(), refreshTeams()]);
      switchWorkspace('enterprise', null, orgId);

      sounds.playSuccess();
      toast(`Enterprise Organization "${createdOrg.name}" initialized! 🏢`, 'success');
      navigate('/enterprise/dashboard');
    } catch (err) {
      toast(err.message || 'Failed to initialize enterprise organization', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-8 px-4 sm:px-6 space-y-6">
      {/* Back button */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white transition"
      >
        <ArrowLeft size={14} />
        <span>Back to workspace</span>
      </button>

      {/* Main Setup Card */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-8">
        {/* Header */}
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/60 flex items-center gap-1">
              <Sparkles size={11} /> Enterprise Tier • Multi-Team Hub (100% Free)
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-3">
            <span>Setup Organization Hub</span>
            <span className="text-2xl">🏢</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1 max-w-2xl leading-relaxed">
            Create an enterprise organization to oversee multiple squads, compare productivity metrics, orchestrate member transfers, and broadcast company announcements.
          </p>
        </div>

        {/* Value Proposition Highlights */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40">
          <div className="flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-purple-600/10 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
              <Layers size={14} />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-800 dark:text-zinc-200">Multiple Teams</p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">Manage separate squads in one hub</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-purple-600/10 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
              <Shield size={14} />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-800 dark:text-zinc-200">Squad Leaders</p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">Appoint leads & managers per team</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-purple-600/10 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
              <TrendingUp size={14} />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-800 dark:text-zinc-200">Cross-Team Stats</p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">Velocity & delivery comparisons</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleCreateOrganization} className="space-y-6">
          {/* Step 1: Organization Profile */}
          <div className="space-y-4">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 dark:text-zinc-500 flex items-center gap-1.5">
              <span>1. Organization Profile</span>
            </h3>

            {/* Icon Presets */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                Organization Icon
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {ORG_ICON_PRESETS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setIcon(ic)}
                    className={`w-10 h-10 rounded-2xl text-lg flex items-center justify-center transition border ${
                      icon === ic
                        ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/60 shadow-xs scale-105'
                        : 'border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </div>

            {/* Org Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                Organization Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Acme Global, Apex Technologies, Horizon Studios..."
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-purple-500 rounded-2xl py-2.5 px-4 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none transition"
              />
            </div>

            {/* Mission / Description */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                Mission / Company Overview
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What is the mission or focus of this organization?"
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-purple-500 rounded-2xl p-3 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none transition resize-none"
              />
            </div>
          </div>

          {/* Step 2: Initial Squads / Teams */}
          <div className="pt-4 border-t border-slate-100 dark:border-zinc-800 space-y-4">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                2. Initial Team Squads ({initialTeams.length})
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                An Enterprise organization hosts multiple teams. We've added two default squads, and you can customize or add more now.
              </p>
            </div>

            {/* Existing squads list */}
            <div className="space-y-2">
              {initialTeams.map((t) => (
                <div
                  key={t.name}
                  className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700/60"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xl shrink-0">{t.icon || '👥'}</span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{t.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">{t.description}</p>
                    </div>
                  </div>
                  {initialTeams.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveTeam(t.name)}
                      className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-white dark:hover:bg-zinc-700 transition shrink-0"
                      title="Remove squad"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Add another squad inline */}
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <input
                type="text"
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                placeholder="Squad name (e.g. Marketing, Mobile Dev)"
                className="flex-1 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-purple-500 rounded-xl py-2 px-3 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none"
              />
              <input
                type="text"
                value={newTeamDesc}
                onChange={(e) => setNewTeamDesc(e.target.value)}
                placeholder="Brief purpose (optional)"
                className="flex-1 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-purple-500 rounded-xl py-2 px-3 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none"
              />
              <button
                type="button"
                onClick={handleAddTeam}
                className="px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:hover:bg-purple-900 dark:text-purple-300 border border-purple-200 dark:border-purple-800 text-xs font-bold transition flex items-center justify-center gap-1.5 shrink-0"
              >
                <Plus size={13} />
                <span>Add Squad</span>
              </button>
            </div>
          </div>

          {/* Step 3: Appoint Squad Leads & Managers (Optional) */}
          <div className="pt-4 border-t border-slate-100 dark:border-zinc-800 space-y-4">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                3. Appoint Squad Leads & Managers (Optional)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                Assign team leads or squad admins right away by email. They will automatically lead the designated team.
              </p>
            </div>

            {/* Pending leads list */}
            {pendingLeads.length > 0 && (
              <div className="space-y-1.5">
                {pendingLeads.map((lead, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200/60 dark:border-purple-800/40 text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <Shield size={13} className="text-purple-600 dark:text-purple-400 shrink-0" />
                      <span className="font-semibold text-slate-800 dark:text-zinc-200">{lead.email}</span>
                      <span className="text-slate-400">→</span>
                      <span className="px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300 font-bold text-[10px]">
                        {lead.teamName}
                      </span>
                      <span className="text-[10px] text-slate-500">({lead.role})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveLead(idx)}
                      className="p-1 text-slate-400 hover:text-rose-500 rounded transition"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Add lead row */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="email"
                  value={leadEmail}
                  onChange={(e) => setLeadEmail(e.target.value)}
                  placeholder="lead@company.com"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-purple-500 rounded-xl py-2 pl-9 pr-3 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none"
                />
              </div>

              <select
                value={leadTargetTeam}
                onChange={(e) => setLeadTargetTeam(e.target.value)}
                className="bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl py-2 px-3 text-xs text-slate-900 dark:text-white outline-none cursor-pointer"
              >
                {initialTeams.map((t) => (
                  <option key={t.name} value={t.name}>
                    Squad: {t.name}
                  </option>
                ))}
              </select>

              <select
                value={leadRole}
                onChange={(e) => setLeadRole(e.target.value)}
                className="bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl py-2 px-3 text-xs text-slate-900 dark:text-white outline-none cursor-pointer"
              >
                <option value="Team Lead">Team Lead</option>
                <option value="Admin">Squad Admin</option>
              </select>

              <button
                type="button"
                onClick={handleAddLead}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold transition flex items-center justify-center gap-1.5 shrink-0"
              >
                <Plus size={13} />
                <span>Appoint</span>
              </button>
            </div>
          </div>

          {/* Submit Action */}
          <div className="pt-4 border-t border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-[11px] text-slate-400 text-center sm:text-left">
              Includes cross-team analytics, governance, and centralized announcements.
            </p>
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-purple-500/25 transition hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 shrink-0 disabled:opacity-60 cursor-pointer"
            >
              <Building2 size={16} />
              <span>{loading ? 'Initializing Hub...' : 'Initialize Enterprise Hub & Open Dashboard'}</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
