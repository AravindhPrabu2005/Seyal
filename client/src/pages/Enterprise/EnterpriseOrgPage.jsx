import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Users,
  Plus,
  ArrowRight,
  TrendingUp,
  CheckCircle2,
  Shield,
  Megaphone,
  UserCheck,
  ArrowLeftRight,
  Sliders,
  Sparkles,
  BarChart3,
  Calendar,
} from 'lucide-react';
import { api } from '../../api';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

export const EnterpriseOrgPage = () => {
  const { organizations, activeOrg, activeOrgId, setActiveOrgId, refreshOrgs, refreshTeams, switchWorkspace } = useWorkspace();
  const { setUser } = useAuth();
  const { toast } = useNotification();
  const navigate = useNavigate();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modals
  const [showCreateTeamModal, setShowCreateTeamModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);

  // New Team Form
  const [teamName, setTeamName] = useState('');
  const [teamDesc, setTeamDesc] = useState('');
  const [teamIcon, setTeamIcon] = useState('👥');
  const [creatingTeam, setCreatingTeam] = useState(false);

  // Transfer Member Form
  const [transferMemberEmail, setTransferMemberEmail] = useState('');
  const [transferFromTeam, setTransferFromTeam] = useState('');
  const [transferToTeam, setTransferToTeam] = useState('');
  const [transferRole, setTransferRole] = useState('Member');
  const [transferring, setTransferring] = useState(false);

  // Appoint Lead / Manager Form
  const [showAssignLeadModal, setShowAssignLeadModal] = useState(false);
  const [leadTeamId, setLeadTeamId] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadName, setLeadName] = useState('');
  const [leadRole, setLeadRole] = useState('Team Lead'); // 'Team Lead' or 'Admin' (Squad Manager)
  const [assigningLead, setAssigningLead] = useState(false);

  // Org Broadcast Form
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastContent, setBroadcastContent] = useState('');
  const [broadcasting, setBroadcasting] = useState(false);

  // Org Setup state if none exists yet
  const [orgName, setOrgName] = useState('');
  const [orgDesc, setOrgDesc] = useState('');
  const [creatingOrg, setCreatingOrg] = useState(false);

  const fetchOverview = async () => {
    if (!activeOrgId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await api.getOrganizationOverview(activeOrgId);
      setOverview(res.data);
    } catch (err) {
      toast('Failed to load organization overview', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, [activeOrgId]);

  // Create First Org if none
  const handleCreateOrg = async (e) => {
    e.preventDefault();
    if (!orgName.trim()) return;

    setCreatingOrg(true);
    try {
      const res = await api.createOrganization({
        name: orgName.trim(),
        description: orgDesc.trim(),
      });
      sounds.playSuccess();
      toast(`Enterprise Organization "${res.data.name}" initialized! 🏢`, 'success');
      setUser((prev) => (prev ? { ...prev, plan: 'enterprise' } : prev));
      await refreshOrgs();
      if (res?.data?._id) {
        switchWorkspace('enterprise', null, res.data._id);
        setActiveOrgId(res.data._id);
      }
    } catch (err) {
      toast(err.message || 'Failed to initialize organization', 'error');
    } finally {
      setCreatingOrg(false);
    }
  };

  // Create New Team under Org
  const handleCreateTeamUnderOrg = async (e) => {
    e.preventDefault();
    if (!teamName.trim() || !activeOrgId) return;

    setCreatingTeam(true);
    try {
      await api.createOrganizationTeam(activeOrgId, {
        name: teamName.trim(),
        description: teamDesc.trim(),
        icon: teamIcon,
      });

      sounds.playSuccess();
      toast(`Team squad "${teamName}" created under organization!`, 'success');
      setTeamName('');
      setTeamDesc('');
      setShowCreateTeamModal(false);
      await refreshTeams();
      fetchOverview();
    } catch (err) {
      toast(err.message || 'Failed to create team', 'error');
    } finally {
      setCreatingTeam(false);
    }
  };

  // Transfer Member Between Teams
  const handleTransferMember = async (e) => {
    e.preventDefault();
    if (!transferFromTeam || !transferToTeam || !transferMemberEmail || !activeOrgId) {
      toast('Please complete all transfer fields', 'error');
      return;
    }

    if (transferFromTeam === transferToTeam) {
      toast('Source and destination teams must be different', 'error');
      return;
    }

    setTransferring(true);
    try {
      await api.transferMember(activeOrgId, {
        fromTeamId: transferFromTeam,
        toTeamId: transferToTeam,
        memberEmail: transferMemberEmail,
        newRole: transferRole,
      });

      sounds.playSuccess();
      toast(`Member transferred successfully! 🔄`, 'success');
      setShowTransferModal(false);
      setTransferMemberEmail('');
      await refreshTeams();
      fetchOverview();
    } catch (err) {
      toast(err.message || 'Failed to transfer member', 'error');
    } finally {
      setTransferring(false);
    }
  };

  // Appoint Lead / Manager for Squad
  const handleAssignLead = async (e) => {
    e.preventDefault();
    if (!leadTeamId || !leadEmail.trim() || !activeOrgId) {
      toast('Please select a squad and enter an email address', 'error');
      return;
    }

    setAssigningLead(true);
    try {
      await api.assignOrgLead(activeOrgId, {
        teamId: leadTeamId,
        email: leadEmail.trim(),
        name: leadName.trim(),
        role: leadRole,
      });

      sounds.playSuccess();
      toast(`Appointed ${leadName || leadEmail} as ${leadRole}! 🎯`, 'success');
      setLeadEmail('');
      setLeadName('');
      setShowAssignLeadModal(false);
      await refreshTeams();
      fetchOverview();
    } catch (err) {
      toast(err.message || 'Failed to appoint team lead/manager', 'error');
    } finally {
      setAssigningLead(false);
    }
  };

  // Post Org-Wide Broadcast
  const handleBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastContent.trim() || !activeOrgId) return;

    setBroadcasting(true);
    try {
      await api.createAnnouncement({
        title: broadcastTitle.trim(),
        content: broadcastContent.trim(),
        scope: 'organization',
        orgId: activeOrgId,
        isPinned: true,
      });

      sounds.playSuccess();
      toast('Organization-wide broadcast announced! 📢', 'success');
      setBroadcastTitle('');
      setBroadcastContent('');
      setShowBroadcastModal(false);
    } catch (err) {
      toast(err.message || 'Failed to broadcast announcement', 'error');
    } finally {
      setBroadcasting(false);
    }
  };

  // If no organization yet, show initialization wizard
  if (!activeOrgId || !activeOrg) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4">
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-purple-100 dark:bg-purple-950 text-purple-600 dark:text-purple-400 flex items-center justify-center mx-auto text-2xl shadow-sm">
            🏢
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl font-black text-slate-900 dark:text-white">
              Initialize Enterprise Organization
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
              Govern multiple teams, compare cross-team productivity, and broadcast org-wide announcements.
            </p>
          </div>

          <form onSubmit={handleCreateOrg} className="space-y-4 text-left">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                Organization Name *
              </label>
              <input
                type="text"
                required
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="e.g. Acme Corp, Horizon Technologies..."
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                Organization Mission / Description
              </label>
              <textarea
                rows={2}
                value={orgDesc}
                onChange={(e) => setOrgDesc(e.target.value)}
                placeholder="Central organization for engineering, design, and product squads..."
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={creatingOrg}
              className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {creatingOrg ? 'Setting up...' : 'Setup Enterprise Organization (100% Free)'}
            </button>

            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => navigate('/enterprise/setup')}
                className="text-xs text-purple-600 dark:text-purple-400 font-semibold hover:underline"
              >
                Launch full setup wizard with squad pre-configuration →
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const { teams = [], totalTeams, totalUniqueMembers, membersDirectory = [], totalTasks, completedTasks, overallVelocity, crossTeamComparison = [] } = overview || {};

  return (
    <div className="space-y-6 pb-12">
      {/* 1. ENTERPRISE HEADER */}
      <div className="rounded-3xl p-6 sm:p-8 bg-gradient-to-tr from-slate-900 via-indigo-950 to-purple-950 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-300 border border-purple-400/30 uppercase">
              Centralized Enterprise Dashboard
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center gap-3">
            <span>{activeOrg.name}</span>
            <span className="text-xl">🏢</span>
          </h1>
          <p className="text-xs text-slate-300 max-w-xl">
            {activeOrg.description || 'Enterprise governance center orchestrating multiple teams and cross-team productivity.'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => setShowCreateTeamModal(true)}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-100 text-slate-900 text-xs font-bold shadow-sm transition flex items-center gap-1.5"
          >
            <Plus size={14} />
            <span>Create Squad</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setLeadTeamId(teams[0]?._id || '');
              setShowAssignLeadModal(true);
            }}
            className="px-3 py-2 rounded-xl bg-purple-500/30 hover:bg-purple-500/40 text-purple-200 border border-purple-400/30 text-xs font-bold transition flex items-center gap-1.5 backdrop-blur-sm"
          >
            <Shield size={14} className="text-purple-300" />
            <span>Appoint Lead / Manager</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTransferModal(true)}
            className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition flex items-center gap-1.5 backdrop-blur-sm"
          >
            <ArrowLeftRight size={14} className="text-purple-300" />
            <span>Transfer Member</span>
          </button>

          <button
            type="button"
            onClick={() => setShowBroadcastModal(true)}
            className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition flex items-center gap-1.5 backdrop-blur-sm"
          >
            <Megaphone size={14} className="text-indigo-300" />
            <span>Org Broadcast</span>
          </button>
        </div>
      </div>

      {/* 2. ORG KPIS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase">Governed Teams</span>
          <p className="text-3xl font-black text-purple-600 dark:text-purple-400">{totalTeams || teams.length}</p>
          <p className="text-[11px] text-slate-500">Autonomous team workspaces</p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase">Unique Members</span>
          <p className="text-3xl font-black text-indigo-600 dark:text-indigo-400">{totalUniqueMembers || 0}</p>
          <p className="text-[11px] text-slate-500">Across all squads</p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase">Org Velocity</span>
          <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400">{overallVelocity || 100}%</p>
          <p className="text-[11px] text-slate-500">Cross-squad milestone delivery</p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1">
          <span className="text-xs font-bold text-slate-400 uppercase">Total Org Tasks</span>
          <p className="text-3xl font-black text-slate-900 dark:text-white">{totalTasks || 0}</p>
          <p className="text-[11px] text-slate-500">{completedTasks || 0} shipped to date</p>
        </div>
      </div>

      {/* 3. MULTI-TEAM DIRECTORY & SQUADS */}
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-purple-600 dark:text-purple-400" />
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              Organization Teams Directory ({teams.length})
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setShowCreateTeamModal(true)}
            className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1"
          >
            <Plus size={13} />
            <span>Add New Squad</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {teams.map((team) => {
            const squadLeads = team.members?.filter((m) => m.role === 'Team Lead' || m.role === 'Admin') || [];
            return (
              <div
                key={team._id}
                className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm hover:border-purple-400 dark:hover:border-purple-500 transition space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-2xl p-2 rounded-xl bg-slate-100 dark:bg-zinc-800">{team.icon || '👥'}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300">
                      {team.members?.length || 1} Members
                    </span>
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{team.name}</h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 line-clamp-2 mt-0.5">
                      {team.description || 'No description set.'}
                    </p>
                  </div>

                  {/* Squad Leads Display */}
                  <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Shield size={13} className="text-purple-600 dark:text-purple-400 shrink-0" />
                      <span className="text-[11px] text-slate-500 truncate">
                        Lead:{' '}
                        <strong className="text-slate-800 dark:text-zinc-200 font-bold">
                          {squadLeads[0]?.name || squadLeads[0]?.email?.split('@')[0] || 'Unassigned'}
                        </strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setLeadTeamId(team._id);
                        setShowAssignLeadModal(true);
                      }}
                      className="text-[11px] font-extrabold text-purple-600 dark:text-purple-400 hover:underline shrink-0"
                    >
                      + Appoint
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    switchWorkspace('team', team._id);
                    navigate('/team/dashboard');
                  }}
                  className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 text-xs font-bold transition flex items-center justify-center gap-1.5 mt-2"
                >
                  <span>Enter Team Workspace</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. SQUAD LEADERS & MANAGERS DIRECTORY */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Shield size={17} className="text-purple-600 dark:text-purple-400" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Squad Leaders & Managers Directory
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setLeadTeamId(teams[0]?._id || '');
              setShowAssignLeadModal(true);
            }}
            className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1"
          >
            <Plus size={13} />
            <span>Appoint New Lead</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-100 dark:border-zinc-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="pb-3">Squad / Team</th>
                <th className="pb-3">Leader / Manager</th>
                <th className="pb-3">Appointed Role</th>
                <th className="pb-3">Email Address</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 font-medium">
              {teams.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    No squads created yet. Click "Create Squad" above.
                  </td>
                </tr>
              ) : (
                teams.flatMap((t) => {
                  const leads = t.members?.filter((m) => m.role === 'Team Lead' || m.role === 'Admin') || [];
                  if (leads.length === 0) {
                    return [{ team: t, lead: null }];
                  }
                  return leads.map((l) => ({ team: t, lead: l }));
                }).map((item, idx) => (
                  <tr key={`${item.team._id}-${idx}`} className="hover:bg-slate-50 dark:hover:bg-zinc-800/40">
                    <td className="py-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>{item.team.icon || '👥'}</span>
                      <span>{item.team.name}</span>
                    </td>
                    <td className="py-3">
                      {item.lead ? (
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-lg bg-purple-600 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                            {item.lead.name?.charAt(0).toUpperCase() || 'L'}
                          </div>
                          <span className="font-bold text-slate-800 dark:text-zinc-200">{item.lead.name || item.lead.email}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">No Lead Appointed</span>
                      )}
                    </td>
                    <td className="py-3">
                      {item.lead ? (
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                          item.lead.role === 'Admin'
                            ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300'
                            : 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                        }`}>
                          {item.lead.role === 'Admin' ? 'Squad Manager (Admin)' : 'Team Lead'}
                        </span>
                      ) : (
                        <span className="text-[10px] text-amber-500 font-bold">Pending Assignment</span>
                      )}
                    </td>
                    <td className="py-3 text-slate-500">{item.lead?.email || '—'}</td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setLeadTeamId(item.team._id);
                          if (item.lead) {
                            setLeadEmail(item.lead.email);
                            setLeadName(item.lead.name || '');
                            setLeadRole(item.lead.role);
                          }
                          setShowAssignLeadModal(true);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 font-bold text-[11px] transition"
                      >
                        {item.lead ? 'Reassign / Edit' : '+ Appoint Lead'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. CROSS-TEAM PRODUCTIVITY COMPARISON TABLE */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <BarChart3 size={17} className="text-purple-600 dark:text-purple-400" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Cross-Team Velocity & Execution Comparison
            </h3>
          </div>
          <span className="text-[11px] text-slate-400 font-semibold">Side-by-side squad metrics</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-100 dark:border-zinc-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="pb-3">Squad / Team</th>
                <th className="pb-3 text-center">Members</th>
                <th className="pb-3 text-center">Total Tasks</th>
                <th className="pb-3 text-center">Completed</th>
                <th className="pb-3 text-center">In Flight</th>
                <th className="pb-3 text-center">Urgent</th>
                <th className="pb-3 text-right">Delivery Pace</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 font-medium">
              {crossTeamComparison.map((comp) => (
                <tr key={comp.teamId} className="hover:bg-slate-50 dark:hover:bg-zinc-800/40">
                  <td className="py-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{comp.icon}</span>
                    <span>{comp.teamName}</span>
                  </td>
                  <td className="py-3 text-center">{comp.memberCount}</td>
                  <td className="py-3 text-center">{comp.totalTasks}</td>
                  <td className="py-3 text-center text-emerald-600 dark:text-emerald-400 font-bold">
                    {comp.completedTasks}
                  </td>
                  <td className="py-3 text-center text-indigo-600 dark:text-indigo-400">
                    {comp.inProgressTasks}
                  </td>
                  <td className="py-3 text-center text-rose-500 font-bold">
                    {comp.urgentTasks}
                  </td>
                  <td className="py-3 text-right">
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold">
                      {comp.velocityRate}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: CREATE SQUAD UNDER ORG */}
      {showCreateTeamModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              Create New Squad under {activeOrg.name}
            </h3>
            <form onSubmit={handleCreateTeamUnderOrg} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Squad Name *
                </label>
                <input
                  type="text"
                  required
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. Mobile Engineering, Core Infra, Growth..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={teamDesc}
                  onChange={(e) => setTeamDesc(e.target.value)}
                  placeholder="Department focus and goals..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowCreateTeamModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingTeam}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition shadow-sm"
                >
                  {creatingTeam ? 'Creating...' : 'Create Squad'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: TRANSFER MEMBER BETWEEN TEAMS */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              Transfer Member Between Teams
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Move a contributor or lead seamlessly between squads while preserving their task history and private workspace.
            </p>

            <form onSubmit={handleTransferMember} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Source Team *
                </label>
                <select
                  required
                  value={transferFromTeam}
                  onChange={(e) => setTransferFromTeam(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                >
                  <option value="">Select source team...</option>
                  {teams.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name} ({t.members?.length || 0} members)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Member to Transfer *
                </label>
                <select
                  required
                  value={transferMemberEmail}
                  onChange={(e) => setTransferMemberEmail(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                >
                  <option value="">Select member...</option>
                  {transferFromTeam &&
                    teams
                      .find((t) => t._id === transferFromTeam)
                      ?.members?.map((m) => (
                        <option key={m.email} value={m.email}>
                          {m.name || m.email} ({m.email})
                        </option>
                      ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Destination Team *
                  </label>
                  <select
                    required
                    value={transferToTeam}
                    onChange={(e) => setTransferToTeam(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                  >
                    <option value="">Select destination...</option>
                    {teams.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    New Role in Destination
                  </label>
                  <select
                    value={transferRole}
                    onChange={(e) => setTransferRole(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                  >
                    <option value="Member">Member</option>
                    <option value="Team Lead">Team Lead</option>
                    <option value="Admin">Admin</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowTransferModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={transferring}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition shadow-sm"
                >
                  {transferring ? 'Transferring...' : 'Execute Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: ORG BROADCAST */}
      {showBroadcastModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              Organization-Wide Broadcast
            </h3>
            <p className="text-xs text-slate-500">
              Broadcast an announcement across all teams and departments simultaneously.
            </p>

            <form onSubmit={handleBroadcast} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Broadcast Headline *
                </label>
                <input
                  type="text"
                  required
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  placeholder="e.g. All-Hands Meeting, Global System Maintenance..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Message Content *
                </label>
                <textarea
                  rows={4}
                  required
                  value={broadcastContent}
                  onChange={(e) => setBroadcastContent(e.target.value)}
                  placeholder="Detailed announcement visible to all teams..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowBroadcastModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={broadcasting}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition shadow-sm"
                >
                  {broadcasting ? 'Broadcasting...' : 'Broadcast to All Teams'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL 4: APPOINT SQUAD LEAD / MANAGER */}
      {showAssignLeadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2">
              <Shield size={20} className="text-purple-600 dark:text-purple-400" />
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Appoint Squad Lead / Manager
              </h3>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Designate a Team Lead (for sprint execution & assignments) or a Squad Manager (Admin) for department governance.
            </p>

            <form onSubmit={handleAssignLead} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Target Squad *
                </label>
                <select
                  required
                  value={leadTeamId}
                  onChange={(e) => setLeadTeamId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                >
                  <option value="">Select squad...</option>
                  {teams.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.icon || '👥'} {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Lead Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={leadEmail}
                  onChange={(e) => setLeadEmail(e.target.value)}
                  placeholder="manager@example.com"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Full Name (Optional)
                </label>
                <input
                  type="text"
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder="e.g. Sarah Connor"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Leadership Role *
                </label>
                <select
                  value={leadRole}
                  onChange={(e) => setLeadRole(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                >
                  <option value="Team Lead">Team Lead (Assign tasks, priorities, announcements & monitor velocity)</option>
                  <option value="Admin">Squad Manager / Admin (Full squad governance, member permissions & settings)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowAssignLeadModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assigningLead}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition shadow-sm"
                >
                  {assigningLead ? 'Appointing...' : 'Confirm Appointment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
