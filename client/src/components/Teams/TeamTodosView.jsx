import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckSquare,
  Square,
  Plus,
  Search,
  CheckCircle2,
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
  Check,
  ChevronDown,
  ChevronRight,
  Building2,
  FileText,
  Upload,
  Image as ImageIcon,
  Paperclip,
  ExternalLink,
  ArrowLeft,
  ArrowRight,
  MoreVertical,
  Link2,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { api } from '../../api';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

const COLUMNS = [
  {
    id: 'todo',
    title: 'To Do',
    color: 'border-slate-300 dark:border-zinc-700',
    headerBg: 'bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200',
    dotColor: 'bg-slate-400',
  },
  {
    id: 'in_progress',
    title: 'In Progress',
    color: 'border-amber-400/80 dark:border-amber-500/60',
    headerBg: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200',
    dotColor: 'bg-amber-500',
  },
  {
    id: 'review',
    title: 'Under Review',
    color: 'border-purple-400/80 dark:border-purple-500/60',
    headerBg: 'bg-purple-50 dark:bg-purple-950/50 text-purple-800 dark:text-purple-200',
    dotColor: 'bg-purple-500',
  },
  {
    id: 'done',
    title: 'Completed',
    color: 'border-emerald-400/80 dark:border-emerald-500/60',
    headerBg: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200',
    dotColor: 'bg-emerald-500',
  },
];

