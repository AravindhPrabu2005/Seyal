import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  CheckSquare,
  Calendar,
  FileText,
  Megaphone,
  BarChart3,
  Plus,
  ArrowRight,
  Shield,
  Clock,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Paperclip,
  MessageSquare,
  UserCheck,
  Mail,
  Flame,
  Video,
  Building,
  Trash2,
  AlertTriangle,
  X,
} from 'lucide-react';
import { api } from '../../api';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';
import { PageSkeleton } from '../../components/Common/PageSkeleton';

export const TeamDashboardPage = () => {
  const { activeTeam, activeTeamId, switchWorkspace } = useWorkspace();
  const { user } = useAuth();
  const { toast } = useNotification();
  const navigate = useNavigate();

  // Instant SWR Cache for 0ms Perceived Team Dashboard Load
  const [cachedData] = useState(() => {
    if (!activeTeamId) return null;
    try {
      const saved = localStorage.getItem(`seyal_team_dash_${activeTeamId}`);
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  });

  const [loading, setLoading] = useState(() => !cachedData);
  const [teamStats, setTeamStats] = useState(() => cachedData?.teamStats || null);
  const [tasks, setTasks] = useState(() => cachedData?.tasks || []);
  const [announcements, setAnnouncements] = useState(() => cachedData?.announcements || []);
  const [activities, setActivities] = useState(() => cachedData?.activities || []);
  const [meetings, setMeetings] = useState(() => cachedData?.meetings || []);
  const [userRole, setUserRole] = useState(() => cachedData?.userRole || 'Member');

  // Quick Action Modals
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);

  // Form states for quick task creation
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState('medium');
  const [taskDeadline, setTaskDeadline] = useState('');
  const [taskAssigneeEmail, setTaskAssigneeEmail] = useState('');
  const [creatingTask, setCreatingTask] = useState(false);

  // Form states for announcement creation
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annPinned, setAnnPinned] = useState(true);
  const [postingAnn, setPostingAnn] = useState(false);

  // Form states for member invite
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Member');
  const [inviting, setInviting] = useState(false);

  // Team Deletion Modal State
  const [showDeleteTeamModal, setShowDeleteTeamModal] = useState(false);
  const [confirmTeamName, setConfirmTeamName] = useState('');
  const [deletingTeam, setDeletingTeam] = useState(false);

  const fetchDashboardData = async () => {
    if (!activeTeamId) {
      setLoading(false);
      return;
    }

    try {
      if (!cachedData) setLoading(true);
      const [teamRes, tasksRes, annRes, actRes, eventsRes] = await Promise.all([
        api.getTeam(activeTeamId),
        api.getTeamTasks(activeTeamId),
        api.getAnnouncements({ teamId: activeTeamId }),
        api.getTeamActivities(activeTeamId),
        api.getEvents({ teamId: activeTeamId }),
      ]);

      const stats = teamRes.success ? (teamRes.data.stats || {}) : {};
      const role = teamRes.success ? (teamRes.data.userRole || 'Member') : 'Member';
      const taskList = tasksRes.data || [];
      const annList = annRes.data || [];
      const actList = actRes.data || [];
      const meetList = eventsRes.data || [];

      setTeamStats(stats);
      setUserRole(role);
      setTasks(taskList);
      setAnnouncements(annList);
      setActivities(actList);
      setMeetings(meetList);

      try {
        localStorage.setItem(
          `seyal_team_dash_${activeTeamId}`,
          JSON.stringify({
            teamStats: stats,
            userRole: role,
            tasks: taskList,
            announcements: annList,
            activities: actList,
            meetings: meetList,
          })
        );
      } catch (e) {}
    } catch (err) {
      if (!cachedData) {
        toast('Failed to load team dashboard', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [activeTeamId]);

  // Quick Task Creation Handler
  const handleQuickCreateTask = async (e) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;

    setCreatingTask(true);
    try {
      const targetMember = activeTeam?.members?.find((m) => m.email === taskAssigneeEmail);
      await api.createTeamTask(activeTeamId, {
        title: taskTitle.trim(),
        priority: taskPriority,
        deadline: taskDeadline || null,
        assignedTo: targetMember ? { email: targetMember.email, name: targetMember.name, avatar: targetMember.avatar } : null,
      });

      sounds.playSuccess();
      toast('Team task assigned! 📋', 'success');
      setTaskTitle('');
      setTaskDeadline('');
      setShowTaskModal(false);
      fetchDashboardData();
    } catch (err) {
      toast(err.message || 'Failed to create task', 'error');
    } finally {
      setCreatingTask(false);
    }
  };

  // Quick Announcement Handler
  const handlePostAnnouncement = async (e) => {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim()) return;

    setPostingAnn(true);
    try {
      await api.createAnnouncement({
        title: annTitle.trim(),
        content: annContent.trim(),
        scope: 'team',
        teamId: activeTeamId,
        isPinned: annPinned,
      });

      sounds.playSuccess();
      toast('Announcement broadcasted to team! 📢', 'success');
      setAnnTitle('');
      setAnnContent('');
      setShowAnnouncementModal(false);
      fetchDashboardData();
    } catch (err) {
      toast(err.message || 'Failed to post announcement', 'error');
    } finally {
      setPostingAnn(false);
    }
  };

  // Quick Member Invite Handler
  const handleInviteMember = async (e) => {
    e.preventDefault();
    if (!inviteEmail || !inviteEmail.includes('@')) return;

    setInviting(true);
    try {
      await api.inviteTeamMember(activeTeamId, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });

      sounds.playSuccess();
      toast(`Invited ${inviteEmail} as "${inviteRole}"! 🎉`, 'success');
      setInviteEmail('');
      setShowInviteModal(false);
      fetchDashboardData();
    } catch (err) {
      toast(err.message || 'Failed to invite member', 'error');
    } finally {
      setInviting(false);
    }
  };

  // Permanently Delete Entire Team Workspace
  const handleDeleteTeam = async (e) => {
    e?.preventDefault?.();
    if (confirmTeamName.trim() !== activeTeam?.name) return;

    setDeletingTeam(true);
    try {
      await api.deleteTeam(activeTeamId);
      sounds.playSuccess();
      toast(`Team workspace "${activeTeam?.name}" has been permanently deleted.`, 'info');
      setShowDeleteTeamModal(false);
      switchWorkspace('personal');
      navigate('/dashboard');
    } catch (err) {
      toast(err.message || 'Failed to delete team workspace', 'error');
    } finally {
      setDeletingTeam(false);
    }
  };

  if (!activeTeamId || !activeTeam) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto text-2xl shadow-sm">
          👥
        </div>
        <h2 className="text-2xl font-black text-slate-900 dark:text-white">
          No Team Workspace Selected
        </h2>
        <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
          Create or join a team workspace to collaborate on shared tasks, documents, events, and milestones.
        </p>
        <Link
          to="/team/create"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-sm transition"
        >
          <Plus size={15} />
          <span>Create Team Workspace</span>
        </Link>
      </div>
    );
  }

  if (loading && !cachedData) {
    return <PageSkeleton type="dashboard" showTips={true} />;
  }

  const inFlightTasks = tasks.filter((t) => t.status !== 'done');
  const completedTasks = tasks.filter((t) => t.status === 'done');
  const myAssignedTasks = tasks.filter((t) => t.assignedTo?.email === user?.email);
  const pinnedAnnouncements = announcements.filter((a) => a.isPinned);

  return (
    <div className="space-y-6 pb-12">
      {/* 1. TEAM HEADER CARD */}
      <div className="rounded-3xl p-6 sm:p-8 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6 transition-colors">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 text-white flex items-center justify-center font-black text-2xl shadow-sm shrink-0">
            {activeTeam.icon || '👥'}
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {activeTeam.name}
              </h1>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/40 uppercase">
                Your Role: {userRole}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-xl">
              {activeTeam.description || 'Shared team workspace for projects, tasks, and documentation.'}
            </p>
          </div>
        </div>

        {/* Action Button Strip */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => navigate('/team/calendar')}
            className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5"
          >
            <Video size={14} />
            <span>Schedule Meeting</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTaskModal(true)}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5"
          >
            <Plus size={14} />
            <span>Assign Task</span>
          </button>

          {(userRole === 'Admin' || userRole === 'Team Lead') && (
            <button
              type="button"
              onClick={() => setShowAnnouncementModal(true)}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 text-xs font-bold transition flex items-center gap-1.5"
            >
              <Megaphone size={14} className="text-indigo-600 dark:text-indigo-400" />
              <span>Announce</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowInviteModal(true)}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 text-xs font-bold transition flex items-center gap-1.5"
          >
            <UserCheck size={14} className="text-emerald-500" />
            <span>Invite</span>
          </button>

          {(userRole === 'Admin' || userRole === 'Team Lead' || activeTeam.owner === user?._id || activeTeam.owner === user?.id) && (
            <button
              type="button"
              onClick={() => {
                setConfirmTeamName('');
                setShowDeleteTeamModal(true);
              }}
              className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/40 text-rose-600 dark:text-rose-400 text-xs font-bold transition flex items-center gap-1.5"
              title="Delete this team workspace"
            >
              <Trash2 size={14} />
              <span>Delete Team</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. PINNED TEAM ANNOUNCEMENT BANNER */}
      {pinnedAnnouncements.length > 0 && (
        <div className="space-y-3">
          {pinnedAnnouncements.map((ann) => (
            <div
              key={ann._id}
              className="p-4 rounded-2xl bg-gradient-to-r from-indigo-50/90 to-purple-50/90 dark:from-indigo-950/40 dark:to-purple-950/40 border border-indigo-200 dark:border-indigo-800/60 shadow-xs flex items-start justify-between gap-4 animate-fadeIn"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="p-2 rounded-xl bg-indigo-600 text-white shrink-0 mt-0.5 shadow-2xs">
                  <Megaphone size={16} />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 bg-white dark:bg-zinc-900 px-1.5 py-0.5 rounded border border-indigo-200 dark:border-indigo-800/40">
                      Team Announcement
                    </span>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                      {ann.title}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                    {ann.content}
                  </p>
                  <p className="text-[10px] text-slate-400 dark:text-zinc-500">
                    Broadcasted by {ann.author?.name} ({ann.author?.role}) • {new Date(ann.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 3. TEAM KPI STATS CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Tasks */}
        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase tracking-wider">Total Tasks</span>
            <CheckSquare size={16} className="text-indigo-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white">{tasks.length}</p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium">
            {inFlightTasks.length} in flight • {completedTasks.length} completed
          </p>
        </div>

        {/* Assigned to Me */}
        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase tracking-wider">My Tasks</span>
            <Users size={16} className="text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white">{myAssignedTasks.length}</p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
            Directly assigned to you
          </p>
        </div>

        {/* Velocity Rate */}
        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase tracking-wider">Velocity</span>
            <BarChart3 size={16} className="text-purple-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white">
            {teamStats?.velocityRate ?? (tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 100)}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium">
            Milestone completion pace
          </p>
        </div>

        {/* Team Members */}
        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase tracking-wider">Team Roster</span>
            <UserCheck size={16} className="text-indigo-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white">
            {activeTeam.members?.length || 1}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium truncate">
            Active members & leads
          </p>
        </div>
      </div>

      {/* UPCOMING TEAM MEETINGS SECTION */}
      <div className="rounded-3xl p-6 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-50 dark:bg-cyan-950/40 text-cyan-600 dark:text-cyan-400">
              <Video size={17} />
            </div>
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <span>Upcoming Team Meetings</span>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300">
                  Online & In-Person
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Scheduled team calls, sprint syncs, and conference room bookings
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/team/calendar')}
            className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
          >
            <span>Full Calendar</span>
            <ArrowRight size={13} />
          </button>
        </div>

        {meetings.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400 space-y-2">
            <p>No upcoming meetings scheduled for this team workspace.</p>
            <button
              type="button"
              onClick={() => navigate('/team/calendar')}
              className="px-3.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs inline-flex items-center gap-1.5 transition shadow-2xs"
            >
              <Video size={13} />
              <span>Schedule a Meeting</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {meetings.slice(0, 6).map((m) => (
              <div
                key={m._id}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700/80 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    {m.meetingType === 'online' ? (
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300 flex items-center gap-1">
                        <Video size={10} />
                        <span>Online Call</span>
                      </span>
                    ) : m.meetingType === 'offline' ? (
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 flex items-center gap-1">
                        <Building size={10} />
                        <span>In-Person</span>
                      </span>
                    ) : (
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                        {m.category || 'Meeting'}
                      </span>
                    )}

                    <span className="text-[10px] text-slate-400 font-medium">
                      {new Date(m.startDate).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </span>
                  </div>

                  <h3 className="font-bold text-xs text-slate-900 dark:text-white line-clamp-1">
                    {m.title}
                  </h3>

                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                    <Clock size={11} className="text-indigo-500" />
                    <span>
                      {new Date(m.startDate).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                    </span>
                    {m.roomLocation && (
                      <>
                        <span>•</span>
                        <span className="truncate max-w-[150px]">{m.roomLocation.split('(')[0]}</span>
                      </>
                    )}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-200/60 dark:border-zinc-700/60 flex items-center justify-between gap-2">
                  {m.meetingUrl ? (
                    <a
                      href={m.meetingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs"
                    >
                      <Video size={11} />
                      <span>Join Call</span>
                    </a>
                  ) : (
                    <span className="text-[10px] text-slate-400 italic">In-person meeting</span>
                  )}

                  {m.noteId ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/notes?id=${m.noteId}`)}
                      className="px-2 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-[11px] font-bold"
                    >
                      📄 Notes
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigate('/team/calendar')}
                      className="text-[11px] text-slate-500 dark:text-zinc-400 font-semibold hover:underline"
                    >
                      Details →
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. MAIN DASHBOARD CONTENT: RECENT TASKS & ACTIVITY FEED */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: In-Flight Team Tasks */}
        <div className="lg:col-span-2 rounded-3xl p-6 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <CheckSquare size={17} className="text-indigo-600 dark:text-indigo-400" />
              <h2 className="font-bold text-base text-slate-900 dark:text-white">
                Team Tasks in Progress ({inFlightTasks.length})
              </h2>
            </div>
            <Link
              to="/todos"
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
            >
              <span>View To-Do</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          <div className="space-y-2.5">
            {inFlightTasks.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                <p>No pending team tasks. All milestones achieved! 🎉</p>
                <button
                  type="button"
                  onClick={() => setShowTaskModal(true)}
                  className="mt-2 text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
                >
                  + Assign a new task
                </button>
              </div>
            ) : (
              inFlightTasks.slice(0, 6).map((task) => (
                <div
                  key={task._id}
                  onClick={() => navigate('/todos')}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700/80 hover:border-indigo-400 dark:hover:border-indigo-500 cursor-pointer transition flex items-center justify-between gap-3 group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded uppercase shrink-0 ${
                        task.priority === 'urgent'
                          ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400'
                          : task.priority === 'high'
                          ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400'
                          : 'bg-slate-200 dark:bg-zinc-700 text-slate-700 dark:text-zinc-300'
                      }`}
                    >
                      {task.priority}
                    </span>
                    <div className="truncate">
                      <p className="font-bold text-xs text-slate-900 dark:text-white truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                        {task.title}
                      </p>
                      {task.deadline && (
                        <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Clock size={11} />
                          <span>Due {new Date(task.deadline).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {task.comments?.length > 0 && (
                      <span className="flex items-center gap-1 text-[11px] text-slate-400">
                        <MessageSquare size={12} />
                        <span>{task.comments.length}</span>
                      </span>
                    )}

                    {task.assignedTo?.email ? (
                      <div
                        className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-[11px] font-semibold text-slate-700 dark:text-zinc-300"
                        title={`Assigned to ${task.assignedTo.name} (${task.assignedTo.email})`}
                      >
                        <div className="w-4 h-4 rounded-full bg-indigo-600 text-white text-[9px] font-bold flex items-center justify-center">
                          {task.assignedTo.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="truncate max-w-[80px]">{task.assignedTo.name}</span>
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-400 italic">Unassigned</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Col: Member Activity Stream */}
        <div className="rounded-3xl p-6 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <Clock size={16} className="text-indigo-600 dark:text-indigo-400" />
              <h2 className="font-bold text-base text-slate-900 dark:text-white">
                Member Activity
              </h2>
            </div>
            <span className="text-[10px] font-bold text-slate-400">Live</span>
          </div>

          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {activities.length === 0 ? (
              <p className="text-center py-12 text-xs text-slate-400">
                No recent team activity logged yet.
              </p>
            ) : (
              activities.slice(0, 15).map((act) => (
                <div key={act._id} className="flex items-start gap-2.5 text-xs">
                  <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-zinc-700 text-slate-700 dark:text-zinc-300 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    {act.actor?.name?.charAt(0).toUpperCase() || 'M'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-slate-800 dark:text-zinc-200 leading-snug">
                      <strong className="font-bold">{act.actor?.name}</strong> {act.details}
                    </p>
                    <span className="text-[10px] text-slate-400">
                      {new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 5. DANGER ZONE: DELETE TEAM WORKSPACE */}
      {(userRole === 'Admin' || userRole === 'Team Lead' || activeTeam.owner === user?._id || activeTeam.owner === user?.id) && (
        <div className="rounded-3xl p-6 bg-white dark:bg-zinc-900 border border-rose-200 dark:border-rose-900/40 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-rose-100 dark:border-rose-900/30">
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
              <Trash2 size={16} />
            </div>
            <div>
              <h3 className="font-bold text-rose-600 dark:text-rose-400 text-base">
                Danger Zone: Delete Team Workspace
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Permanently delete "{activeTeam.name}" and all shared projects
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40">
            <div className="space-y-1 max-w-xl">
              <p className="font-bold text-xs text-rose-800 dark:text-rose-200">
                Permanently Delete This Team Space
              </p>
              <p className="text-[11px] text-rose-700/80 dark:text-rose-300/80 leading-relaxed">
                Deleting this team workspace will permanently remove all shared team tasks, discussion announcements, team documents/notes, and activity logs for all members.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setConfirmTeamName('');
                setShowDeleteTeamModal(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 shrink-0 transition active:scale-95"
            >
              <Trash2 size={14} />
              <span>Delete Team Workspace...</span>
            </button>
          </div>
        </div>
      )}

      {/* MODAL 1: ASSIGN TASK MODAL */}
      {showTaskModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              Create & Assign Team Task
            </h3>
            <form onSubmit={handleQuickCreateTask} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Task Title *
                </label>
                <input
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="e.g. Design landing page hero, fix auth bug..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Deadline (Optional)
                  </label>
                  <input
                    type="date"
                    value={taskDeadline}
                    onChange={(e) => setTaskDeadline(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Assign To Team Member
                </label>
                <select
                  value={taskAssigneeEmail}
                  onChange={(e) => setTaskAssigneeEmail(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                >
                  <option value="">Unassigned</option>
                  {(activeTeam.members || []).map((m) => (
                    <option key={m.email} value={m.email}>
                      {m.name || m.email} ({m.role}) — {m.email}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowTaskModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingTask}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-sm"
                >
                  {creatingTask ? 'Assigning...' : 'Assign Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: POST ANNOUNCEMENT MODAL */}
      {showAnnouncementModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              Broadcast Team Announcement
            </h3>
            <form onSubmit={handlePostAnnouncement} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Announcement Headline *
                </label>
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="e.g. Q4 Sprint Goal, Product Release at 3 PM..."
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
                  value={annContent}
                  onChange={(e) => setAnnContent(e.target.value)}
                  placeholder="Important information for all team members..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none resize-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="annPinned"
                  checked={annPinned}
                  onChange={(e) => setAnnPinned(e.target.checked)}
                  className="rounded text-indigo-600"
                />
                <label htmlFor="annPinned" className="text-xs font-semibold text-slate-700 dark:text-zinc-300 cursor-pointer">
                  Pin to top of Team Dashboard
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowAnnouncementModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={postingAnn}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-sm"
                >
                  {postingAnn ? 'Posting...' : 'Broadcast'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: INVITE MEMBER MODAL */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              Invite Member to {activeTeam.name}
            </h3>
            <form onSubmit={handleInviteMember} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Colleague's Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colleague@company.com"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Permission Role
                </label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                >
                  <option value="Member">Member (Collaborate on tasks & docs)</option>
                  <option value="Team Lead">Team Lead (Assign tasks & broadcast announcements)</option>
                  <option value="Admin">Admin (Full workspace governance)</option>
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
                  {inviting ? 'Inviting...' : 'Send Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: DELETE TEAM WORKSPACE */}
      {showDeleteTeamModal && (
        <div
          onClick={() => setShowDeleteTeamModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-zinc-900 border border-rose-200 dark:border-rose-900/60 rounded-3xl shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                    Delete Team Workspace?
                  </h3>
                  <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                    Irreversible action for all {teamStats?.memberCount || 'team'} members
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDeleteTeamModal(false)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 text-xs text-rose-800 dark:text-rose-200 space-y-1 leading-relaxed">
              <p className="font-bold">Are you sure you want to delete "{activeTeam.name}"?</p>
              <p className="text-[11px] text-rose-700/90 dark:text-rose-300/90">
                All team tasks ({tasks.length}), announcements ({announcements.length}), team notes, and activity history will be deleted immediately. Members will lose access to this workspace.
              </p>
            </div>

            <form onSubmit={handleDeleteTeam} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
                  To confirm, type <span className="font-mono text-rose-600 dark:text-rose-400 font-black">{activeTeam.name}</span> below:
                </label>
                <input
                  type="text"
                  placeholder={activeTeam.name}
                  value={confirmTeamName}
                  onChange={(e) => setConfirmTeamName(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-rose-500 rounded-xl px-3.5 py-2 text-xs font-mono font-bold text-slate-900 dark:text-zinc-100 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowDeleteTeamModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={confirmTeamName.trim() !== activeTeam.name || deletingTeam}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Trash2 size={14} className={deletingTeam ? 'animate-spin' : ''} />
                  <span>{deletingTeam ? 'Deleting Workspace...' : 'Permanently Delete Team'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
