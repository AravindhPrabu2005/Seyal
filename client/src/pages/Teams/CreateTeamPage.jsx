import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  ArrowLeft,
  Sparkles,
  Plus,
  Trash2,
  Mail,
  CheckCircle2,
  Shield,
  Layers,
} from 'lucide-react';
import { api } from '../../api';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

const ICON_PRESETS = ['👥', '🚀', '💡', '⚡', '🎯', '🛠️', '🛡️', '🌐', '💻', '🎨', '🔥', '📈'];

export const CreateTeamPage = () => {
  const navigate = useNavigate();
  const { refreshTeams, switchWorkspace, userPlan } = useWorkspace();
  const { toast } = useNotification();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('👥');
  const [loading, setLoading] = useState(false);

  // Invite list on creation
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Member');
  const [pendingInvites, setPendingInvites] = useState([]);

  const handleAddInvite = (e) => {
    e.preventDefault();
    if (!inviteEmail || !inviteEmail.includes('@')) {
      toast('Please enter a valid email', 'error');
      return;
    }
    const emailNorm = inviteEmail.toLowerCase().trim();
    if (pendingInvites.some((i) => i.email === emailNorm)) {
      toast('Email already added to invite list', 'info');
      return;
    }
    setPendingInvites((prev) => [...prev, { email: emailNorm, role: inviteRole }]);
    setInviteEmail('');
    sounds.playClick();
  };

  const handleRemoveInvite = (email) => {
    setPendingInvites((prev) => prev.filter((i) => i.email !== email));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast('Team name is required', 'error');
      return;
    }

    setLoading(true);
    try {
      // 1. Create team
      const res = await api.createTeam({
        name: name.trim(),
        description: description.trim(),
        icon,
      });

      const createdTeam = res.data;

      // 2. Dispatch any pending member invites
      if (pendingInvites.length > 0 && createdTeam?._id) {
        for (const inv of pendingInvites) {
          try {
            await api.inviteTeamMember(createdTeam._id, {
              email: inv.email,
              role: inv.role,
            });
          } catch (invErr) {
            console.warn('Failed to invite:', inv.email);
          }
        }
      }

      await refreshTeams();
      switchWorkspace('team', createdTeam._id);
      sounds.playSuccess();
      toast(`Team workspace "${createdTeam.name}" created! 🎉`, 'success');
      navigate('/team/dashboard');
    } catch (err) {
      toast(err.message || 'Failed to create team', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-8 px-4 sm:px-6">
      {/* Back button */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white mb-6 transition"
      >
        <ArrowLeft size={14} />
        <span>Back</span>
      </button>

      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Workspace Setup
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            Create Team Workspace
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Set up a unified team space with shared dashboards, task assignment, team calendar, and shared notes.
          </p>
        </div>

        <form onSubmit={handleCreate} className="space-y-5">
          {/* Team Icon & Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
              Team Workspace Icon
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {ICON_PRESETS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  className={`w-10 h-10 rounded-2xl text-lg flex items-center justify-center transition border ${
                    icon === ic
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 shadow-xs scale-105'
                      : 'border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {ic}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
              Team Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Engineering Squad, Product Design, Marketing..."
              className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-2xl py-2.5 px-4 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none transition"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
              Mission / Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this team working on together?"
              className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-2xl p-3 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none transition resize-none"
            />
          </div>

          {/* Member Invitations */}
          <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 space-y-3">
            <div>
              <h3 className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                Invite Team Members (Optional)
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Invite colleagues through email with dedicated permissions (Admin, Team Lead, Member).
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colleague@example.com"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl py-2 pl-10 pr-4 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none"
                />
              </div>

              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 dark:text-zinc-300 outline-none cursor-pointer"
              >
                <option value="Member">Role: Member</option>
                <option value="Team Lead">Role: Team Lead</option>
                <option value="Admin">Role: Admin</option>
              </select>

              <button
                type="button"
                onClick={handleAddInvite}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold transition flex items-center justify-center gap-1"
              >
                <Plus size={14} />
                <span>Add</span>
              </button>
            </div>

            {/* Added Invites List */}
            {pendingInvites.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {pendingInvites.map((inv) => (
                  <div
                    key={inv.email}
                    className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800 dark:text-zinc-200">{inv.email}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-bold">
                        {inv.role}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveInvite(inv.email)}
                      className="text-slate-400 hover:text-rose-600 transition p-1"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60 flex items-start gap-2.5">
            <Shield size={16} className="text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
            <p className="text-xs text-indigo-950 dark:text-indigo-200">
              <strong>Personal Privacy Assured</strong>: Every member maintains their own completely private sandbox. Personal notes, habits, and focus logs will never be visible to other team members.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm transition flex items-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <Users size={15} />
                  <span>Create Team Workspace</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