export const TeamTodosView = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { activeTeamId, activeTeam } = useWorkspace();
  const { toast } = useNotification();

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedMemberFilter, setSelectedMemberFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');

  // Quick Task Creation
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAssigneeEmail, setNewAssigneeEmail] = useState('');
  const [newPriority, setNewPriority] = useState('medium');
  const [newDeadline, setNewDeadline] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newStatus, setNewStatus] = useState('todo');
  const [creating, setCreating] = useState(false);

  // Sliding Task Details & Discussion Drawer
  const [activeTaskId, setActiveTaskId] = useState(null);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  // Card-level expandable subtasks state
  const [expandedCardSubtasks, setExpandedCardSubtasks] = useState({});
  const [inlineCardSubtaskInputs, setInlineCardSubtaskInputs] = useState({});

  // Drawer-level subtask and attachment inputs
  const [drawerSubtaskInput, setDrawerSubtaskInput] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const fileInputRef = useRef(null);

  // Determine current user role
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
      if (e.key === 'Escape') {
        if (activeTaskId) setActiveTaskId(null);
        if (showCreateModal) setShowCreateModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTaskId, showCreateModal]);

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
      const total = mTasks.length;
      const completionRate = total > 0 ? Math.round((doneCount / total) * 100) : 0;
      return {
        ...m,
        total,
        doneCount,
        inProgressCount,
        completionRate,
      };
    });
  }, [activeTeam?.members, tasks]);

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'done').length;
  const inProgressTasks = tasks.filter((t) => t.status === 'in_progress').length;
  const unassignedTasks = tasks.filter((t) => !t.assignedTo?.email).length;

  // Filtered Tasks for Kanban Board
  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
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
        const matchSubtasks = (task.subtasks || []).some((s) =>
          (s.title || '').toLowerCase().includes(q)
        );
        const matchAttachments = (task.attachments || []).some((a) =>
          (a.name || '').toLowerCase().includes(q)
        );
        if (!matchTitle && !matchDesc && !matchAssignee && !matchSubtasks && !matchAttachments) {
          return false;
        }
      }

      // 2. Member Filter
      if (selectedMemberFilter === 'assigned_to_me') {
        if (task.assignedTo?.email?.toLowerCase() !== user?.email?.toLowerCase()) return false;
      } else if (selectedMemberFilter === 'unassigned') {
        if (task.assignedTo?.email) return false;
      } else if (selectedMemberFilter !== 'all') {
        if (task.assignedTo?.email?.toLowerCase() !== selectedMemberFilter.toLowerCase())
          return false;
      }

      // 3. Priority Filter
      if (priorityFilter !== 'all') {
        if ((task.priority || 'medium').toLowerCase() !== priorityFilter.toLowerCase())
          return false;
      }

      return true;
    });
  }, [tasks, search, selectedMemberFilter, priorityFilter, user]);

  // Create Task Handler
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
        status: newStatus,
        deadline: newDeadline || null,
        subtasks: [],
        attachments: [],
        assignedTo: targetMember
          ? {
              email: targetMember.email,
              name: targetMember.name || targetMember.email.split('@')[0],
              avatar: targetMember.avatar || '',
            }
          : null,
      });

      sounds.playSuccess();
      toast('Task added to Kanban Board! 📋', 'success');
      setNewTitle('');
      setNewDesc('');
      setNewDeadline('');
      setShowCreateModal(false);
      setTasks((prev) => [res.data, ...prev]);
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast(err.message || 'Failed to create task', 'error');
    } finally {
      setCreating(false);
    }
  };

  // Status Change (Drag-and-Drop or 1-Click Arrow)
  const handleStatusChange = async (taskId, nextStatus, e) => {
    if (e) e.stopPropagation();
    sounds.playClick();

    // Optimistic UI
    setTasks((prev) =>
      prev.map((t) => (t._id === taskId ? { ...t, status: nextStatus } : t))
    );

    if (nextStatus === 'done') {
      sounds.playCelebration();
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
    }

    try {
      await api.updateTeamTask(activeTeamId, taskId, { status: nextStatus });
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast('Failed to update status', 'error');
    }
  };

  // Drag and Drop Handlers
  const handleDragStart = (e, taskId) => {
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = async (e, colId) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain');
    if (!taskId) return;
    const task = tasks.find((t) => t._id === taskId);
    if (task && task.status !== colId) {
      await handleStatusChange(taskId, colId);
    }
  };

  // Subtask Handlers
  const handleToggleSubtask = async (taskId, subtaskId, e) => {
    if (e) e.stopPropagation();
    sounds.playClick();

    const target = tasks.find((t) => t._id === taskId);
    if (!target) return;

    const updatedSubtasks = (target.subtasks || []).map((s) =>
      s.id === subtaskId ? { ...s, completed: !s.completed, completedAt: !s.completed ? new Date() : null } : s
    );

    setTasks((prev) =>
      prev.map((t) => (t._id === taskId ? { ...t, subtasks: updatedSubtasks } : t))
    );

    const allDone = updatedSubtasks.length > 0 && updatedSubtasks.every((s) => s.completed);
    if (allDone) {
      sounds.playCelebration();
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
      toast('All subtasks completed! 🚀', 'success');
    }

    try {
      await api.updateTeamTask(activeTeamId, taskId, { subtasks: updatedSubtasks });
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast('Failed to update subtask', 'error');
    }
  };

  const handleAddSubtask = async (taskId, title, e) => {
    if (e) e.preventDefault();
    if (!title || !title.trim()) return;
    sounds.playClick();

    const target = tasks.find((t) => t._id === taskId);
    if (!target) return;

    const newSubtask = {
      id: Math.random().toString(36).substring(2, 9),
      title: title.trim(),
      completed: false,
    };
    const updatedSubtasks = [...(target.subtasks || []), newSubtask];

    setTasks((prev) =>
      prev.map((t) => (t._id === taskId ? { ...t, subtasks: updatedSubtasks } : t))
    );

    try {
      await api.updateTeamTask(activeTeamId, taskId, { subtasks: updatedSubtasks });
      toast('Subtask added! 📋', 'success');
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast('Failed to add subtask', 'error');
    }
  };

  const handleDeleteSubtask = async (taskId, subtaskId, e) => {
    if (e) e.stopPropagation();
    sounds.playClick();

    const target = tasks.find((t) => t._id === taskId);
    if (!target) return;

    const updatedSubtasks = (target.subtasks || []).filter((s) => s.id !== subtaskId);

    setTasks((prev) =>
      prev.map((t) => (t._id === taskId ? { ...t, subtasks: updatedSubtasks } : t))
    );

    try {
      await api.updateTeamTask(activeTeamId, taskId, { subtasks: updatedSubtasks });
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast('Failed to delete subtask', 'error');
    }
  };

  // Attachment Handlers (Images & Files)
  const handleFileUpload = async (e, taskId) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !taskId) return;
    sounds.playClick();
    toast('Uploading file(s)... ⏳', 'info');

    const target = tasks.find((t) => t._id === taskId);
    if (!target) return;

    const newAttachments = [];
    for (const file of files) {
      const isImg = file.type.startsWith('image/');
      let fileUrl = '';
      try {
        const uploadRes = await api.uploadImage(file, 'team_task');
        fileUrl = uploadRes.data?.url || uploadRes.url || '';
      } catch (uploadErr) {
        // Fallback to data URL
        fileUrl = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.readAsDataURL(file);
        });
      }

      newAttachments.push({
        name: file.name,
        url: fileUrl,
        type: isImg ? 'image' : 'file',
        size: file.size,
        uploadedAt: new Date(),
      });
    }

    const updatedAttachments = [...(target.attachments || []), ...newAttachments];
    setTasks((prev) =>
      prev.map((t) => (t._id === taskId ? { ...t, attachments: updatedAttachments } : t))
    );

    try {
      await api.updateTeamTask(activeTeamId, taskId, { attachments: updatedAttachments });
      sounds.playSuccess();
      toast('Attachments added to task! 📎', 'success');
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast('Failed to save attachments', 'error');
    }
  };

  const handleAddLinkAttachment = async (taskId, e) => {
    if (e) e.preventDefault();
    if (!linkTitle.trim() || !linkUrl.trim() || !taskId) return;
    sounds.playClick();

    const target = tasks.find((t) => t._id === taskId);
    if (!target) return;

    const newAttachment = {
      name: linkTitle.trim(),
      url: linkUrl.trim(),
      type: 'link',
      size: 0,
      uploadedAt: new Date(),
    };
    const updatedAttachments = [...(target.attachments || []), newAttachment];

    setTasks((prev) =>
      prev.map((t) => (t._id === taskId ? { ...t, attachments: updatedAttachments } : t))
    );

    try {
      await api.updateTeamTask(activeTeamId, taskId, { attachments: updatedAttachments });
      setLinkTitle('');
      setLinkUrl('');
      setShowLinkInput(false);
      toast('Resource link added! 🔗', 'success');
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast('Failed to save link', 'error');
    }
  };

  const handleDeleteAttachment = async (taskId, attachmentIndex, e) => {
    if (e) e.stopPropagation();
    sounds.playClick();

    const target = tasks.find((t) => t._id === taskId);
    if (!target) return;

    const updatedAttachments = (target.attachments || []).filter((_, idx) => idx !== attachmentIndex);

    setTasks((prev) =>
      prev.map((t) => (t._id === taskId ? { ...t, attachments: updatedAttachments } : t))
    );

    try {
      await api.updateTeamTask(activeTeamId, taskId, { attachments: updatedAttachments });
      toast('Attachment removed', 'info');
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast('Failed to delete attachment', 'error');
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
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast('Failed to post comment', 'error');
    } finally {
      setPostingComment(false);
    }
  };

  // Delete Task
  const handleDeleteTask = async (taskId, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    sounds.playClick();
    try {
      await api.deleteTeamTask(activeTeamId, taskId);
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
      if (activeTaskId === taskId) setActiveTaskId(null);
      toast('Task deleted', 'info');
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast('Failed to delete task', 'error');
    }
  };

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
          Select or create a team workspace to view and manage team tasks on the Kanban board.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-12">
      {/* 1. TEAM LEAD WORKLOAD MONITORING HEADER */}
      {isTeamLead && (
        <div className="space-y-3">
          {/* 4 Metric Summary Cards */}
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
          <div className="p-3 rounded-2xl bg-purple-50/60 dark:bg-zinc-900/60 border border-purple-100 dark:border-zinc-800 space-y-2">
            <div className="flex items-center justify-between text-xs px-1">
              <span className="font-extrabold text-slate-700 dark:text-zinc-200 flex items-center gap-1.5">
                <UserCheck size={14} className="text-purple-600 dark:text-purple-400" />
                <span>Team Workload Monitor (Click member to filter board)</span>
              </span>
              {selectedMemberFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setSelectedMemberFilter('all');
                  }}
                  className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:underline"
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

      {/* 2. DEDICATED TOOLBAR (SEARCH, FILTERS, & ADD TASK) */}
      <div className="p-3 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 group">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-purple-600 transition" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Kanban board by title, description, assignee, subtasks..."
            className="w-full h-10 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-2xl pl-10 pr-10 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:border-purple-500 transition"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedMemberFilter}
            onChange={(e) => setSelectedMemberFilter(e.target.value)}
            className="h-10 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-2xl px-3 text-xs font-semibold text-slate-700 dark:text-zinc-200 outline-none cursor-pointer"
          >
            <option value="all">Assignee: All</option>
            <option value="assigned_to_me">Assigned to Me</option>
            <option value="unassigned">Unassigned</option>
            {(activeTeam?.members || []).map((m) => (
              <option key={m.email} value={m.email}>
                {m.name || m.email}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-10 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-2xl px-3 text-xs font-semibold text-slate-700 dark:text-zinc-200 outline-none cursor-pointer"
          >
            <option value="all">Priority: All</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setNewStatus('todo');
              setShowCreateModal(true);
            }}
            className="h-10 px-4 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-sm transition flex items-center gap-1.5 shrink-0"
          >
            <Plus size={14} />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {/* 3. DEDICATED KANBAN BOARD (4 COLUMNS) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
        {COLUMNS.map((col) => {
          const colTasks = filteredTasks.filter((t) => t.status === col.id);

          return (
            <div
              key={col.id}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, col.id)}
              className="bg-slate-50/80 dark:bg-zinc-900/60 border border-slate-200/80 dark:border-zinc-800 rounded-3xl p-3.5 space-y-3 min-h-[500px] flex flex-col transition-colors"
            >
              {/* Column Header */}
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-zinc-800 px-1">
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${col.dotColor}`} />
                  <span className="font-extrabold text-xs text-slate-800 dark:text-zinc-200 uppercase tracking-wider">
                    {col.title}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300">
                    {colTasks.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNewStatus(col.id);
                    setShowCreateModal(true);
                  }}
                  className="p-1 rounded-lg text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-white dark:hover:bg-zinc-800 transition"
                  title={`Add task to ${col.title}`}
                >
                  <Plus size={15} />
                </button>
              </div>

              {/* Column Task Cards */}
              <div className="space-y-3 flex-1 overflow-y-auto">
                {colTasks.map((task) => {
                  const subtasks = task.subtasks || [];
                  const completedSubtasks = subtasks.filter((s) => s.completed).length;
                  const totalSubtasks = subtasks.length;
                  const subtaskProgress = totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0;
                  const isSubtasksExpanded = Boolean(expandedCardSubtasks[task._id]);

                  // Image attachment cover
                  const imageCover = (task.attachments || []).find((a) => a.type === 'image' || a.url?.match(/\.(jpeg|jpg|gif|png|webp)/i));

                  return (
                    <div
                      key={task._id}
                      draggable={true}
                      onDragStart={(e) => handleDragStart(e, task._id)}
                      onClick={() => setActiveTaskId(task._id)}
                      className="bg-white dark:bg-zinc-800/90 border border-slate-200 dark:border-zinc-700/80 hover:border-purple-400 dark:hover:border-purple-500 rounded-2xl shadow-2xs hover:shadow-md transition cursor-pointer overflow-hidden group space-y-2.5"
                    >
                      {/* Image Thumbnail Cover (if available) */}
                      {imageCover && (
                        <div className="w-full h-32 overflow-hidden bg-slate-100 dark:bg-zinc-900 border-b border-slate-100 dark:border-zinc-700/60 relative">
                          <img
                            src={imageCover.url}
                            alt={imageCover.name}
                            className="w-full h-full object-cover group-hover:scale-103 transition duration-300"
                          />
                        </div>
                      )}

                      <div className="p-3 space-y-2.5">
                        {/* Top row: Priority & Column navigation */}
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`text-[9px] font-black uppercase px-2 py-0.5 rounded ${
                              task.priority === 'urgent'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                : task.priority === 'high'
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                : task.priority === 'low'
                                ? 'bg-slate-100 text-slate-600 dark:bg-zinc-700 dark:text-zinc-300'
                                : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                            }`}
                          >
                            {task.priority || 'medium'}
                          </span>

                          {/* Quick 1-Click Column navigation buttons */}
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition" onClick={(e) => e.stopPropagation()}>
                            {col.id !== 'todo' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  const prevMap = { done: 'review', review: 'in_progress', in_progress: 'todo' };
                                  handleStatusChange(task._id, prevMap[col.id], e);
                                }}
                                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                                title="Move back"
                              >
                                <ArrowLeft size={12} />
                              </button>
                            )}
                            {col.id !== 'done' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  const nextMap = { todo: 'in_progress', in_progress: 'review', review: 'done' };
                                  handleStatusChange(task._id, nextMap[col.id], e);
                                }}
                                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                                title="Move forward"
                              >
                                <ArrowRight size={12} />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Title & Description */}
                        <div>
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                            {task.title}
                          </h4>
                          {task.description && (
                            <p className="text-[11px] text-slate-500 dark:text-zinc-400 line-clamp-2 mt-0.5 leading-relaxed">
                              {task.description}
                            </p>
                          )}
                        </div>

                        {/* Subtasks Progress Meter & Inline Checklist */}
                        {totalSubtasks > 0 && (
                          <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-zinc-700/60" onClick={(e) => e.stopPropagation()}>
                            <div
                              onClick={() =>
                                setExpandedCardSubtasks((prev) => ({
                                  ...prev,
                                  [task._id]: !prev[task._id],
                                }))
                              }
                              className="flex items-center justify-between text-[10px] font-bold text-slate-500 dark:text-zinc-400 hover:text-purple-600 dark:hover:text-purple-400 cursor-pointer select-none"
                            >
                              <span className="flex items-center gap-1">
                                <CheckSquare size={12} />
                                <span>
                                  {completedSubtasks}/{totalSubtasks} Subtasks ({subtaskProgress}%)
                                </span>
                              </span>
                              <ChevronDown
                                size={12}
                                className={`transition-transform ${isSubtasksExpanded ? 'rotate-180' : ''}`}
                              />
                            </div>

                            <div className="w-full bg-slate-100 dark:bg-zinc-700/80 h-1.5 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-emerald-500 transition-all duration-300 rounded-full"
                                style={{ width: `${subtaskProgress}%` }}
                              />
                            </div>

                            {/* Expanded Subtask Checklist */}
                            {isSubtasksExpanded && (
                              <div className="pt-1.5 space-y-1.5">
                                {subtasks.map((step) => (
                                  <div
                                    key={step.id}
                                    onClick={(e) => handleToggleSubtask(task._id, step.id, e)}
                                    className="flex items-center gap-2 text-xs p-1 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-700/50 cursor-pointer"
                                  >
                                    <div
                                      className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                                        step.completed
                                          ? 'bg-emerald-500 border-emerald-500 text-white'
                                          : 'border-slate-300 dark:border-zinc-600'
                                      }`}
                                    >
                                      {step.completed && <Check size={10} strokeWidth={3} />}
                                    </div>
                                    <span
                                      className={`text-[11px] truncate flex-1 ${
                                        step.completed
                                          ? 'line-through text-slate-400 dark:text-zinc-500'
                                          : 'text-slate-800 dark:text-zinc-200'
                                      }`}
                                    >
                                      {step.title}
                                    </span>
                                  </div>
                                ))}

                                {/* Quick Inline Add Subtask on Card */}
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    const val = inlineCardSubtaskInputs[task._id] || '';
                                    if (val.trim()) {
                                      handleAddSubtask(task._id, val.trim());
                                      setInlineCardSubtaskInputs((prev) => ({ ...prev, [task._id]: '' }));
                                    }
                                  }}
                                  className="flex items-center gap-1 pt-0.5"
                                >
                                  <input
                                    type="text"
                                    placeholder="+ Add step..."
                                    value={inlineCardSubtaskInputs[task._id] || ''}
                                    onChange={(e) =>
                                      setInlineCardSubtaskInputs((prev) => ({
                                        ...prev,
                                        [task._id]: e.target.value,
                                      }))
                                    }
                                    className="flex-1 bg-slate-50 dark:bg-zinc-700/60 border border-slate-200 dark:border-zinc-700 rounded-lg px-2 py-1 text-[10px] text-slate-900 dark:text-white outline-none"
                                  />
                                </form>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Metadata row: Assignee, Deadline, Attachments, Comments */}
                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-zinc-700/60 text-[11px] text-slate-400">
                          {/* Assignee Avatar */}
                          <div className="flex items-center gap-1.5 min-w-0">
                            {task.assignedTo?.email ? (
                              <div className="w-5 h-5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold text-[9px] shrink-0">
                                {(task.assignedTo.name || task.assignedTo.email).slice(0, 1).toUpperCase()}
                              </div>
                            ) : (
                              <div className="w-5 h-5 rounded-full bg-slate-100 dark:bg-zinc-700 text-slate-400 flex items-center justify-center text-[9px] shrink-0">
                                👤
                              </div>
                            )}
                            <span className="text-[10px] font-semibold text-slate-600 dark:text-zinc-300 truncate">
                              {task.assignedTo?.name || (task.assignedTo?.email ? task.assignedTo.email.split('@')[0] : 'Unassigned')}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {/* Attachments Badge */}
                            {(task.attachments || []).length > 0 && (
                              <span className="flex items-center gap-0.5 text-[10px] font-bold text-slate-500 dark:text-zinc-400" title={`${task.attachments.length} attachments`}>
                                <Paperclip size={11} />
                                <span>{task.attachments.length}</span>
                              </span>
                            )}

                            {/* Discussion Comments Badge */}
                            {(task.comments || []).length > 0 && (
                              <span className="flex items-center gap-0.5 text-[10px] font-bold text-slate-500 dark:text-zinc-400" title={`${task.comments.length} comments`}>
                                <MessageSquare size={11} />
                                <span>{task.comments.length}</span>
                              </span>
                            )}

                            {/* Deadline */}
                            {task.deadline && (
                              <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-zinc-400">
                                <Clock size={11} />
                                <span>{new Date(task.deadline).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {colTasks.length === 0 && (
                  <div className="h-32 flex flex-col items-center justify-center border-2 border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-center p-3">
                    <p className="text-[11px] font-bold text-slate-400">No tasks in {col.title}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setNewStatus(col.id);
                        setShowCreateModal(true);
                      }}
                      className="text-[10px] font-bold text-purple-600 dark:text-purple-400 hover:underline mt-1"
                    >
                      + Add task
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 4. SLIDING TASK DETAILS & DISCUSSION DRAWER */}
      {activeTask && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end animate-fadeIn"
          onClick={() => setActiveTaskId(null)}
        >
          <div
            className="w-full max-w-xl bg-white dark:bg-zinc-900 border-l border-slate-200 dark:border-zinc-800 h-full p-6 shadow-2xl flex flex-col overflow-y-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <span
                  className={`text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full tracking-wider ${
                    activeTask.status === 'done'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : activeTask.status === 'in_progress'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      : activeTask.status === 'review'
                      ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                      : 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  {COLUMNS.find((c) => c.id === activeTask.status)?.title || activeTask.status}
                </span>

                <span
                  className={`text-[9px] font-black uppercase px-2 py-0.5 rounded ${
                    activeTask.priority === 'urgent'
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                      : activeTask.priority === 'high'
                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                      : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                  }`}
                >
                  {activeTask.priority || 'medium'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDeleteTask(activeTask._id)}
                  className="p-1.5 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 transition"
                  title="Delete task"
                >
                  <Trash2 size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTaskId(null)}
                  className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 transition"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Task Title */}
            <div className="space-y-1">
              <h2 className="text-xl font-black text-slate-900 dark:text-white leading-tight">
                {activeTask.title}
              </h2>
              {activeTask.description && (
                <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed bg-slate-50 dark:bg-zinc-800/60 p-3 rounded-2xl border border-slate-100 dark:border-zinc-700/60">
                  {activeTask.description}
                </p>
              )}
            </div>

            {/* Status & Attributes Modifier */}
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 text-xs">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                  Status Column
                </label>
                <select
                  value={activeTask.status}
                  onChange={(e) => handleStatusChange(activeTask._id, e.target.value)}
                  className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 font-bold text-slate-800 dark:text-zinc-200 outline-none"
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="review">Under Review</option>
                  <option value="done">Completed</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                  Assignee
                </label>
                <select
                  value={activeTask.assignedTo?.email || ''}
                  onChange={async (e) => {
                    const target = activeTeam?.members?.find((m) => m.email === e.target.value);
                    const assignedTo = target
                      ? { email: target.email, name: target.name || target.email.split('@')[0], avatar: target.avatar || '' }
                      : null;
                    await api.updateTeamTask(activeTeamId, activeTask._id, { assignedTo });
                    setTasks((prev) =>
                      prev.map((t) => (t._id === activeTask._id ? { ...t, assignedTo } : t))
                    );
                    toast('Assignee updated', 'success');
                  }}
                  className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 font-semibold text-slate-800 dark:text-zinc-200 outline-none"
                >
                  <option value="">Unassigned</option>
                  {(activeTeam?.members || []).map((m) => (
                    <option key={m.email} value={m.email}>
                      {m.name || m.email}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* SUBTASKS & CHECKLIST MANAGER */}
            <div className="space-y-2.5 p-4 rounded-3xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
                  <CheckSquare size={14} />
                  <span>
                    Subtasks & Checklist ({(activeTask.subtasks || []).filter((s) => s.completed).length}/{(activeTask.subtasks || []).length})
                  </span>
                </span>
                {(activeTask.subtasks || []).length > 0 && (
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    {Math.round(
                      (((activeTask.subtasks || []).filter((s) => s.completed).length) /
                        (activeTask.subtasks || []).length) *
                        100
                    )}%
                  </span>
                )}
              </div>

              {/* Progress bar */}
              {(activeTask.subtasks || []).length > 0 && (
                <div className="w-full bg-slate-200 dark:bg-zinc-700 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                    style={{
                      width: `${
                        Math.round(
                          (((activeTask.subtasks || []).filter((s) => s.completed).length) /
                            (activeTask.subtasks || []).length) *
                            100
                        )
                      }%`,
                    }}
                  />
                </div>
              )}

              {/* Subtask list */}
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {(activeTask.subtasks || []).map((step) => (
                  <div
                    key={step.id}
                    onClick={() => handleToggleSubtask(activeTask._id, step.id)}
                    className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-700/60 text-xs hover:border-purple-300 dark:hover:border-purple-600 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          step.completed
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'border-slate-300 dark:border-zinc-600'
                        }`}
                      >
                        {step.completed && <Check size={11} strokeWidth={3} />}
                      </div>
                      <span
                        className={`truncate ${
                          step.completed
                            ? 'line-through text-slate-400 dark:text-zinc-500'
                            : 'text-slate-800 dark:text-zinc-200 font-medium'
                        }`}
                      >
                        {step.title}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleDeleteSubtask(activeTask._id, step.id, e)}
                      className="text-slate-400 hover:text-rose-500 p-1"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>

              {/* Add subtask form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (drawerSubtaskInput.trim()) {
                    handleAddSubtask(activeTask._id, drawerSubtaskInput.trim());
                    setDrawerSubtaskInput('');
                  }
                }}
                className="flex items-center gap-2 pt-1"
              >
                <input
                  type="text"
                  placeholder="+ Add next subtask or checklist step..."
                  value={drawerSubtaskInput}
                  onChange={(e) => setDrawerSubtaskInput(e.target.value)}
                  className="flex-1 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-xs"
                >
                  Add
                </button>
              </form>
            </div>

            {/* FILES, IMAGES & ATTACHMENTS MANAGER */}
            <div className="space-y-2.5 p-4 rounded-3xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                  <Paperclip size={14} />
                  <span>Files & Image Attachments ({(activeTask.attachments || []).length})</span>
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                  >
                    <Upload size={12} />
                    <span>Upload File</span>
                  </button>
                  <span className="text-slate-300 dark:text-zinc-600">•</span>
                  <button
                    type="button"
                    onClick={() => setShowLinkInput(!showLinkInput)}
                    className="text-[11px] font-bold text-slate-500 dark:text-zinc-400 hover:underline flex items-center gap-1"
                  >
                    <Link2 size={12} />
                    <span>Add Link</span>
                  </button>
                </div>
              </div>

              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip"
                onChange={(e) => handleFileUpload(e, activeTask._id)}
                className="hidden"
              />

              {/* Add resource link input */}
              {showLinkInput && (
                <form
                  onSubmit={(e) => handleAddLinkAttachment(activeTask._id, e)}
                  className="p-3 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-2xl space-y-2 text-xs"
                >
                  <input
                    type="text"
                    placeholder="Link title (e.g. Figma Prototype, PR #42, Google Doc)..."
                    value={linkTitle}
                    onChange={(e) => setLinkTitle(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      placeholder="https://..."
                      value={linkUrl}
                      onChange={(e) => setLinkUrl(e.target.value)}
                      className="flex-1 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs"
                    >
                      Save Link
                    </button>
                  </div>
                </form>
              )}

              {/* Attachments Gallery */}
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {(activeTask.attachments || []).map((att, idx) => {
                  const isImage = att.type === 'image' || att.url?.match(/\.(jpeg|jpg|gif|png|webp)/i);

                  return (
                    <div
                      key={idx}
                      className="p-2.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-700/80 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {isImage ? (
                          <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 dark:bg-zinc-800 shrink-0 border border-slate-200 dark:border-zinc-700">
                            <img src={att.url} alt={att.name} className="w-full h-full object-cover" />
                          </div>
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                            <FileText size={18} />
                          </div>
                        )}

                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-white truncate">
                            {att.name}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {att.size ? `${(att.size / 1024).toFixed(1)} KB • ` : ''}
                            {new Date(att.uploadedAt || Date.now()).toLocaleDateString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 font-bold text-[11px] flex items-center gap-1"
                        >
                          <ExternalLink size={11} />
                          <span>View</span>
                        </a>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteAttachment(activeTask._id, idx, e)}
                          className="p-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* DISCUSSION & COMMENTS */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-zinc-800">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
                <MessageSquare size={14} className="text-purple-600 dark:text-purple-400" />
                <span>Discussion & Updates ({(activeTask.comments || []).length})</span>
              </span>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {(activeTask.comments || []).length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No comments yet. Start the discussion below.</p>
                ) : (
                  (activeTask.comments || []).map((c, i) => (
                    <div key={i} className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-700/60 space-y-1 text-xs">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {c.name}
                        </span>
                        <span className="text-slate-400">
                          {new Date(c.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-zinc-300 leading-relaxed">
                        {c.content}
                      </p>
                    </div>
                  ))
                )}
              </div>

              {/* Comment Input */}
              <form onSubmit={handleAddComment} className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Write a comment or update for the team..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  className="flex-1 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none"
                />
                <button
                  type="submit"
                  disabled={!commentText.trim() || postingComment}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white font-bold text-xs shadow-xs transition flex items-center gap-1"
                >
                  <Send size={12} />
                  <span>Send</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* 5. CREATE TASK MODAL */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
              <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <LayoutGrid size={18} className="text-purple-600 dark:text-purple-400" />
                <span>Create Kanban Task</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Task Title *
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Design user profile dashboard, Optimize API response..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Description & Specifications
                </label>
                <textarea
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Add technical requirements, links, or instructions..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Initial Column
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="review">Under Review</option>
                    <option value="done">Completed</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Assign To
                  </label>
                  <select
                    value={newAssigneeEmail}
                    onChange={(e) => setNewAssigneeEmail(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                  >
                    <option value="">Unassigned</option>
                    {(activeTeam?.members || []).map((m) => (
                      <option key={m.email} value={m.email}>
                        {m.name || m.email}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Deadline Date
                  </label>
                  <input
                    type="date"
                    value={newDeadline}
                    onChange={(e) => setNewDeadline(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold text-slate-700 dark:text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition shadow-sm"
                >
                  {creating ? 'Creating...' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
