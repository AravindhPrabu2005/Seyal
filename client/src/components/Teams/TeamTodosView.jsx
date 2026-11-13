import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckSquare,
  Plus,
  Search,
  CheckCircle2,
  Circle,
  Clock,
  Trash2,
  X,
  AlertCircle,
  Users,
  UserCheck,
  Send,
  MessageSquare,
  Calendar as CalendarIcon,
  LayoutGrid,
  Filter,
  Sparkles,
  ArrowUpDown,
  Check,
  ChevronDown,
  Building2,
  FolderPlus,
  FileText,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { api } from '../../api';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

export const TeamTodosView = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { workspaceType, activeTeamId, activeTeam, teams } = useWorkspace();
  const { toast } = useNotification();

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedMemberFilter, setSelectedMemberFilter] = useState('all'); // 'all' | 'assigned_to_me' | 'unassigned' | memberEmail
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'todo' | 'in_progress' | 'review' | 'done'
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [sortBy, setSortBy] = useState('deadline'); // 'deadline' | 'priority' | 'newest'

  // Task Creation Form State
  const [newTitle, setNewTitle] = useState('');
  const [newAssigneeEmail, setNewAssigneeEmail] = useState('');
  const [newPriority, setNewPriority] = useState('medium');
  const [newDeadline, setNewDeadline] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);
  const [showAdvancedCreate, setShowAdvancedCreate] = useState(false);

  // Sliding Task Details & Discussion Drawer
  const [activeTaskId, setActiveTaskId] = useState(null);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  // Determine current user's role in the active team
  const currentMember = useMemo(() => {
    if (!activeTeam?.members || !user) return null;
    return activeTeam.members.find(
      (m) =>
        m.email?.toLowerCase() === user.email?.toLowerCase() ||
        (m.user && (m.user === user._id || m.user?._id === user._id))
    );
  }, [activeTeam, user]);

  const isTeamLead = useMemo(() => {
    if (!activeTeam || !user) return false;
    const isOwner =
      activeTeam.owner === user._id ||
      activeTeam.owner?._id === user._id ||
      (typeof activeTeam.owner === 'string' && activeTeam.owner === user._id);
    const hasLeadRole =
      currentMember?.role === 'Team Lead' || currentMember?.role === 'Admin';
    return Boolean(isOwner || hasLeadRole);
  }, [activeTeam, user, currentMember]);

  // Default filters depending on role
  useEffect(() => {
    if (isTeamLead) {
      setSelectedMemberFilter('all');
    } else {
      setSelectedMemberFilter('assigned_to_me');
    }
  }, [isTeamLead, activeTeamId]);

  // Fetch Team Tasks
  const fetchTasks = async () => {
    if (!activeTeamId) return;
    try {
      setLoading(true);
      const res = await api.getTeamTasks(activeTeamId);
      setTasks(res.data || []);
    } catch (err) {
      console.warn('Failed to fetch team tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [activeTeamId]);

  useEffect(() => {
    const handleUpdate = () => fetchTasks();
    window.addEventListener('seyal_team_tasks_updated', handleUpdate);
    return () => window.removeEventListener('seyal_team_tasks_updated', handleUpdate);
  }, [activeTeamId]);

  // Keyboard shortcut to close drawer with ESC
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && activeTaskId) {
        setActiveTaskId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTaskId]);

  const activeTask = useMemo(() => {
    return tasks.find((t) => t._id === activeTaskId) || null;
  }, [tasks, activeTaskId]);

  // Workload Monitoring Statistics for Team Lead
  const memberStats = useMemo(() => {
    const members = activeTeam?.members || [];
    return members.map((m) => {
      const mEmail = m.email?.toLowerCase();
      const mTasks = tasks.filter((t) => t.assignedTo?.email?.toLowerCase() === mEmail);
      const doneCount = mTasks.filter((t) => t.status === 'done').length;
      const inProgressCount = mTasks.filter((t) => t.status === 'in_progress').length;
      const todoCount = mTasks.filter((t) => t.status === 'todo' || t.status === 'review').length;
      const total = mTasks.length;
      const completionRate = total > 0 ? Math.round((doneCount / total) * 100) : 0;
      return {
        ...m,
        total,
        doneCount,
        inProgressCount,
        todoCount,
        completionRate,
      };
    });
  }, [activeTeam?.members, tasks]);

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'done').length;
  const inProgressTasks = tasks.filter((t) => t.status === 'in_progress').length;
  const unassignedTasks = tasks.filter((t) => !t.assignedTo?.email).length;
  const myAssignedTasks = tasks.filter(
    (t) => t.assignedTo?.email?.toLowerCase() === user?.email?.toLowerCase()
  );
  const myDoneTasks = myAssignedTasks.filter((t) => t.status === 'done').length;

  // Filtered Task List
  const filteredTasks = useMemo(() => {
    return tasks
      .filter((task) => {
        // 1. Search Query
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const matchTitle = (task.title || '').toLowerCase().includes(q);
          const matchDesc = (task.description || '').toLowerCase().includes(q);
          const matchAssignee = (
            task.assignedTo?.name ||
            task.assignedTo?.email ||
            ''
          ).toLowerCase().includes(q);
          if (!matchTitle && !matchDesc && !matchAssignee) return false;
        }

        // 2. Member filter
        if (selectedMemberFilter === 'assigned_to_me') {
          if (task.assignedTo?.email?.toLowerCase() !== user?.email?.toLowerCase()) return false;
        } else if (selectedMemberFilter === 'unassigned') {
          if (task.assignedTo?.email) return false;
        } else if (selectedMemberFilter !== 'all') {
          if (task.assignedTo?.email?.toLowerCase() !== selectedMemberFilter.toLowerCase())
            return false;
        }

        // 3. Status filter
        if (statusFilter !== 'all') {
          if (task.status !== statusFilter) return false;
        }

        // 4. Priority filter
        if (priorityFilter !== 'All') {
          if ((task.priority || 'medium').toLowerCase() !== priorityFilter.toLowerCase())
            return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'priority') {
          const pMap = { urgent: 4, high: 3, medium: 2, low: 1 };
          return (pMap[b.priority || 'medium'] || 0) - (pMap[a.priority || 'medium'] || 0);
        }
        if (sortBy === 'newest') {
          return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        }
        // default deadline (earliest first, tasks with no deadline at end)
        if (!a.deadline && !b.deadline) return 0;
        if (!a.deadline) return 1;
        if (!b.deadline) return -1;
        return new Date(a.deadline) - new Date(b.deadline);
      });
  }, [tasks, search, selectedMemberFilter, statusFilter, priorityFilter, sortBy, user]);

  // Create Task / Assign Work Handler
  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !activeTeamId) return;

    setCreating(true);
    try {
      const targetMember = activeTeam?.members?.find((m) => m.email === newAssigneeEmail);
      const res = await api.createTeamTask(activeTeamId, {
        title: newTitle.trim(),
        description: newDesc.trim(),
        priority: newPriority,
        deadline: newDeadline || null,
        status: 'todo',
        assignedTo: targetMember
          ? {
              email: targetMember.email,
              name: targetMember.name || targetMember.email.split('@')[0],
              avatar: targetMember.avatar || '',
            }
          : null,
      });

      sounds.playSuccess();
      toast(
        targetMember
          ? `Work assigned to ${targetMember.name || targetMember.email}! 📋`
          : 'Team task created! 📋',
        'success'
      );
      setNewTitle('');
      setNewDesc('');
      setNewDeadline('');
      setShowAdvancedCreate(false);
      setTasks((prev) => [res.data, ...prev]);
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast(err.message || 'Failed to create work item', 'error');
    } finally {
      setCreating(false);
    }
  };

  // Toggle Completion (To-Do <-> Done)
  const handleToggleComplete = async (task, e) => {
    if (e) e.stopPropagation();
    sounds.playClick();
    const nextStatus = task.status === 'done' ? 'todo' : 'done';

    try {
      const res = await api.updateTeamTask(activeTeamId, task._id, { status: nextStatus });
      setTasks((prev) => prev.map((t) => (t._id === task._id ? res.data : t)));

      if (nextStatus === 'done') {
        sounds.playCelebration();
        confetti({ particleCount: 65, spread: 70, origin: { y: 0.6 } });
        toast('Deliverable marked as completed! 🚀', 'success');
      }
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast('Failed to update task status', 'error');
    }
  };

  // Status Change (Todo -> In Progress -> Review -> Done)
  const handleStatusChange = async (taskId, status, e) => {
    if (e) e.stopPropagation();
    sounds.playClick();
    try {
      const res = await api.updateTeamTask(activeTeamId, taskId, { status });
      setTasks((prev) => prev.map((t) => (t._id === taskId ? res.data : t)));
      if (status === 'done') {
        sounds.playCelebration();
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
      }
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast('Failed to update status', 'error');
    }
  };

  // Reassign Task
  const handleReassign = async (taskId, memberEmail) => {
    sounds.playClick();
    try {
      const targetMember = activeTeam?.members?.find((m) => m.email === memberEmail);
      const assignedTo = targetMember
        ? {
            email: targetMember.email,
            name: targetMember.name || targetMember.email.split('@')[0],
            avatar: targetMember.avatar || '',
          }
        : null;

      const res = await api.updateTeamTask(activeTeamId, taskId, { assignedTo });
      setTasks((prev) => prev.map((t) => (t._id === taskId ? res.data : t)));
      toast(
        targetMember
          ? `Reassigned to ${targetMember.name || targetMember.email}`
          : 'Task unassigned',
        'info'
      );
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast('Failed to reassign task', 'error');
    }
  };

  // Delete Task
  const handleDeleteTask = async (taskId, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this team task?')) return;
    sounds.playClick();
    try {
      await api.deleteTeamTask(activeTeamId, taskId);
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
      if (activeTaskId === taskId) setActiveTaskId(null);
      toast('Team task deleted', 'info');
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast('Failed to delete task', 'error');
    }
  };

  // Post Discussion Comment
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !activeTaskId) return;
    setPostingComment(true);
    try {
      const res = await api.addTaskComment(activeTeamId, activeTaskId, commentText.trim());
      sounds.playSuccess();
      setTasks((prev) => prev.map((t) => (t._id === activeTaskId ? res.data : t)));
      setCommentText('');
      toast('Comment posted! 💬', 'success');
    } catch (err) {
      toast('Failed to post comment', 'error');
    } finally {
      setPostingComment(false);
    }
  };

  // If no team workspace is selected or created
  if (!activeTeam) {
    return (
      <div className="max-w-xl mx-auto py-20 px-4 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center mx-auto text-2xl shadow-sm">
          👥
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          No Team Workspace Selected
        </h2>
        <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
          Team To-Do and work assignments are strictly contained inside team workspaces. Create a team or select one from the sidebar to manage assignments.
        </p>
        <button
          type="button"
          onClick={() => navigate('/team/create')}
          className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-sm transition"
        >
          Create Team Workspace
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-[calc(100vh-4rem)] max-w-7xl mx-auto pb-12 gap-5 relative">
      {/* ======================================================== */}
      {/* LEFT NAVIGATION: TEAM WORKLOAD MONITOR & STATUS FILTERS  */}
      {/* ======================================================== */}
      <aside className="w-64 shrink-0 hidden md:flex flex-col gap-4 select-none">
        {/* Team Workspace Identity Card */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-4 shadow-sm space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 flex items-center justify-center text-lg font-bold shrink-0 shadow-2xs">
              {activeTeam.icon || '👥'}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                {activeTeam.name}
              </h2>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                    isTeamLead
                      ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                      : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                  }`}
                >
                  {isTeamLead ? '👑 Team Lead' : '👤 Team Member'}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Views */}
          <div className="space-y-1 pt-1 border-t border-slate-100 dark:border-zinc-800/80 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setSelectedMemberFilter('all');
                setStatusFilter('all');
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition ${
                selectedMemberFilter === 'all' && statusFilter === 'all'
                  ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-extrabold'
                  : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800/60'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <CheckSquare size={14} className="text-purple-600 dark:text-purple-400" />
                <span>All Team Work</span>
              </div>
              <span className="text-[10px] font-mono text-slate-400 font-bold">{totalTasks}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setSelectedMemberFilter('assigned_to_me');
                setStatusFilter('all');
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition ${
                selectedMemberFilter === 'assigned_to_me' && statusFilter === 'all'
                  ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-extrabold'
                  : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800/60'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <UserCheck size={14} className="text-indigo-600 dark:text-indigo-400" />
                <span>Assigned to Me</span>
              </div>
              <span className="text-[10px] font-mono text-slate-400 font-bold">
                {myAssignedTasks.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setStatusFilter('in_progress');
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition ${
                statusFilter === 'in_progress'
                  ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-extrabold'
                  : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800/60'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Clock size={14} className="text-amber-500" />
                <span>In Progress</span>
              </div>
              <span className="text-[10px] font-mono text-slate-400 font-bold">
                {inProgressTasks}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setStatusFilter('done');
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition ${
                statusFilter === 'done'
                  ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-extrabold'
                  : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800/60'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 size={14} className="text-emerald-500" />
                <span>Completed</span>
              </div>
              <span className="text-[10px] font-mono text-slate-400 font-bold">{completedTasks}</span>
            </button>

            {unassignedTasks > 0 && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setSelectedMemberFilter('unassigned');
                  setStatusFilter('all');
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition ${
                  selectedMemberFilter === 'unassigned'
                    ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-extrabold'
                    : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800/60'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <AlertCircle size={14} className="text-rose-500" />
                  <span>Unassigned</span>
                </div>
                <span className="text-[10px] font-mono text-rose-500 font-bold">
                  {unassignedTasks}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* TEAM MEMBERS WORKLOAD MONITOR (CRITICAL REQUIREMENT) */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-4 shadow-sm space-y-3 flex-1 flex flex-col">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              <Users size={12} className="text-purple-600 dark:text-purple-400" />
              <span>Members Monitor ({activeTeam.members?.length || 0})</span>
            </div>
            {isTeamLead && (
              <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold">
                Team Lead
              </span>
            )}
          </div>

          <div className="space-y-1.5 overflow-y-auto max-h-[380px] pr-0.5">
            {memberStats.map((m) => {
              const isSelected = selectedMemberFilter.toLowerCase() === m.email.toLowerCase();
              const isCurrentUser = m.email?.toLowerCase() === user?.email?.toLowerCase();

              return (
                <button
                  key={m.email}
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setSelectedMemberFilter(m.email);
                    setStatusFilter('all');
                  }}
                  className={`w-full p-2.5 rounded-2xl border text-left transition ${
                    isSelected
                      ? 'bg-purple-50 dark:bg-purple-950/60 border-purple-300 dark:border-purple-800 shadow-2xs'
                      : 'bg-slate-50/70 dark:bg-zinc-800/40 border-slate-200/80 dark:border-zinc-800 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 truncate">
                      <div className="w-6 h-6 rounded-full bg-purple-200 dark:bg-purple-900 text-purple-800 dark:text-purple-200 flex items-center justify-center text-[10px] font-bold shrink-0">
                        {m.name ? m.name[0].toUpperCase() : m.email[0].toUpperCase()}
                      </div>
                      <div className="truncate">
                        <p className="text-xs font-bold text-slate-800 dark:text-zinc-200 truncate flex items-center gap-1">
                          <span>{m.name || m.email.split('@')[0]}</span>
                          {isCurrentUser && (
                            <span className="text-[9px] text-purple-600 dark:text-purple-400 font-normal">
                              (You)
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-slate-500 shrink-0">
                      {m.doneCount}/{m.total}
                    </span>
                  </div>

                  {/* Workload Progress Bar */}
                  <div className="mt-2 w-full bg-slate-200 dark:bg-zinc-700/80 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-purple-600 h-1.5 rounded-full transition-all duration-300"
                      style={{ width: `${m.completionRate}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 mt-auto">
            <button
              type="button"
              onClick={() => navigate('/team/tasks')}
              className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold flex items-center justify-center gap-1.5 transition"
            >
              <LayoutGrid size={13} className="text-purple-600 dark:text-purple-400" />
              <span>Open Project Kanban</span>
            </button>
          </div>
        </div>
      </aside>

      {/* ======================================================== */}
      {/* CENTER WORKSPACE: MAIN TEAM TASK & MONITORING STREAM     */}
      {/* ======================================================== */}
      <main className="flex-1 flex flex-col min-w-0 space-y-3.5 sm:space-y-4">
        {/* MOBILE MEMBER STRIP */}
        <div className="md:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 select-none">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setSelectedMemberFilter('all');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition shrink-0 ${
              selectedMemberFilter === 'all'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-800'
            }`}
          >
            All Work ({totalTasks})
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setSelectedMemberFilter('assigned_to_me');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition shrink-0 ${
              selectedMemberFilter === 'assigned_to_me'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-800'
            }`}
          >
            Assigned to Me ({myAssignedTasks.length})
          </button>
          {(activeTeam?.members || []).map((m) => {
            const isSel = selectedMemberFilter.toLowerCase() === m.email.toLowerCase();
            return (
              <button
                key={m.email}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setSelectedMemberFilter(m.email);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition shrink-0 ${
                  isSel
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-800'
                }`}
              >
                {m.name || m.email.split('@')[0]}
              </button>
            );
          })}
        </div>

        {/* Header Banner */}
        <div className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 transition-colors">
          <div className="space-y-0.5 sm:space-y-1">
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2 truncate">
                <span className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 flex items-center justify-center text-sm font-bold shrink-0">
                  {activeTeam.icon || '👥'}
                </span>
                <span className="truncate">{activeTeam.name} Deliverables</span>
              </h1>
              <span
                className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider shrink-0 ${
                  isTeamLead
                    ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                }`}
              >
                {isTeamLead ? '👑 Team Lead Console' : '👤 Assigned Work'}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-zinc-400">
              {isTeamLead
                ? `Monitoring all team members across ${activeTeam?.members?.length || 1} contributors • ${completedTasks} of ${totalTasks} completed`
                : `Deliverables assigned to you by the team lead • ${myDoneTasks} of ${myAssignedTasks.length} completed`}
            </p>
          </div>

          {/* Quick Header Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/team/tasks')}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold flex items-center gap-1.5 transition"
              title="Open Kanban Board"
            >
              <LayoutGrid size={14} className="text-purple-600 dark:text-purple-400" />
              <span className="hidden sm:inline">Kanban Board</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/team/members')}
              className="px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 text-xs font-bold flex items-center gap-1.5 transition"
              title="Manage Team Members"
            >
              <Users size={14} />
              <span>Members ({activeTeam.members?.length || 0})</span>
            </button>
          </div>
        </div>

        {/* TEAM LEAD MONITORING OVERVIEW (TOP TILES & MEMBER PROGRESS) */}
        {isTeamLead && (
          <div className="space-y-3">
            {/* 4 Metric Summary Tiles */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Total Team Work
                </span>
                <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
                  {totalTasks}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xs">
                <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider">
                  In Progress
                </span>
                <p className="text-xl font-black text-amber-600 dark:text-amber-400 mt-0.5">
                  {inProgressTasks}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xs">
                <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider">
                  Completed
                </span>
                <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {completedTasks}{' '}
                  <span className="text-xs font-semibold text-slate-400">
                    ({totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 100}%)
                  </span>
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xs">
                <span className="text-[10px] font-bold text-rose-500 uppercase tracking-wider">
                  Unassigned
                </span>
                <p className="text-xl font-black text-rose-600 dark:text-rose-400 mt-0.5">
                  {unassignedTasks}
                </p>
              </div>
            </div>

            {/* Team Member Workload Monitoring Strip */}
            <div className="p-3 rounded-2xl bg-purple-50/50 dark:bg-zinc-900/60 border border-purple-100 dark:border-zinc-800 space-y-2">
              <div className="flex items-center justify-between text-xs px-1">
                <span className="font-extrabold text-slate-700 dark:text-zinc-200 flex items-center gap-1.5">
                  <UserCheck size={14} className="text-purple-600" />
                  <span>Team Workload Monitor (Click member to inspect work)</span>
                </span>
                {selectedMemberFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setSelectedMemberFilter('all');
                    }}
                    className="text-[11px] font-bold text-purple-600 hover:underline"
                  >
                    Reset Filter (Show All)
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {memberStats.map((m) => {
                  const isSelected = selectedMemberFilter.toLowerCase() === m.email.toLowerCase();
                  return (
                    <button
                      key={m.email}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setSelectedMemberFilter(isSelected ? 'all' : m.email);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        isSelected
                          ? 'bg-purple-600 text-white border-purple-700 shadow-sm'
                          : 'bg-white dark:bg-zinc-800/80 border-slate-200 dark:border-zinc-700 hover:border-purple-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className={`text-xs font-bold truncate ${isSelected ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                          {m.name || m.email.split('@')[0]}
                        </span>
                        <span className={`text-[10px] font-mono font-bold ${isSelected ? 'text-purple-100' : 'text-slate-500 dark:text-zinc-400'}`}>
                          {m.doneCount}/{m.total}
                        </span>
                      </div>
                      <div className="mt-1.5 w-full bg-black/10 rounded-full h-1 overflow-hidden">
                        <div
                          className={`h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-purple-600'}`}
                          style={{ width: `${m.completionRate}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* DEDICATED SEARCH & FILTER CONTROLS BAR */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 p-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xs">
          {/* Search Box */}
          <div className="relative flex-1 group">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-purple-600 transition" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search team deliverables by title, note, or assignee..."
              className="w-full h-10 sm:h-11 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl pl-10 pr-24 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/15 transition"
            />
            {search && (
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded-md border border-purple-200 dark:border-purple-800/60 hidden sm:inline-block">
                  {filteredTasks.length} found
                </span>
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-200/60 dark:hover:bg-zinc-700 transition"
                  title="Clear search"
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>

          {/* Member & Status Filters */}
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {/* Assignee Filter Dropdown */}
            <select
              value={selectedMemberFilter}
              onChange={(e) => setSelectedMemberFilter(e.target.value)}
              className="h-10 sm:h-11 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl px-2.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 outline-none cursor-pointer"
            >
              <option value="all">Assignee: All Members</option>
              <option value="assigned_to_me">Assigned to Me ({myAssignedTasks.length})</option>
              <option value="unassigned">Unassigned ({unassignedTasks})</option>
              {(activeTeam?.members || []).map((m) => (
                <option key={m.email} value={m.email}>
                  Assignee: {m.name || m.email}
                </option>
              ))}
            </select>

            {/* Status Filter Dropdown */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 sm:h-11 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl px-2.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 outline-none cursor-pointer"
            >
              <option value="all">Status: All</option>
              <option value="todo">To-Do</option>
              <option value="in_progress">In Progress</option>
              <option value="review">In Review</option>
              <option value="done">Completed</option>
            </select>

            {/* Priority Filter Dropdown */}
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-10 sm:h-11 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl px-2.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 outline-none cursor-pointer"
            >
              <option value="All">Priority: All</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        {/* ASSIGN WORK / CREATE DELIVERABLE BAR */}
        <form
          onSubmit={handleCreateTask}
          className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-3.5 sm:p-4 shadow-sm space-y-2.5 transition-colors group focus-within:border-purple-400 dark:focus-within:border-purple-500"
        >
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold text-xs shrink-0">
              <Plus size={14} />
            </div>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={
                isTeamLead
                  ? `Assign work to team member (e.g. "Prepare client proposal by Friday #urgent")...`
                  : `Add team deliverable or task...`
              }
              className="flex-1 bg-transparent text-xs sm:text-sm font-medium text-slate-900 dark:text-white placeholder-slate-400 outline-none"
            />
            <button
              type="submit"
              disabled={!newTitle.trim() || creating}
              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white font-bold text-xs shadow-xs transition shrink-0 cursor-pointer flex items-center gap-1.5"
            >
              {creating ? (
                <span>Assigning...</span>
              ) : (
                <>
                  <UserCheck size={14} />
                  <span>{isTeamLead ? 'Assign Work' : 'Add Task'}</span>
                </>
              )}
            </button>
          </div>

          {/* Quick Attributes Row (Assignee, Priority, Deadline) */}
          <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800/80 flex-wrap text-xs">
            {/* Assignee Picker */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl px-2.5 py-1">
              <UserCheck size={13} className="text-purple-600 dark:text-purple-400" />
              <span className="text-[11px] font-bold text-slate-400">Assign To:</span>
              <select
                value={newAssigneeEmail}
                onChange={(e) => setNewAssigneeEmail(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-700 dark:text-zinc-200 outline-none cursor-pointer"
              >
                <option value="">Unassigned</option>
                {(activeTeam?.members || []).map((m) => (
                  <option key={m.email} value={m.email}>
                    {m.name || m.email} ({m.role || 'Member'})
                  </option>
                ))}
              </select>
            </div>

            {/* Priority Picker */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl px-2.5 py-1">
              <AlertCircle size={13} className="text-amber-500" />
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-700 dark:text-zinc-200 outline-none cursor-pointer"
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            {/* Deadline Date Picker */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl px-2.5 py-1">
              <CalendarIcon size={13} className="text-indigo-500" />
              <input
                type="date"
                value={newDeadline}
                onChange={(e) => setNewDeadline(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-700 dark:text-zinc-200 outline-none cursor-pointer"
              />
            </div>

            {/* More Details Toggle */}
            <button
              type="button"
              onClick={() => setShowAdvancedCreate(!showAdvancedCreate)}
              className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:underline ml-auto"
            >
              {showAdvancedCreate ? 'Hide Notes' : '+ Add Description'}
            </button>
          </div>

          {showAdvancedCreate && (
            <textarea
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Add technical specifications, links, or instructions for the assignee..."
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none"
            />
          )}
        </form>

        {/* TEAM DELIVERABLES STREAM */}
        {filteredTasks.length === 0 ? (
          <div className="py-16 text-center bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-8 space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-purple-50 dark:bg-zinc-800 text-purple-600 dark:text-purple-400 flex items-center justify-center mx-auto text-xl shadow-xs">
              📋
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-800 dark:text-white">
                {selectedMemberFilter === 'assigned_to_me'
                  ? 'No tasks assigned to you right now.'
                  : 'No team deliverables matching this filter.'}
              </h3>
              <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1 max-w-sm mx-auto">
                {isTeamLead
                  ? 'Use the bar above to assign work to any team member or create new deliverables.'
                  : 'Check back when your team lead assigns new work, or create a deliverable above.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredTasks.map((task) => {
              const isDone = task.status === 'done';
              const isSelected = activeTaskId === task._id;
              const hasDeadline = Boolean(task.deadline);
              const isOverdue =
                hasDeadline && !isDone && new Date(task.deadline) < new Date();
              const commentsCount = task.comments?.length || 0;

              return (
                <div
                  key={task._id}
                  onClick={() => setActiveTaskId(task._id)}
                  className={`group bg-white dark:bg-zinc-900 border rounded-2xl p-3.5 transition-all shadow-xs cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'border-purple-500 ring-2 ring-purple-500/20 shadow-md'
                      : 'border-slate-200/90 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                  }`}
                >
                  {/* Left: Complete Checkbox + Title + Metadata */}
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={(e) => handleToggleComplete(task, e)}
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition group-hover:scale-105 ${
                        isDone
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-slate-300 dark:border-zinc-600 hover:border-purple-600'
                      }`}
                      title={isDone ? 'Mark as to-do' : 'Mark as completed'}
                    >
                      {isDone && <Check size={11} strokeWidth={3} />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-sm font-semibold truncate ${
                            isDone
                              ? 'line-through text-slate-400 dark:text-zinc-500'
                              : 'text-slate-900 dark:text-zinc-100'
                          }`}
                        >
                          {task.title}
                        </span>

                        {/* Priority Badge */}
                        {task.priority && (
                          <span
                            className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded ${
                              task.priority === 'urgent'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                                : task.priority === 'high'
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                                : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                            }`}
                          >
                            {task.priority}
                          </span>
                        )}

                        {/* Overdue Alert */}
                        {isOverdue && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-900 flex items-center gap-0.5">
                            <AlertTriangle size={10} /> Overdue
                          </span>
                        )}
                      </div>

                      {/* Sub-row: Assignee chip & Deadline */}
                      <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-500 dark:text-zinc-400 flex-wrap">
                        {/* Assignee Chip */}
                        {task.assignedTo?.email ? (
                          <span className="flex items-center gap-1.5 text-slate-700 dark:text-zinc-300 font-medium">
                            <span className="w-4 h-4 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-[9px] font-bold">
                              {(task.assignedTo.name || task.assignedTo.email)[0].toUpperCase()}
                            </span>
                            <span>{task.assignedTo.name || task.assignedTo.email}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">Unassigned</span>
                        )}

                        {/* Deadline */}
                        {task.deadline && (
                          <span className="flex items-center gap-1">
                            <CalendarIcon size={12} className="text-slate-400" />
                            <span>
                              {new Date(task.deadline).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                          </span>
                        )}

                        {/* Description Preview */}
                        {task.description && (
                          <span className="hidden sm:inline text-slate-400 truncate max-w-xs">
                            • {task.description}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Status Dropdown & Comments & Delete */}
                  <div className="flex items-center gap-2 shrink-0">
                    {/* Status Pill Selector */}
                    <div onClick={(e) => e.stopPropagation()}>
                      <select
                        value={task.status || 'todo'}
                        onChange={(e) => handleStatusChange(task._id, e.target.value)}
                        className={`text-[11px] font-bold px-2 py-1 rounded-lg border outline-none cursor-pointer ${
                          task.status === 'done'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            : task.status === 'in_progress'
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                            : task.status === 'review'
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                            : 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                        }`}
                      >
                        <option value="todo">To-Do</option>
                        <option value="in_progress">In Progress</option>
                        <option value="review">Review</option>
                        <option value="done">Done</option>
                      </select>
                    </div>

                    {/* Discussion Comments Count */}
                    <button
                      type="button"
                      onClick={() => setActiveTaskId(task._id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition flex items-center gap-1 text-xs"
                      title="View discussion & comments"
                    >
                      <MessageSquare size={14} />
                      {commentsCount > 0 && (
                        <span className="text-[10px] font-bold font-mono">{commentsCount}</span>
                      )}
                    </button>

                    {/* Delete (Team Lead or Creator) */}
                    {(isTeamLead || task.createdBy === user?._id) && (
                      <button
                        type="button"
                        onClick={(e) => handleDeleteTask(task._id, e)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition opacity-0 group-hover:opacity-100"
                        title="Delete task"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* ======================================================== */}
      {/* SLIDING DETAIL & DISCUSSION DRAWER                       */}
      {/* ======================================================== */}
      {activeTask && (
        <aside className="w-80 sm:w-96 shrink-0 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-xl flex flex-col space-y-4 max-h-[calc(100vh-6rem)] overflow-y-auto animate-in slide-in-from-right duration-200 sticky top-20">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Deliverable Details
            </span>
            <button
              type="button"
              onClick={() => setActiveTaskId(null)}
              className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 transition"
            >
              <X size={16} />
            </button>
          </div>

          {/* Title & Complete Checkbox */}
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => handleToggleComplete(activeTask)}
              className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 transition ${
                activeTask.status === 'done'
                  ? 'bg-emerald-500 border-emerald-500 text-white'
                  : 'border-slate-300 dark:border-zinc-600 hover:border-purple-600'
              }`}
            >
              {activeTask.status === 'done' && <Check size={13} strokeWidth={3} />}
            </button>
            <div className="flex-1">
              <h3
                className={`text-base font-bold text-slate-900 dark:text-white ${
                  activeTask.status === 'done' ? 'line-through text-slate-400' : ''
                }`}
              >
                {activeTask.title}
              </h3>
            </div>
          </div>

          {/* Description */}
          {activeTask.description && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-800 text-xs text-slate-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">
              {activeTask.description}
            </div>
          )}

          {/* Meta Controls (Status, Assignee, Priority) */}
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-zinc-800 text-xs">
            {/* Status */}
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-500">Status</span>
              <select
                value={activeTask.status || 'todo'}
                onChange={(e) => handleStatusChange(activeTask._id, e.target.value)}
                className="bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1 font-bold text-slate-800 dark:text-zinc-200 outline-none cursor-pointer"
              >
                <option value="todo">To-Do</option>
                <option value="in_progress">In Progress</option>
                <option value="review">In Review</option>
                <option value="done">Completed</option>
              </select>
            </div>

            {/* Reassign (Available to Team Lead) */}
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-500">Assigned To</span>
              {isTeamLead ? (
                <select
                  value={activeTask.assignedTo?.email || ''}
                  onChange={(e) => handleReassign(activeTask._id, e.target.value)}
                  className="bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1 font-bold text-purple-700 dark:text-purple-300 outline-none cursor-pointer max-w-[170px] truncate"
                >
                  <option value="">Unassigned</option>
                  {(activeTeam?.members || []).map((m) => (
                    <option key={m.email} value={m.email}>
                      {m.name || m.email}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="font-bold text-slate-800 dark:text-zinc-200">
                  {activeTask.assignedTo?.name || activeTask.assignedTo?.email || 'Unassigned'}
                </span>
              )}
            </div>

            {/* Deadline */}
            {activeTask.deadline && (
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-500">Due Date</span>
                <span className="font-bold text-slate-800 dark:text-zinc-200 flex items-center gap-1">
                  <CalendarIcon size={12} className="text-indigo-500" />
                  {new Date(activeTask.deadline).toLocaleDateString(undefined, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
            )}
          </div>

          {/* Discussion Thread */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-zinc-800 flex-1 flex flex-col min-h-[200px]">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-zinc-300">
              <MessageSquare size={13} className="text-purple-600" />
              <span>Discussion ({activeTask.comments?.length || 0})</span>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto max-h-[220px] pr-1">
              {(activeTask.comments || []).length === 0 ? (
                <p className="text-[11px] text-slate-400 italic py-2">
                  No discussion yet. Leave an update or question below.
                </p>
              ) : (
                activeTask.comments.map((c) => (
                  <div
                    key={c._id || c.createdAt}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-zinc-800 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span className="font-bold text-slate-700 dark:text-zinc-300">
                        {c.authorName || 'Team Member'}
                      </span>
                      <span>
                        {new Date(c.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-slate-800 dark:text-zinc-200 leading-relaxed whitespace-pre-wrap">
                      {c.content}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Comment Post Form */}
            <form onSubmit={handleAddComment} className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a message or status update..."
                className="flex-1 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none"
              />
              <button
                type="submit"
                disabled={!commentText.trim() || postingComment}
                className="p-2 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white transition cursor-pointer"
                title="Send update"
              >
                <Send size={13} />
              </button>
            </form>
          </div>

          {/* Delete Action (Lead or Creator) */}
          {(isTeamLead || activeTask.createdBy === user?._id) && (
            <div className="pt-2 border-t border-slate-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={(e) => handleDeleteTask(activeTask._id, e)}
                className="w-full py-2 px-3 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 text-xs font-bold transition flex items-center justify-center gap-1.5"
              >
                <Trash2 size={13} />
                <span>Delete Deliverable</span>
              </button>
            </div>
          )}
        </aside>
      )}
    </div>
  );
};

export default TeamTodosView;
