import React, { useState } from 'react';
import {
  Users,
  UserCheck,
  Plus,
  Mail,
  Shield,
  Trash2,
  CheckCircle2,
  Clock,
  ChevronDown,
  Sparkles,
  Search,
  Copy,
  Check,
  RotateCw,
  Send,
  UserPlus,
} from 'lucide-react';
import { api } from '../../api';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

export const TeamMembersPage = () => {
  const { activeTeam, activeTeamId, refreshTeams } = useWorkspace();
  const { user } = useAuth();
  const { toast } = useNotification();

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('Member');
  const [inviting, setInviting] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const members = activeTeam?.members || [];
  const isOwner = activeTeam?.owner === user?._id || activeTeam?.owner?._id === user?._id;
  const currentMember = members.find((m) => m.email === user?.email);
  const canManage = isOwner || currentMember?.role === 'Admin';

  const handleCopyInviteLink = () => {
    const inviteUrl = `${window.location.origin}/auth?teamId=${activeTeamId}`;
    navigator.clipboard.writeText(inviteUrl);
    sounds.playClick();
    setCopiedLink(true);
    toast('Team invite link copied to clipboard! 📋', 'success');
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmail || !inviteEmail.includes('@')) return;

    setInviting(true);
    try {
      await api.inviteTeamMember(activeTeamId, {
        email: inviteEmail.trim(),
        name: inviteName.trim(),
        role: inviteRole,
      });

      sounds.playSuccess();
      toast(`Invited ${inviteName || inviteEmail} as "${inviteRole}"! 🎉`, 'success');
      setInviteEmail('');
      setInviteName('');
      setShowInviteModal(false);
      refreshTeams();
    } catch (err) {
      toast(err.message || 'Failed to invite member', 'error');
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (memberId, newRole) => {
    sounds.playClick();
    try {
      await api.updateMemberRole(activeTeamId, memberId, newRole);
      toast(`Role updated to "${newRole}"`, 'success');
      refreshTeams();
    } catch (err) {
      toast(err.message || 'Failed to change role', 'error');
    }
  };

  const handleResendInvite = async (email, role) => {
    sounds.playClick();
    try {
      await api.inviteTeamMember(activeTeamId, { email, role });
      toast(`Invitation re-sent to ${email}! 🚀`, 'success');
    } catch (err) {
      toast(err.message || 'Failed to resend invite', 'error');
    }
  };

  const handleRemoveMember = async (memberId, memberEmail) => {
    if (!window.confirm(`Are you sure you want to remove ${memberEmail} from this team?`)) return;
    sounds.playClick();
    try {
      await api.removeTeamMember(activeTeamId, memberId);
      toast(`Removed ${memberEmail} from team`, 'info');
      refreshTeams();
    } catch (err) {
      toast(err.message || 'Failed to remove member', 'error');
    }
  };

  // Filtered members list
  const filteredMembers = members.filter((m) => {
    const matchesSearch =
      !searchQuery ||
      m.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.email?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesRole =
      roleFilter === 'all'
        ? true
        : roleFilter === 'invited'
        ? m.status === 'invited'
        : m.role === roleFilter;

    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* 1. HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Workspace Governance
            </span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Team Members & Roles ({members.length})
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Manage your team roster, assign roles (Admin, Team Lead, Member), and invite colleagues.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <button
            type="button"
            onClick={handleCopyInviteLink}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-bold transition flex items-center gap-1.5 shadow-2xs"
            title="Copy shareable invite link"
          >
            {copiedLink ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} className="text-indigo-500" />}
            <span>{copiedLink ? 'Link Copied!' : 'Copy Invite Link'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowInviteModal(true)}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5"
          >
            <UserPlus size={14} />
            <span>Invite Team Member</span>
          </button>
        </div>
      </div>

      {/* 2. PRIVACY REMINDER CALLOUT */}
      <div className="p-4 rounded-3xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 flex items-start gap-3">
        <Shield size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
            Personal Workspace Privacy Guaranteed
          </p>
          <p className="text-[11px] text-emerald-800/90 dark:text-emerald-300/80 leading-relaxed">
            Every team member maintains an independent, strictly private personal workspace. Private notes, habits, personal to-dos, and focus logs remain completely confidential and are never visible to team members or admins.
          </p>
        </div>
      </div>

      {/* 3. ROLES REFERENCE GUIDE */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-1">
          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 uppercase">
            Admin
          </span>
          <p className="text-xs font-bold text-slate-900 dark:text-white">Workspace Governance</p>
          <p className="text-[11px] text-slate-500 leading-snug">Full control over team settings, member roles, and task workflows.</p>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-1">
          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 uppercase">
            Team Lead
          </span>
          <p className="text-xs font-bold text-slate-900 dark:text-white">Squad Execution</p>
          <p className="text-[11px] text-slate-500 leading-snug">Create & assign tasks, broadcast team announcements, and monitor velocity.</p>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-1">
          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 uppercase">
            Member
          </span>
          <p className="text-xs font-bold text-slate-900 dark:text-white">Active Contributor</p>
          <p className="text-[11px] text-slate-500 leading-snug">Collaborate on assigned tasks, discussions, team notes, and calendar events.</p>
        </div>
      </div>

      {/* 4. SEARCH & FILTER CONTROLS */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3.5 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search member by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500 shadow-2xs"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 select-none">
          <button
            type="button"
            onClick={() => setRoleFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
              roleFilter === 'all'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800'
            }`}
          >
            All ({members.length})
          </button>
          <button
            type="button"
            onClick={() => setRoleFilter('Admin')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
              roleFilter === 'Admin'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800'
            }`}
          >
            Admins ({members.filter((m) => m.role === 'Admin').length})
          </button>
          <button
            type="button"
            onClick={() => setRoleFilter('Team Lead')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
              roleFilter === 'Team Lead'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800'
            }`}
          >
            Team Leads ({members.filter((m) => m.role === 'Team Lead').length})
          </button>
          <button
            type="button"
            onClick={() => setRoleFilter('Member')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
              roleFilter === 'Member'
                ? 'bg-slate-700 text-white shadow-xs'
                : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-800'
            }`}
          >
            Members ({members.filter((m) => m.role === 'Member').length})
          </button>
          {members.some((m) => m.status === 'invited') && (
            <button
              type="button"
              onClick={() => setRoleFilter('invited')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                roleFilter === 'invited'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-white dark:bg-zinc-900 text-amber-600 border border-amber-200 dark:border-amber-800'
              }`}
            >
              Pending Invites ({members.filter((m) => m.status === 'invited').length})
            </button>
          )}
        </div>
      </div>

      {/* 5. MEMBERS ROSTER TABLE */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl overflow-hidden shadow-sm">
        {filteredMembers.length === 0 ? (
          <div className="text-center py-12 p-6 space-y-2">
            <Users size={32} className="mx-auto text-slate-400" />
            <p className="text-sm font-bold text-slate-800 dark:text-zinc-200">No members match your search or filter</p>
            <p className="text-xs text-slate-400">Try clearing the search query or invite a new colleague.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-zinc-800">
            {filteredMembers.map((member) => (
              <div
                key={member._id}
                className="p-4 sm:p-5 flex items-center justify-between gap-4 flex-wrap hover:bg-slate-50/70 dark:hover:bg-zinc-850/40 transition"
              >
                {/* Member Avatar & Details */}
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-sm">
                    {member.name?.charAt(0).toUpperCase() || member.email?.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                        {member.name || member.email.split('@')[0]}
                      </p>
                      {member.email === user?.email && (
                        <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400">
                          You
                        </span>
                      )}
                      {member.status === 'invited' && (
                        <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
                          Pending Invite
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">{member.email}</p>
                  </div>
                </div>

                {/* Roles & Actions */}
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[11px] text-slate-400 hidden sm:inline">
                    Joined {new Date(member.joinedAt || Date.now()).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>

                  {member.status === 'invited' && canManage && (
                    <button
                      type="button"
                      onClick={() => handleResendInvite(member.email, member.role)}
                      className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-bold hover:bg-amber-100 transition flex items-center gap-1"
                      title="Resend invitation email"
                    >
                      <RotateCw size={12} />
                      <span>Resend</span>
                    </button>
                  )}

                  {canManage && member.email !== user?.email ? (
                    <select
                      value={member.role}
                      onChange={(e) => handleRoleChange(member._id, e.target.value)}
                      className="bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1 text-xs font-bold text-slate-800 dark:text-zinc-200 outline-none cursor-pointer"
                    >
                      <option value="Admin">Admin</option>
                      <option value="Team Lead">Team Lead</option>
                      <option value="Member">Member</option>
                    </select>
                  ) : (
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-xl uppercase ${
                        member.role === 'Admin'
                          ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300'
                          : member.role === 'Team Lead'
                          ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                          : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300'
                      }`}
                    >
                      {member.role}
                    </span>
                  )}

                  {canManage && member.email !== user?.email && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(member._id, member.email)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition"
                      title="Remove member from team"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* INVITE MODAL */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2">
              <UserPlus size={20} className="text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Invite Team Member
              </h3>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Send an invitation to join <strong>{activeTeam?.name}</strong>. Their personal workspace will remain strictly private and isolated.
            </p>

            <form onSubmit={handleInvite} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colleague@example.com"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Colleague's Full Name (Optional)
                </label>
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="e.g. Alex Morgan"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Assigned Team Role *
                </label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                >
                  <option value="Member">Member (Task contributor & collaborator)</option>
                  <option value="Team Lead">Team Lead (Assign tasks, priorities & broadcast team announcements)</option>
                  <option value="Admin">Admin (Full workspace governance & settings)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={inviting}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-sm"
                >
                  {inviting ? 'Sending Invite...' : 'Send Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
