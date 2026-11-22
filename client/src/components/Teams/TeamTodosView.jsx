import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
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
  AlertTriangle,
  Users,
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
  Tag,
  Zap,
  History,
  AtSign,
  List as ListIcon,
  CalendarRange,
  ChevronLeft,
  Copy,
  GitBranch,
  ShieldAlert,
  Layers,
  AlignJustify,
  Rows,
  Target,
  Download,
  Printer,
  Repeat,
  FileSpreadsheet,
  Flag,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { api } from '../../api';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';
import { localDb } from '../../utils/localDb';

// Jira-Inspired First-Class Issue Types (Simple, Visual, & Uncluttered)
export const ISSUE_TYPES = [
  {
    id: 'task',
    label: 'Task',
    icon: CheckSquare,
    badgeColor: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 border-sky-200 dark:border-sky-800',
    iconColor: 'text-sky-600 dark:text-sky-400',
  },
  {
    id: 'feature',
    label: 'Feature',
    icon: Sparkles,
    badgeColor: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800',
    iconColor: 'text-purple-600 dark:text-purple-400',
  },
  {
    id: 'bug',
    label: 'Bug',
    icon: AlertCircle,
    badgeColor: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    iconColor: 'text-rose-600 dark:text-rose-400',
  },
  {
    id: 'epic',
    label: 'Epic',
    icon: Zap,
    badgeColor: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    iconColor: 'text-amber-600 dark:text-amber-400',
  },
];

export const STORY_POINTS_PRESETS = [1, 2, 3, 5, 8, 13];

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

const PRESET_LABELS = [
  { name: 'Bug', color: 'rose' },
  { name: 'Feature', color: 'indigo' },
  { name: 'Design', color: 'purple' },
  { name: 'Dev', color: 'sky' },
  { name: 'Docs', color: 'emerald' },
  { name: 'Urgent', color: 'amber' },
  { name: 'Infra', color: 'slate' },
];

const LABEL_COLOR_CLASSES = {
  rose: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800/60',
  indigo: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60',
  purple: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800/60',
  sky: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 border-sky-200 dark:border-sky-800/60',
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
  slate: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border-slate-200 dark:border-zinc-700',
};

const getDueDateInfo = (deadline, status) => {
  if (!deadline) return null;
  const d = new Date(deadline);
  if (isNaN(d.getTime())) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());

  const diffTime = target.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  const isDone = status === 'done';

  if (isDone) {
    return {
      text: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      state: 'completed',
      color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/50',
    };
  }

  if (diffDays < 0) {
    return {
      text: `Overdue (${Math.abs(diffDays)}d)`,
      state: 'overdue',
      color: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 border-rose-200 dark:border-rose-800/80 font-bold',
      isOverdue: true,
    };
  } else if (diffDays === 0) {
    return {
      text: 'Due Today',
      state: 'today',
      color: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border-amber-200 dark:border-amber-800 font-bold',
    };
  } else if (diffDays === 1) {
    return {
      text: 'Due Tomorrow',
      state: 'tomorrow',
      color: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800',
    };
  } else {
    return {
      text: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      state: 'upcoming',
      color: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border-slate-200 dark:border-zinc-700',
    };
  }
};

// Safe helper to parse and render @mentions in comments (defined at module level so it is always accessible)
export const renderCommentContent = (content) => {
  if (!content || typeof content !== 'string') return typeof content === 'string' ? content : '';
  const parts = content.split(/(@[a-zA-Z0-9._-]+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('@')) {
      return (
        <span
          key={idx}
          className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 font-bold text-[11px] mx-0.5 shadow-2xs select-none"
        >
          {part}
        </span>
      );
    }
    return part;
  });
};

export const TeamTodosView = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { activeTeamId, activeTeam } = useWorkspace();
  const { toast } = useNotification();

  // Instant 0ms cache loading: render tasks from localStorage & IndexedDB immediately
  const [tasks, setTasks] = useState(() => {
    try {
      const tid = activeTeamId || (typeof window !== 'undefined' ? localStorage.getItem('seyal_active_team_id') : null);
      if (tid) {
        const cached = localStorage.getItem(`seyal_team_tasks_${tid}`);
        if (cached) return JSON.parse(cached);
      }
    } catch (e) {}
    return [];
  });

  // Enterprise IndexedDB async hydration (handles thousands of records)
  useEffect(() => {
    const tid = activeTeamId || (typeof window !== 'undefined' ? localStorage.getItem('seyal_active_team_id') : null);
    if (tid) {
      localDb.get(`seyal_team_tasks_${tid}`).then((cached) => {
        if (cached && Array.isArray(cached) && cached.length > 0) {
          setTasks((prev) => (prev.length === 0 ? cached : prev));
          setLoading(false);
        }
      });
    }
  }, [activeTeamId]);

  const [loading, setLoading] = useState(() => {
    try {
      const tid = activeTeamId || (typeof window !== 'undefined' ? localStorage.getItem('seyal_active_team_id') : null);
      if (tid && localStorage.getItem(`seyal_team_tasks_${tid}`)) {
        return false;
      }
    } catch (e) {}
    return true;
  });

  // View mode switcher: 'board' | 'timeline' | 'list'
  const [viewMode, setViewMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('seyal_todos_view_mode') || 'board';
    }
    return 'board';
  });
  const [timelineOffsetDays, setTimelineOffsetDays] = useState(0);

  const handleSetViewMode = (mode) => {
    sounds.playClick();
    setViewMode(mode);
    try {
      localStorage.setItem('seyal_todos_view_mode', mode);
    } catch (e) {}
  };

  // Available Team Notes for Living Spec Linking
  const [teamNotes, setTeamNotes] = useState([]);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedMemberFilter, setSelectedMemberFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [labelFilter, setLabelFilter] = useState('all');

  // Jira-Inspired Agile Quick Filter (1-Click JQL Pills)
  const [quickFilter, setQuickFilter] = useState('all'); // 'all' | 'my' | 'bugs' | 'features' | 'epics' | 'blocked' | 'urgent'

  // Card Density: 'comfortable' (covers & subtasks) vs 'compact' (dense 1-line rows)
  const [cardDensity, setCardDensity] = useState(() => {
    try {
      return localStorage.getItem('seyal_kanban_density') || 'comfortable';
    } catch (e) {
      return 'comfortable';
    }
  });

  const toggleCardDensity = () => {
    sounds.playClick();
    setCardDensity((prev) => {
      const next = prev === 'comfortable' ? 'compact' : 'comfortable';
      try {
        localStorage.setItem('seyal_kanban_density', next);
      } catch (e) {}
      return next;
    });
  };

  // Swimlanes / Group By
  const [groupBy, setGroupBy] = useState('none'); // 'none' | 'assignee' | 'priority' | 'issueType'
  const [collapsedSwimlanes, setCollapsedSwimlanes] = useState({});

  const toggleSwimlane = (groupKey) => {
    sounds.playClick();
    setCollapsedSwimlanes((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  // Quick Task Creation (with Issue Type, Points, & Sprint destination)
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAssigneeEmail, setNewAssigneeEmail] = useState('');
  const [newPriority, setNewPriority] = useState('medium');
  const [newIssueType, setNewIssueType] = useState('task');
  const [newStoryPoints, setNewStoryPoints] = useState('');
  const [newSprintStatus, setNewSprintStatus] = useState('active');
  const [newEpicTitle, setNewEpicTitle] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newStatus, setNewStatus] = useState('todo');
  const [newLabels, setNewLabels] = useState([]);
  const [creating, setCreating] = useState(false);

  // Copy Ticket ID (e.g. UID-12) to clipboard
  const copyTicketKey = (task, e) => {
    if (e) e.stopPropagation();
    sounds.playClick();
    const key = task.ticketKey || 'TASK';
    navigator.clipboard.writeText(key);
    toast(`Copied ${key} to clipboard! 📋`, 'success');
  };

  // 1-Click Copy Git Branch Command (e.g. git checkout -b feature/uid-12-task-title)
  const copyGitBranch = (task, e) => {
    if (e) e.stopPropagation();
    sounds.playClick();
    const key = (task.ticketKey || 'task').toLowerCase();
    const slug = (task.title || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 30)
      .replace(/^-|-$/g, '');
    const branchCmd = `git checkout -b feature/${key}-${slug}`;
    navigator.clipboard.writeText(branchCmd);
    toast(`Copied branch: ${branchCmd} 🌿`, 'success');
  };

  // Helper to render issue type badge
  const renderIssueTypeBadge = (type) => {
    const it = ISSUE_TYPES.find((t) => t.id === type) || ISSUE_TYPES[0];
    const Icon = it.icon;
    return (
      <span
        className={`px-1.5 py-0.5 rounded-md text-[9px] font-extrabold flex items-center gap-1 border shrink-0 ${it.badgeColor}`}
        title={`Issue Type: ${it.label}`}
      >
        <Icon size={10} className={it.iconColor} />
        <span>{it.label}</span>
      </span>
    );
  };

  // Sliding Task Details & Discussion Drawer
  const [activeTaskId, setActiveTaskId] = useState(null);
  const [drawerTab, setDrawerTab] = useState('comments'); // 'comments' | 'specs' | 'activity'
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [mentionQuery, setMentionQuery] = useState(null);
  const commentEditorRef = useRef(null);
  const messagesEndRef = useRef(null);

  // Card-level expandable subtasks state
  const [expandedCardSubtasks, setExpandedCardSubtasks] = useState({});
  const [inlineCardSubtaskInputs, setInlineCardSubtaskInputs] = useState({});

  // Drawer-level subtask and attachment inputs
  const [drawerSubtaskInput, setDrawerSubtaskInput] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const fileInputRef = useRef(null);

  // Project Milestones & Roadmaps State
  const [milestones, setMilestones] = useState([]);
  const [expandedMilestones, setExpandedMilestones] = useState({});
  const [showCreateMilestoneModal, setShowCreateMilestoneModal] = useState(false);
  const [newMilestoneData, setNewMilestoneData] = useState({
    title: '',
    description: '',
    targetDate: '',
    status: 'in_progress',
    color: '#6366f1',
  });

  // Project Templates Modal State
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [applyingTemplate, setApplyingTemplate] = useState(false);

  // Reports & Export Modal State
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportTab, setExportTab] = useState('retro'); // 'retro' | 'timesheet' | 'backlog'

  // Custom Board Columns State
  const [showAddColumnModal, setShowAddColumnModal] = useState(false);
  const [newColumnData, setNewColumnData] = useState({
    title: '',
    color: 'border-cyan-400/80',
    dotColor: 'bg-cyan-500',
  });

  // Dynamic Custom Board Columns
  const boardColumns = useMemo(() => {
    if (
      activeTeam?.settings?.customStatuses &&
      Array.isArray(activeTeam.settings.customStatuses) &&
      activeTeam.settings.customStatuses.length > 0
    ) {
      return activeTeam.settings.customStatuses.map((c) => ({
        id: c.id,
        title: c.title || c.label || c.id,
        color: c.color || 'border-slate-300 dark:border-zinc-700',
        headerBg: c.headerBg || 'bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200',
        dotColor: c.dotColor || 'bg-indigo-500',
        isCompleted: c.isCompleted || c.id === 'done',
      }));
    }
    return COLUMNS;
  }, [activeTeam?.settings?.customStatuses]);

  // Auto-open task if URL has ?id= or ?taskId=
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const id = params.get('id') || params.get('taskId');
    if (id) {
      setActiveTaskId(id);
    }
  }, [location.search]);

  // Fetch Team Notes for Living Spec linking
  useEffect(() => {
    if (activeTeamId) {
      api
        .getNotes({ teamId: activeTeamId })
        .then((res) => setTeamNotes(res.data || []))
        .catch(() => {});
    }
  }, [activeTeamId]);

  // Determine current user role
  const currentMember = useMemo(() => {
    if (!activeTeam?.members || !user) return null;
    return activeTeam.members.find(
      (m) =>
        m.email?.toLowerCase() === user.email?.toLowerCase() ||
        (m.user && (m.user === user._id || m.user?._id === user._id))
    );
  }, [activeTeam, user]);

  // All unique labels across tasks
  const allLabels = useMemo(() => {
    const set = new Set();
    tasks.forEach((t) => {
      (t.labels || []).forEach((l) => {
        if (l.name) set.add(l.name);
      });
    });
    return Array.from(set);
  }, [tasks]);

  // Mention Suggestions for comments
  const mentionSuggestions = useMemo(() => {
    if (mentionQuery === null) return [];
    const members = activeTeam?.members || [];
    return members.filter((m) =>
      (m.name || m.email).toLowerCase().includes(mentionQuery)
    );
  }, [mentionQuery, activeTeam?.members]);

  // Format readable timestamp for comments
  const formatCommentTime = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (isToday) return `Today at ${time}`;
    return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${time}`;
  };

  const handleEditorInput = () => {
    if (!commentEditorRef.current) return;
    const text = commentEditorRef.current.innerText || commentEditorRef.current.textContent || '';
    setCommentText(text);

    // Detect if cursor is right after an '@'
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      const node = range.startContainer;
      if (node && node.nodeType === Node.TEXT_NODE) {
        const textBefore = node.textContent.slice(0, range.startOffset);
        const atMatch = textBefore.match(/@([a-zA-Z0-9._-]*)$/);
        if (atMatch) {
          setMentionQuery(atMatch[1].toLowerCase());
          return;
        }
      }
    }
    setMentionQuery(null);
  };

  const handleEditorKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAddComment(e);
    } else if (e.key === 'Escape') {
      setMentionQuery(null);
    }
  };

  const handleSelectMention = (memberName) => {
    if (!commentEditorRef.current) return;
    const editor = commentEditorRef.current;
    editor.focus();

    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      const node = range.startContainer;
      if (node && node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent;
        const atIndex = text.lastIndexOf('@');
        if (atIndex !== -1) {
          range.setStart(node, atIndex);
          range.deleteContents();
        }
      }

      // Create violet badge element in chat itself!
      const badge = document.createElement('span');
      badge.className = 'inline-flex items-center px-1.5 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950/90 text-purple-700 dark:text-purple-300 font-bold text-[11px] mx-0.5 select-none align-baseline shadow-2xs';
      badge.setAttribute('contenteditable', 'false');
      badge.setAttribute('data-mention', `@${memberName}`);
      badge.textContent = `@${memberName}`;

      const space = document.createTextNode('\u00A0');

      range.insertNode(space);
      range.insertNode(badge);

      range.setStartAfter(space);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    } else {
      const badge = document.createElement('span');
      badge.className = 'inline-flex items-center px-1.5 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950/90 text-purple-700 dark:text-purple-300 font-bold text-[11px] mx-0.5 select-none align-baseline shadow-2xs';
      badge.setAttribute('contenteditable', 'false');
      badge.setAttribute('data-mention', `@${memberName}`);
      badge.textContent = `@${memberName}`;
      const space = document.createTextNode('\u00A0');
      editor.appendChild(badge);
      editor.appendChild(space);
    }

    setMentionQuery(null);
    const text = editor.innerText || editor.textContent || '';
    setCommentText(text.trim());
  };

  // Fetch Team Tasks (0ms instant cache with background revalidation)
  const fetchTasks = async (silent = false) => {
    const tid = activeTeamId || (typeof window !== 'undefined' ? localStorage.getItem('seyal_active_team_id') : null);
    if (!tid) return;
    try {
      if (!silent && tasks.length === 0) {
        setLoading(true);
      }
      const res = await api.getTeamTasks(tid);
      const data = res.data || [];
      setTasks(data);
      try {
        localStorage.setItem(`seyal_team_tasks_${tid}`, JSON.stringify(data));
      } catch (e) {}
      localDb.set(`seyal_team_tasks_${tid}`, data);
    } catch (err) {
      console.warn('Failed to fetch team tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchMilestones = async () => {
    const tid = activeTeamId || (typeof window !== 'undefined' ? localStorage.getItem('seyal_active_team_id') : null);
    if (!tid) return;
    try {
      const res = await api.getMilestones(tid);
      if (res && res.success) {
        setMilestones(res.data || []);
      }
    } catch (e) {
      console.warn('Failed to fetch milestones:', e);
    }
  };

  useEffect(() => {
    fetchTasks();
    fetchMilestones();
  }, [activeTeamId]);

  // Milestone Actions
  const handleCreateMilestone = async (e) => {
    e?.preventDefault?.();
    if (!newMilestoneData.title.trim() || !newMilestoneData.targetDate) {
      toast('Milestone title and target date are required', 'error');
      return;
    }
    try {
      await api.createMilestone(activeTeamId, newMilestoneData);
      sounds.playSuccess();
      toast(`Milestone "${newMilestoneData.title}" created! 🎯`, 'success');
      setNewMilestoneData({
        title: '',
        description: '',
        targetDate: '',
        status: 'in_progress',
        color: '#6366f1',
      });
      setShowCreateMilestoneModal(false);
      fetchMilestones();
    } catch (err) {
      toast(err.message || 'Failed to create milestone', 'error');
    }
  };

  const handleDeleteMilestone = async (milestoneId) => {
    if (!window.confirm('Delete this milestone? Linked tasks will remain intact.')) return;
    try {
      await api.deleteMilestone(activeTeamId, milestoneId);
      toast('Milestone removed', 'info');
      fetchMilestones();
    } catch (err) {
      toast(err.message || 'Failed to delete milestone', 'error');
    }
  };

  const handleUpdateMilestoneStatus = async (milestoneId, status) => {
    try {
      await api.updateMilestone(activeTeamId, milestoneId, { status });
      if (status === 'completed') {
        sounds.playSuccess();
        confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
        toast('Milestone completed! 🎉', 'success');
      } else {
        toast('Milestone status updated', 'success');
      }
      fetchMilestones();
    } catch (err) {
      toast(err.message || 'Failed to update milestone status', 'error');
    }
  };

  // Apply Template Action
  const handleApplyTemplate = async (templateId) => {
    setApplyingTemplate(true);
    try {
      const res = await api.applyTeamTemplate(activeTeamId, templateId);
      sounds.playSuccess();
      toast(res.message || 'Template tasks applied! 🚀', 'success');
      setShowTemplatesModal(false);
      fetchTasks();
    } catch (err) {
      toast(err.message || 'Failed to apply template', 'error');
    } finally {
      setApplyingTemplate(false);
    }
  };

  // Add Custom Board Column
  const handleAddCustomColumn = async (e) => {
    e?.preventDefault?.();
    if (!newColumnData.title.trim()) return;
    const colId = newColumnData.title.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
    const exists = boardColumns.some((c) => c.id === colId);
    if (exists) {
      toast('A column with this status ID already exists', 'error');
      return;
    }

    const newCol = {
      id: colId,
      title: newColumnData.title.trim(),
      color: newColumnData.color || 'border-cyan-400/80',
      headerBg: 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-200',
      dotColor: newColumnData.dotColor || 'bg-cyan-500',
      isCompleted: false,
    };

    const updatedStatuses = [...boardColumns, newCol];
    try {
      await api.updateTeamStatuses(activeTeamId, updatedStatuses);
      sounds.playSuccess();
      toast(`Added workflow stage "${newCol.title}" to board!`, 'success');
      setShowAddColumnModal(false);
      setNewColumnData({ title: '', color: 'border-cyan-400/80', dotColor: 'bg-cyan-500' });
      if (activeTeam?.settings) {
        activeTeam.settings.customStatuses = updatedStatuses;
      }
    } catch (err) {
      toast(err.message || 'Failed to add column', 'error');
    }
  };

  // Export Timesheet CSV
  const handleExportTimesheetCSV = () => {
    const headers = ['Ticket Key', 'Task Title', 'Status', 'Priority', 'Assignee Name', 'Assignee Email', 'Minutes Spent', 'Hours Spent', 'Deadline'];
    const rows = tasks.map((t) => [
      `"${t.ticketKey || ''}"`,
      `"${(t.title || '').replace(/"/g, '""')}"`,
      `"${t.status || 'todo'}"`,
      `"${t.priority || 'medium'}"`,
      `"${t.assignedTo?.name || 'Unassigned'}"`,
      `"${t.assignedTo?.email || ''}"`,
      t.timeSpentMinutes || 0,
      ((t.timeSpentMinutes || 0) / 60).toFixed(1),
      `"${t.deadline ? new Date(t.deadline).toLocaleDateString() : 'None'}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `seyal-timesheet-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('Timesheet CSV downloaded! 📊', 'success');
  };

  // Export Backlog CSV
  const handleExportBacklogCSV = () => {
    const headers = ['Ticket Key', 'Title', 'Issue Type', 'Status', 'Sprint', 'Priority', 'Story Points', 'Milestone', 'Assignee', 'Subtasks Complete', 'Total Subtasks'];
    const rows = tasks.map((t) => [
      `"${t.ticketKey || ''}"`,
      `"${(t.title || '').replace(/"/g, '""')}"`,
      `"${t.issueType || 'task'}"`,
      `"${t.status || 'todo'}"`,
      `"${t.sprintName || 'Sprint 1'}"`,
      `"${t.priority || 'medium'}"`,
      t.storyPoints !== null && t.storyPoints !== undefined ? t.storyPoints : '',
      `"${t.milestoneTitle || ''}"`,
      `"${t.assignedTo?.name || 'Unassigned'}"`,
      (t.subtasks || []).filter((s) => s.completed).length,
      (t.subtasks || []).length,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `seyal-backlog-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('Project Backlog CSV downloaded! 🚀', 'success');
  };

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

  // Filtered Tasks for Kanban Board
  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      // 1. Search Query
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchTicketKey = (task.ticketKey || '').toLowerCase().includes(q);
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
        const matchLabels = (task.labels || []).some((l) =>
          (l.name || '').toLowerCase().includes(q)
        );
        if (
          !matchTicketKey &&
          !matchTitle &&
          !matchDesc &&
          !matchAssignee &&
          !matchSubtasks &&
          !matchAttachments &&
          !matchLabels
        ) {
          return false;
        }
      }

      // Quick Filter (Jira JQL Inspired 1-Click Pills)
      if (quickFilter === 'my') {
        if (task.assignedTo?.email?.toLowerCase() !== user?.email?.toLowerCase()) return false;
      } else if (quickFilter === 'bugs') {
        if (task.issueType !== 'bug') return false;
      } else if (quickFilter === 'features') {
        if (task.issueType !== 'feature') return false;
      } else if (quickFilter === 'epics') {
        if (task.issueType !== 'epic') return false;
      } else if (quickFilter === 'blocked') {
        if (!task.blockedBy || task.blockedBy.length === 0) return false;
      } else if (quickFilter === 'urgent') {
        if (task.priority !== 'urgent' && task.priority !== 'high') return false;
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

      // 4. Label Filter
      if (labelFilter !== 'all') {
        const hasLabel = (task.labels || []).some(
          (l) => l.name?.toLowerCase() === labelFilter.toLowerCase()
        );
        if (!hasLabel) return false;
      }

      // 5. Backlog isolation: in board, timeline, and list view, exclude backlog tasks unless viewing backlog
      if (viewMode !== 'backlog' && task.sprintStatus === 'backlog') {
        return false;
      }

      return true;
    });
  }, [tasks, search, quickFilter, selectedMemberFilter, priorityFilter, labelFilter, viewMode, user]);

  // Agile Metrics & Counts for Quick Filter Bar & Sprint Summary
  const quickFilterCounts = useMemo(() => {
    const userEmail = user?.email?.toLowerCase();
    return {
      all: tasks.filter((t) => t.sprintStatus !== 'backlog').length,
      my: tasks.filter((t) => t.sprintStatus !== 'backlog' && t.assignedTo?.email?.toLowerCase() === userEmail).length,
      bugs: tasks.filter((t) => t.sprintStatus !== 'backlog' && t.issueType === 'bug').length,
      features: tasks.filter((t) => t.sprintStatus !== 'backlog' && t.issueType === 'feature').length,
      epics: tasks.filter((t) => t.sprintStatus !== 'backlog' && t.issueType === 'epic').length,
      blocked: tasks.filter((t) => t.sprintStatus !== 'backlog' && (t.blockedBy || []).length > 0).length,
      urgent: tasks.filter((t) => t.sprintStatus !== 'backlog' && (t.priority === 'urgent' || t.priority === 'high')).length,
    };
  }, [tasks, user]);

  const activeSprintTasks = useMemo(() => {
    return tasks.filter((t) => t.sprintStatus !== 'backlog');
  }, [tasks]);

  const backlogTasks = useMemo(() => {
    return tasks.filter((t) => t.sprintStatus === 'backlog');
  }, [tasks]);

  const sprintMetrics = useMemo(() => {
    const totalPoints = activeSprintTasks.reduce((acc, t) => acc + (Number(t.storyPoints) || 0), 0);
    const completedPoints = activeSprintTasks
      .filter((t) => t.status === 'done')
      .reduce((acc, t) => acc + (Number(t.storyPoints) || 0), 0);
    const completedCount = activeSprintTasks.filter((t) => t.status === 'done').length;
    const progressPct = activeSprintTasks.length > 0
      ? Math.round((completedCount / activeSprintTasks.length) * 100)
      : 0;
    const pointsPct = totalPoints > 0
      ? Math.round((completedPoints / totalPoints) * 100)
      : 0;
    return {
      totalTasks: activeSprintTasks.length,
      completedCount,
      progressPct,
      totalPoints,
      completedPoints,
      pointsPct,
    };
  }, [activeSprintTasks]);

  // Swimlanes Grouping Definition
  const swimlaneGroups = useMemo(() => {
    if (groupBy === 'none') return null;

    if (groupBy === 'assignee') {
      const memberMap = {};
      const members = activeTeam?.members || [];
      members.forEach((m) => {
        const email = m.user?.email || m.email;
        if (email) {
          memberMap[email] = {
            id: email,
            title: m.user?.name || m.name || email.split('@')[0],
            subtitle: email,
            avatar: (m.user?.name || m.name || email).slice(0, 1).toUpperCase(),
          };
        }
      });
      // Check tasks for assignees not yet in memberMap
      filteredTasks.forEach((t) => {
        if (t.assignedTo?.email && !memberMap[t.assignedTo.email]) {
          memberMap[t.assignedTo.email] = {
            id: t.assignedTo.email,
            title: t.assignedTo.name || t.assignedTo.email.split('@')[0],
            subtitle: t.assignedTo.email,
            avatar: (t.assignedTo.name || t.assignedTo.email).slice(0, 1).toUpperCase(),
          };
        }
      });

      const groups = Object.values(memberMap).map((m) => ({
        ...m,
        tasks: filteredTasks.filter((t) => t.assignedTo?.email === m.id),
      }));

      // Unassigned
      const unassignedTasks = filteredTasks.filter((t) => !t.assignedTo?.email);
      groups.push({
        id: 'unassigned',
        title: 'Unassigned',
        subtitle: 'No owner assigned',
        avatar: '👤',
        tasks: unassignedTasks,
      });

      return groups.filter((g) => g.tasks.length > 0 || g.id !== 'unassigned');
    }

    if (groupBy === 'priority') {
      const priorityDefs = [
        { id: 'urgent', title: 'Urgent', color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400' },
        { id: 'high', title: 'High Priority', color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400' },
        { id: 'medium', title: 'Medium Priority', color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400' },
        { id: 'low', title: 'Low Priority', color: 'text-slate-600 bg-slate-100 dark:bg-zinc-800 dark:text-zinc-400' },
      ];
      return priorityDefs.map((p) => ({
        ...p,
        tasks: filteredTasks.filter((t) => (t.priority || 'medium') === p.id),
      }));
    }

    if (groupBy === 'issueType') {
      const typeDefs = [
        { id: 'epic', title: 'Epics', icon: '⚡' },
        { id: 'story', title: 'Stories / Features', icon: '🟣' },
        { id: 'task', title: 'Tasks', icon: '🔵' },
        { id: 'bug', title: 'Bugs', icon: '🔴' },
      ];
      return typeDefs.map((type) => ({
        ...type,
        tasks: filteredTasks.filter((t) => (t.issueType || 'task') === type.id),
      }));
    }

    return null;
  }, [groupBy, filteredTasks, activeTeam?.members]);

  const handleMoveToSprint = async (taskId, targetSprintStatus) => {
    sounds.playClick();
    setTasks((prev) =>
      prev.map((t) => (t._id === taskId ? { ...t, sprintStatus: targetSprintStatus } : t))
    );
    try {
      await api.updateTeamTask(activeTeamId, taskId, { sprintStatus: targetSprintStatus });
      toast(
        targetSprintStatus === 'active'
          ? 'Moved task into Active Sprint 🚀'
          : 'Moved task to Product Backlog 📦',
        'success'
      );
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (e) {
      toast('Failed to move task', 'error');
    }
  };

  // 14-day rolling timeline sprint window
  const TIMELINE_DAYS_COUNT = 14;
  const timelineDays = useMemo(() => {
    const days = [];
    const base = new Date();
    base.setHours(0, 0, 0, 0);
    base.setDate(base.getDate() - 3 + timelineOffsetDays);
    for (let i = 0; i < TIMELINE_DAYS_COUNT; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      days.push(d);
    }
    return days;
  }, [timelineOffsetDays]);

  const timelineStartMs = timelineDays[0]?.getTime() || 0;
  const timelineEndMs = (timelineDays[timelineDays.length - 1]?.getTime() || 0) + 24 * 60 * 60 * 1000;
  const timelineTotalMs = Math.max(1, timelineEndMs - timelineStartMs);

  const todayMidnight = useMemo(() => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return t.getTime();
  }, []);

  const todayPct = useMemo(() => {
    const now = Date.now();
    if (now < timelineStartMs || now > timelineEndMs) return null;
    return Math.max(0, Math.min(100, ((now - timelineStartMs) / timelineTotalMs) * 100));
  }, [timelineStartMs, timelineEndMs, timelineTotalMs]);

  const getTaskTimelineMetrics = (task) => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const createdMs = task.createdAt ? new Date(task.createdAt).getTime() : now.getTime();
    const deadlineMs = task.deadline ? new Date(task.deadline).getTime() : (createdMs + 2 * 24 * 60 * 60 * 1000);

    const startMs = Math.min(createdMs, deadlineMs);
    const endMs = Math.max(createdMs, deadlineMs) + 24 * 60 * 60 * 1000;

    if (endMs < timelineStartMs || startMs > timelineEndMs) {
      return null;
    }

    const clampedStart = Math.max(timelineStartMs, startMs);
    const clampedEnd = Math.min(timelineEndMs, endMs);

    const left = ((clampedStart - timelineStartMs) / timelineTotalMs) * 100;
    const width = Math.max(3.5, ((clampedEnd - clampedStart) / timelineTotalMs) * 100);

    return {
      left: Math.max(0, Math.min(96, left)),
      width: Math.max(3.5, Math.min(100 - left, width)),
      isOverdue: task.status !== 'done' && deadlineMs < now.getTime(),
      hasNoDeadline: !task.deadline,
    };
  };

  const getTimelineBarColor = (status) => {
    switch (status) {
      case 'done':
        return 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-emerald-500/20';
      case 'in_progress':
        return 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-purple-500/20';
      case 'review':
        return 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-amber-500/20';
      case 'todo':
      default:
        return 'bg-gradient-to-r from-slate-600 to-slate-700 dark:from-zinc-700 dark:to-zinc-800 text-white shadow-slate-500/10';
    }
  };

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
        issueType: newIssueType || 'task',
        storyPoints: newStoryPoints === '' ? null : Number(newStoryPoints),
        sprintStatus: newSprintStatus || 'active',
        epicTitle: newEpicTitle.trim(),
        deadline: newDeadline || null,
        labels: newLabels,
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
      setNewIssueType('task');
      setNewStoryPoints('');
      setNewSprintStatus('active');
      setNewEpicTitle('');
      setNewLabels([]);
      setShowCreateModal(false);
      setTasks((prev) => [res.data, ...prev]);
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast(err.message || 'Failed to create task', 'error');
    } finally {
      setCreating(false);
    }
  };

  const toggleCreateLabel = (label) => {
    setNewLabels((prev) => {
      const exists = prev.some((l) => l.name === label.name);
      if (exists) return prev.filter((l) => l.name !== label.name);
      return [...prev, label];
    });
  };

  const handleToggleTaskLabel = async (taskId, label) => {
    const task = tasks.find((t) => t._id === taskId);
    if (!task) return;
    const current = task.labels || [];
    const exists = current.some((l) => l.name === label.name);
    const updated = exists
      ? current.filter((l) => l.name !== label.name)
      : [...current, label];

    setTasks((prev) =>
      prev.map((t) => (t._id === taskId ? { ...t, labels: updated } : t))
    );

    try {
      await api.updateTeamTask(activeTeamId, taskId, { labels: updated });
    } catch (err) {
      toast('Failed to update labels', 'error');
    }
  };

  const handleCreateSpecNote = async () => {
    if (!activeTask || !activeTeamId) return;
    sounds.playClick();
    try {
      const noteTitle = `[Spec] ${activeTask.title}`;
      const noteContent = `<h1>${activeTask.title}</h1>
<p><strong>Team Spec &amp; Living Document</strong></p>
<div class="callout-box"><span>📋</span><div>Connected to Kanban Task: <strong>${activeTask.title}</strong> (Priority: ${activeTask.priority.toUpperCase()})</div></div>
<h2>1. Objectives &amp; Requirements</h2>
<p>Describe what needs to be built, user stories, and acceptance criteria.</p>
<h2>2. Technical Architecture &amp; Key Decisions</h2>
<p>Document technical choices, APIs, database schemas, and edge cases.</p>
<h2>3. Deliverables &amp; Checklist</h2>
<div class="checklist-item"><input type="checkbox"/> <span>Architecture &amp; interface review</span></div>
<div class="checklist-item"><input type="checkbox"/> <span>Core implementation</span></div>
<div class="checklist-item"><input type="checkbox"/> <span>Testing &amp; verification</span></div>`;

      const res = await api.createNote({
        title: noteTitle,
        content: noteContent,
        category: 'Project Spec',
        teamId: activeTeamId,
        tags: ['Spec', 'Kanban'],
      });

      if (res.data?._id) {
        await api.linkNoteToTeamTask(activeTeamId, activeTask._id, res.data._id, noteTitle);
        toast('Spec created and linked to task! 📝', 'success');
        fetchTasks();
        api.getNotes({ teamId: activeTeamId }).then((r) => setTeamNotes(r.data || []));
      }
    } catch (err) {
      toast('Failed to create spec note', 'error');
    }
  };

  const handleLinkExistingNote = async (noteId) => {
    if (!noteId || !activeTask || !activeTeamId) return;
    const note = teamNotes.find((n) => n._id === noteId);
    if (!note) return;
    try {
      await api.linkNoteToTeamTask(activeTeamId, activeTask._id, note._id, note.title);
      toast(`Linked "${note.title}" to this task! 📝`, 'success');
      fetchTasks();
    } catch (err) {
      toast('Failed to link note', 'error');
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

  // Jira-Inspired Agile Attributes Updater (Issue Type, Story Points, Sprint Scope, Blockers)
  const handleUpdateAgileField = async (taskId, patch) => {
    sounds.playClick();
    setTasks((prev) =>
      prev.map((t) => (t._id === taskId ? { ...t, ...patch } : t))
    );
    try {
      await api.updateTeamTask(activeTeamId, taskId, patch);
      toast('Agile details updated', 'success');
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast('Failed to update task', 'error');
    }
  };

  // Post Discussion Comment
  const handleAddComment = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const textToSubmit = commentEditorRef.current?.innerText?.trim() || commentText.trim();
    if (!textToSubmit || !activeTaskId) return;
    setPostingComment(true);
    try {
      const res = await api.addTaskComment(activeTeamId, activeTaskId, textToSubmit);
      sounds.playSuccess();
      setTasks((prev) => {
        const next = prev.map((t) => (t._id === activeTaskId ? res.data : t));
        const tid = activeTeamId || localStorage.getItem('seyal_active_team_id');
        if (tid) {
          try { localStorage.setItem(`seyal_team_tasks_${tid}`, JSON.stringify(next)); } catch (e) {}
        }
        return next;
      });
      if (commentEditorRef.current) {
        commentEditorRef.current.innerHTML = '';
      }
      setCommentText('');
      setMentionQuery(null);
      toast('Comment posted! 💬', 'success');
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 50);
    } catch (err) {
      toast('Failed to post comment', 'error');
    } finally {
      setPostingComment(false);
    }
  };

  // Delete Discussion Comment
  const handleDeleteComment = async (taskId, commentId) => {
    if (!activeTeamId || !taskId || !commentId) return;
    try {
      const res = await api.deleteTaskComment(activeTeamId, taskId, commentId);
      sounds.playClick();
      setTasks((prev) => {
        const next = prev.map((t) => (t._id === taskId ? res.data : t));
        const tid = activeTeamId || localStorage.getItem('seyal_active_team_id');
        if (tid) {
          try { localStorage.setItem(`seyal_team_tasks_${tid}`, JSON.stringify(next)); } catch (e) {}
        }
        return next;
      });
      toast('Comment removed', 'info');
      window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
    } catch (err) {
      toast('Failed to delete comment', 'error');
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

  // Reusable Kanban Task Card (Supports Compact & Comfortable Density)
  const renderTaskCard = (task, col) => {
    const subtasks = task.subtasks || [];
    const completedSubtasks = subtasks.filter((s) => s.completed).length;
    const totalSubtasks = subtasks.length;
    const subtaskProgress = totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0;
    const isSubtasksExpanded = Boolean(expandedCardSubtasks[task._id]);
    const dueDateInfo = getDueDateInfo(task.deadline, task.status);
    const imageCover = (task.attachments || []).find(
      (a) => a.type === 'image' || a.url?.match(/\.(jpeg|jpg|gif|png|webp)/i)
    );

    if (cardDensity === 'compact') {
      return (
        <div
          key={task._id}
          draggable={true}
          onDragStart={(e) => handleDragStart(e, task._id)}
          onClick={() => setActiveTaskId(task._id)}
          className="bg-white dark:bg-zinc-800/90 border border-slate-200 dark:border-zinc-700/80 hover:border-purple-400 dark:hover:border-purple-500 rounded-xl px-2.5 py-2 shadow-2xs hover:shadow-xs transition cursor-pointer group flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={(e) => copyTicketKey(task, e)}
              title="Click to copy Ticket Key"
              className="px-1.5 py-0.5 rounded font-mono font-bold text-[9px] bg-slate-100 dark:bg-zinc-700 text-slate-700 dark:text-zinc-300 hover:text-purple-600 dark:hover:text-purple-400 shrink-0 border border-slate-200 dark:border-zinc-600 cursor-pointer"
            >
              {task.ticketKey || 'TASK'}
            </button>

            {renderIssueTypeBadge(task.issueType)}

            <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {task.title}
            </span>

            {(task.blockedBy || []).length > 0 && (
              <ShieldAlert size={11} className="text-rose-500 shrink-0" title="Blocked" />
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {task.storyPoints !== null && task.storyPoints !== undefined && (
              <span className="text-[9px] font-extrabold px-1 rounded bg-slate-100 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300">
                {task.storyPoints}pt
              </span>
            )}
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                task.priority === 'urgent'
                  ? 'bg-rose-500'
                  : task.priority === 'high'
                  ? 'bg-amber-500'
                  : task.priority === 'low'
                  ? 'bg-slate-400'
                  : 'bg-indigo-500'
              }`}
              title={`Priority: ${task.priority || 'medium'}`}
            />
            {task.assignedTo?.email ? (
              <div
                className="w-5 h-5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold text-[9px] shrink-0"
                title={task.assignedTo.name || task.assignedTo.email}
              >
                {(task.assignedTo.name || task.assignedTo.email).slice(0, 1).toUpperCase()}
              </div>
            ) : (
              <div className="w-5 h-5 rounded-full bg-slate-100 dark:bg-zinc-700 text-slate-400 flex items-center justify-center text-[9px] shrink-0">
                👤
              </div>
            )}
          </div>
        </div>
      );
    }

    // Comfortable Card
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
          {/* Top row: Ticket ID, Issue Type, Priority, Story Points, & Navigation */}
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <button
                type="button"
                onClick={(e) => copyTicketKey(task, e)}
                title="Click to copy Ticket Key"
                className="px-1.5 py-0.5 rounded font-mono font-bold text-[9px] bg-slate-100 dark:bg-zinc-700/80 text-slate-700 dark:text-zinc-300 hover:text-purple-600 dark:hover:text-purple-400 shrink-0 border border-slate-200 dark:border-zinc-600 cursor-pointer"
              >
                {task.ticketKey || 'TASK'}
              </button>

              {renderIssueTypeBadge(task.issueType)}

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

              {task.storyPoints !== null && task.storyPoints !== undefined && (
                <span
                  className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-700 text-slate-700 dark:text-zinc-300 border border-slate-200/80 dark:border-zinc-600"
                  title={`Estimation: ${task.storyPoints} Story Points`}
                >
                  {task.storyPoints} pts
                </span>
              )}

              {(task.blockedBy || []).length > 0 && (
                <span
                  className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-900 flex items-center gap-1"
                  title={`Blocked by: ${(task.blockedBy || []).map((b) => b.ticketKey || b.title).join(', ')}`}
                >
                  <ShieldAlert size={10} className="text-rose-500" />
                  <span>Blocked</span>
                </span>
              )}

              {(task.labels || []).slice(0, 2).map((lbl, idx) => (
                <span
                  key={idx}
                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border ${
                    LABEL_COLOR_CLASSES[lbl.color] || LABEL_COLOR_CLASSES.indigo
                  }`}
                >
                  #{lbl.name}
                </span>
              ))}
              {(task.labels || []).length > 2 && (
                <span className="text-[9px] font-bold text-slate-400">
                  +{task.labels.length - 2}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition shrink-0" onClick={(e) => e.stopPropagation()}>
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

          <div className="flex items-center justify-between gap-1.5 pt-0.5 flex-wrap">
            {dueDateInfo ? (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  navigate('/team/calendar');
                }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] border cursor-pointer hover:opacity-85 transition ${dueDateInfo.color}`}
                title="View deadline on Team Calendar"
              >
                {dueDateInfo.isOverdue ? (
                  <AlertTriangle size={11} className="shrink-0 text-rose-600 dark:text-rose-400" />
                ) : (
                  <CalendarIcon size={11} className="shrink-0" />
                )}
                <span>{dueDateInfo.text}</span>
              </div>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                sounds.playClick();
                navigate(
                  `/focus?taskId=${task._id}&taskTitle=${encodeURIComponent(
                    task.title
                  )}&teamId=${activeTeamId}`
                );
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 transition shadow-2xs ml-auto"
              title="Launch Focus Timer session for this task"
            >
              <Zap size={10} className="text-amber-500 fill-amber-500" />
              <span>{task.timeSpentMinutes > 0 ? `${task.timeSpentMinutes}m` : 'Focus'}</span>
            </button>
          </div>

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

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-zinc-700/60 text-[11px] text-slate-400">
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
              {(task.linkedNotes || []).length > 0 && (
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/notes?id=${task.linkedNotes[0].noteId}`);
                  }}
                  className="flex items-center gap-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  title={`Linked Living Spec: ${task.linkedNotes[0].title}`}
                >
                  <FileText size={11} />
                  <span>{task.linkedNotes.length === 1 ? 'Spec' : `${task.linkedNotes.length} specs`}</span>
                </span>
              )}

              {(task.attachments || []).length > 0 && (
                <span className="flex items-center gap-0.5 text-[10px] font-bold text-slate-500 dark:text-zinc-400" title={`${task.attachments.length} attachments`}>
                  <Paperclip size={11} />
                  <span>{task.attachments.length}</span>
                </span>
              )}

              {(task.comments || []).length > 0 && (
                <span className="flex items-center gap-0.5 text-[10px] font-bold text-slate-500 dark:text-zinc-400" title={`${task.comments.length} comments`}>
                  <MessageSquare size={11} />
                  <span>{task.comments.length}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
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
    <div className="w-full space-y-3.5 pb-10">
      {/* 1. COMPACT UNIFIED COMMAND & NAVIGATION BAR */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-2.5 sm:p-3 shadow-2xs space-y-2.5 w-full">
        {/* ROW 1: Sprint Pulse + View Switcher + Search + Primary Actions */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 w-full">
          {/* Left: Sprint Pill & View Modes */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 shrink-0">
            {/* Active Sprint Badge */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200/80 dark:border-purple-900/60 text-xs shrink-0 font-bold">
              <Zap size={14} className="text-purple-600 fill-purple-600" />
              <span className="font-extrabold text-slate-900 dark:text-white">Sprint 1</span>
              <span className="px-2 py-0.5 rounded-full font-extrabold text-[10px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                {sprintMetrics.progressPct}%
              </span>
              {sprintMetrics.totalPoints > 0 && (
                <span className="text-xs font-mono font-bold text-purple-600 dark:text-purple-400 hidden sm:inline">
                  {sprintMetrics.completedPoints}/{sprintMetrics.totalPoints} pts
                </span>
              )}
            </div>

            {/* View Switcher: Board | Timeline | List | Backlog | Milestones */}
            <div className="flex items-center p-1 bg-slate-100 dark:bg-zinc-800/90 rounded-xl border border-slate-200/70 dark:border-zinc-700/60 shrink-0">
              <button
                type="button"
                onClick={() => handleSetViewMode('board')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  viewMode === 'board'
                    ? 'bg-white dark:bg-zinc-700 text-purple-700 dark:text-purple-300 shadow-2xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Kanban Board View"
              >
                <LayoutGrid size={14} />
                <span>Board</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetViewMode('timeline')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  viewMode === 'timeline'
                    ? 'bg-white dark:bg-zinc-700 text-purple-700 dark:text-purple-300 shadow-2xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Timeline / Gantt View"
              >
                <CalendarRange size={14} />
                <span>Timeline</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetViewMode('list')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-zinc-700 text-purple-700 dark:text-purple-300 shadow-2xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Linear List View"
              >
                <ListIcon size={14} />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetViewMode('backlog')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  viewMode === 'backlog'
                    ? 'bg-white dark:bg-zinc-700 text-purple-700 dark:text-purple-300 shadow-2xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Agile Product Backlog & Sprints"
              >
                <Layers size={14} />
                <span>Backlog</span>
                {backlogTasks.length > 0 && (
                  <span className="w-4 h-4 rounded-full bg-purple-600 text-white text-[9px] flex items-center justify-center font-bold">
                    {backlogTasks.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleSetViewMode('milestones')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  viewMode === 'milestones'
                    ? 'bg-white dark:bg-zinc-700 text-purple-700 dark:text-purple-300 shadow-2xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Project Milestones & Release Roadmaps"
              >
                <Target size={14} />
                <span>Milestones</span>
                {milestones.length > 0 && (
                  <span className="w-4 h-4 rounded-full bg-indigo-600 text-white text-[9px] flex items-center justify-center font-bold">
                    {milestones.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Right: Search & Action Controls */}
          <div className="flex items-center gap-2 justify-between sm:justify-end flex-wrap sm:flex-nowrap">
            {/* Search */}
            <div className="relative group flex-1 sm:flex-initial">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-purple-600" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter tasks..."
                className="w-full sm:w-36 md:w-44 xl:w-48 h-9 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl pl-9 pr-7 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:border-purple-500 transition-all font-medium"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            {/* Templates Trigger */}
            <button
              type="button"
              onClick={() => setShowTemplatesModal(true)}
              className="h-9 px-3.5 bg-slate-50 hover:bg-slate-100 dark:bg-zinc-800/70 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-700/80 rounded-xl text-xs font-bold text-slate-700 dark:text-zinc-300 transition flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap shadow-2xs"
              title="Use Pre-built Project & Task Templates"
            >
              <Sparkles size={14} className="text-amber-500" />
              <span>Templates</span>
            </button>

            {/* Export Trigger */}
            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              className="h-9 px-3.5 bg-slate-50 hover:bg-slate-100 dark:bg-zinc-800/70 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-700/80 rounded-xl text-xs font-bold text-slate-700 dark:text-zinc-300 transition flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap shadow-2xs"
              title="Export Sprint Retrospective & Timesheets"
            >
              <Download size={14} className="text-indigo-500" />
              <span>Export</span>
            </button>

            {/* Add Task Primary Button */}
            <button
              type="button"
              onClick={() => {
                setNewStatus('todo');
                setShowCreateModal(true);
              }}
              className="h-9 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 active:bg-purple-700 text-white font-bold text-xs shadow-xs hover:shadow-purple-500/20 transition flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
            >
              <Plus size={15} />
              <span>New Task</span>
            </button>
          </div>
        </div>

        {/* ROW 2: Quick Filter Pills + Filter Dropdowns + Density & Swimlanes */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100 dark:border-zinc-800/60 w-full">
          {/* Quick Filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 text-xs min-w-0">
            {[
              { id: 'all', label: 'All', count: quickFilterCounts.all },
              { id: 'my', label: 'My Issues', count: quickFilterCounts.my },
              { id: 'bugs', label: 'Bugs', count: quickFilterCounts.bugs },
              { id: 'features', label: 'Features', count: quickFilterCounts.features },
              { id: 'epics', label: 'Epics', count: quickFilterCounts.epics },
              { id: 'blocked', label: 'Blocked', count: quickFilterCounts.blocked },
              { id: 'urgent', label: 'Urgent', count: quickFilterCounts.urgent },
            ].map((f) => {
              const isActive = quickFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setQuickFilter(f.id);
                  }}
                  className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition shrink-0 cursor-pointer text-xs ${
                    isActive
                      ? 'bg-purple-600 text-white shadow-2xs'
                      : 'bg-slate-100 hover:bg-slate-200/70 dark:bg-zinc-800/60 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                  }`}
                >
                  <span>{f.label}</span>
                  <span
                    className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
                      isActive
                        ? 'bg-purple-700 text-white'
                        : 'bg-slate-200/80 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300'
                    }`}
                  >
                    {f.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Filters, Density & Swimlanes */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Member Filter */}
            <select
              value={selectedMemberFilter}
              onChange={(e) => setSelectedMemberFilter(e.target.value)}
              className="h-9 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl px-3 text-xs font-semibold text-slate-700 dark:text-zinc-300 outline-none cursor-pointer max-w-[140px] truncate shadow-2xs"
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

            {/* Priority Filter */}
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-9 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl px-3 text-xs font-semibold text-slate-700 dark:text-zinc-300 outline-none cursor-pointer max-w-[130px] truncate shadow-2xs"
            >
              <option value="all">Priority: All</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            {/* Label Filter */}
            {allLabels.length > 0 && (
              <select
                value={labelFilter}
                onChange={(e) => setLabelFilter(e.target.value)}
                className="h-9 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl px-3 text-xs font-semibold text-slate-700 dark:text-zinc-300 outline-none cursor-pointer max-w-[120px] truncate shadow-2xs"
              >
                <option value="all">Tag: All</option>
                {allLabels.map((lbl) => (
                  <option key={lbl} value={lbl}>
                    #{lbl}
                  </option>
                ))}
              </select>
            )}

            {/* Card Density Toggle (In Row 2 with view options) */}
            {viewMode === 'board' && (
              <button
                type="button"
                onClick={toggleCardDensity}
                className="h-9 px-3 bg-slate-50 hover:bg-slate-100 dark:bg-zinc-800/70 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-700/80 rounded-xl text-xs font-bold text-slate-700 dark:text-zinc-300 transition flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap shadow-2xs"
                title={`Toggle Card Density: Currently ${cardDensity === 'comfortable' ? 'Comfortable' : 'Compact'}`}
              >
                <AlignJustify size={14} className={cardDensity === 'compact' ? 'rotate-90 text-purple-600 dark:text-purple-400' : ''} />
                <span className="capitalize">{cardDensity}</span>
              </button>
            )}

            {/* Swimlanes (Board view only) */}
            {viewMode === 'board' && (
              <select
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value)}
                className="h-9 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl px-3 text-xs font-semibold text-slate-700 dark:text-zinc-300 outline-none cursor-pointer max-w-[140px] truncate shadow-2xs"
                title="Group by Swimlanes"
              >
                <option value="none">Swimlanes: None</option>
                <option value="assignee">By Assignee</option>
                <option value="priority">By Priority</option>
                <option value="issueType">By Issue Type</option>
              </select>
            )}

            {/* Custom Stage Trigger Button */}
            {viewMode === 'board' && (
              <button
                type="button"
                onClick={() => setShowAddColumnModal(true)}
                className="h-9 px-3 rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 hover:border-purple-500 text-slate-600 dark:text-zinc-400 hover:text-purple-600 dark:hover:text-purple-400 text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shrink-0"
                title="Add Custom Board Stage / Column"
              >
                <Plus size={13} />
                <span>Stage</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3A. DEDICATED KANBAN BOARD (COLUMNS / SWIMLANES) */}
      {viewMode === 'board' && (
        groupBy === 'none' ? (
          <div
            className={`gap-4 xl:gap-5 items-start ${
              boardColumns.length === 1
                ? 'grid grid-cols-1 max-w-xl mx-auto'
                : boardColumns.length === 2
                ? 'grid grid-cols-1 md:grid-cols-2'
                : boardColumns.length === 3
                ? 'grid grid-cols-1 md:grid-cols-3'
                : boardColumns.length === 4
                ? 'flex overflow-x-auto xl:grid xl:grid-cols-4 pb-4'
                : 'flex overflow-x-auto 2xl:grid 2xl:grid-cols-5 pb-4'
            }`}
          >
            {boardColumns.map((col) => {
              const colTasks = filteredTasks.filter((t) => t.status === col.id);
              const colPoints = colTasks.reduce((sum, t) => sum + (Number(t.storyPoints) || 0), 0);

              return (
                <div
                  key={col.id}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, col.id)}
                  className="min-w-[270px] sm:min-w-[290px] xl:min-w-0 flex-1 bg-slate-100/70 dark:bg-zinc-900/50 border border-slate-200/80 dark:border-zinc-800/80 rounded-2xl p-3 sm:p-3.5 space-y-3 min-h-[calc(100vh-210px)] flex flex-col transition-colors shadow-2xs hover:border-slate-300 dark:hover:border-zinc-700/80"
                >
                  {/* Column Header */}
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-zinc-800 px-1 gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${col.dotColor}`} />
                      <span className="font-extrabold text-xs text-slate-800 dark:text-zinc-200 uppercase tracking-wider whitespace-nowrap">
                        {col.title}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 shrink-0">
                        {colTasks.length}
                      </span>
                      {col.id === 'in_progress' && (
                        <span
                          className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0 ${
                            colTasks.length > 5
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 ring-1 ring-rose-400'
                              : 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300'
                          }`}
                          title={`Work In Progress limit: ${colTasks.length}/5`}
                        >
                          WIP {colTasks.length}/5
                        </span>
                      )}
                      {colPoints > 0 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800/40 whitespace-nowrap shrink-0">
                          {colPoints} pts
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setNewStatus(col.id);
                        setShowCreateModal(true);
                      }}
                      className="p-1 rounded-lg text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-white dark:hover:bg-zinc-800 transition shrink-0"
                      title={`Add task to ${col.title}`}
                    >
                      <Plus size={15} />
                    </button>
                  </div>

                  {/* Column Task Cards */}
                  <div className="space-y-3 flex-1 overflow-y-auto">
                    {loading && tasks.length === 0 ? (
                      <div className="space-y-3 animate-pulse">
                        <div className="h-28 bg-white/70 dark:bg-zinc-800/60 rounded-2xl border border-slate-200/60 dark:border-zinc-700/50 p-3 space-y-2">
                          <div className="h-3 w-16 bg-slate-200 dark:bg-zinc-700 rounded" />
                          <div className="h-4 w-3/4 bg-slate-200 dark:bg-zinc-700 rounded" />
                          <div className="h-3 w-1/2 bg-slate-100 dark:bg-zinc-800 rounded" />
                        </div>
                        <div className="h-24 bg-white/50 dark:bg-zinc-800/40 rounded-2xl border border-slate-200/50 dark:border-zinc-700/40 p-3 space-y-2">
                          <div className="h-3 w-12 bg-slate-200 dark:bg-zinc-700 rounded" />
                          <div className="h-4 w-2/3 bg-slate-200 dark:bg-zinc-700 rounded" />
                        </div>
                      </div>
                    ) : (
                      colTasks.map((task) => renderTaskCard(task, col))
                    )}

                    {!loading && colTasks.length === 0 && (
                      <div className="h-36 flex flex-col items-center justify-center border-2 border-dashed border-slate-200/90 dark:border-zinc-800/90 rounded-2xl text-center p-4 transition-colors hover:border-purple-300 dark:hover:border-zinc-700">
                        <p className="text-xs font-semibold text-slate-400 dark:text-zinc-500">No tasks in {col.title}</p>
                        <button
                          type="button"
                          onClick={() => {
                            setNewStatus(col.id);
                            setShowCreateModal(true);
                          }}
                          className="mt-1.5 px-3 py-1 rounded-lg bg-slate-200/60 dark:bg-zinc-800 hover:bg-purple-50 dark:hover:bg-purple-950/50 text-slate-700 dark:text-zinc-300 hover:text-purple-600 dark:hover:text-purple-400 text-xs font-bold transition cursor-pointer flex items-center gap-1"
                        >
                          <Plus size={12} />
                          <span>Add task</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* SWIMLANES VIEW */
          <div className="space-y-4">
            {(swimlaneGroups || []).map((group) => {
              const isCollapsed = Boolean(collapsedSwimlanes[group.id]);
              const groupTasks = group.tasks || [];
              const groupPoints = groupTasks.reduce((sum, t) => sum + (Number(t.storyPoints) || 0), 0);

              return (
                <div
                  key={group.id}
                  className="bg-slate-50/60 dark:bg-zinc-900/50 border border-slate-200/80 dark:border-zinc-800 rounded-3xl p-3.5 space-y-3 shadow-2xs"
                >
                  {/* Swimlane Header */}
                  <div
                    onClick={() => toggleSwimlane(group.id)}
                    className="flex items-center justify-between p-2 rounded-2xl hover:bg-slate-100 dark:hover:bg-zinc-800/80 cursor-pointer transition select-none"
                  >
                    <div className="flex items-center gap-2.5">
                      <ChevronDown
                        size={14}
                        className={`text-slate-400 transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
                      />
                      {group.avatar && (
                        <div className="w-6 h-6 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 text-xs font-bold flex items-center justify-center">
                          {group.avatar}
                        </div>
                      )}
                      {group.icon && <span className="text-sm">{group.icon}</span>}
                      <span className="font-extrabold text-xs text-slate-900 dark:text-white">
                        {group.title}
                      </span>
                      {group.subtitle && (
                        <span className="text-[10px] text-slate-400 hidden sm:inline">
                          ({group.subtitle})
                        </span>
                      )}
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400">
                        {groupTasks.length} {groupTasks.length === 1 ? 'task' : 'tasks'}
                      </span>
                      {groupPoints > 0 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300">
                          {groupPoints} pts
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Columns within Swimlane */}
                  {!isCollapsed && (
                    <div
                      className={`gap-3 items-start ${
                        boardColumns.length === 1
                          ? 'grid grid-cols-1'
                          : boardColumns.length === 2
                          ? 'grid grid-cols-1 md:grid-cols-2'
                          : boardColumns.length === 3
                          ? 'grid grid-cols-1 md:grid-cols-3'
                          : boardColumns.length === 4
                          ? 'flex overflow-x-auto xl:grid xl:grid-cols-4 pb-2'
                          : 'flex overflow-x-auto 2xl:grid 2xl:grid-cols-5 pb-2'
                      }`}
                    >
                      {boardColumns.map((col) => {
                        const colTasks = groupTasks.filter((t) => t.status === col.id);
                        return (
                          <div
                            key={col.id}
                            onDragOver={handleDragOver}
                            onDrop={(e) => handleDrop(e, col.id)}
                            className="min-w-[260px] sm:min-w-[280px] xl:min-w-0 flex-1 bg-white/80 dark:bg-zinc-900/80 border border-slate-200/70 dark:border-zinc-800 rounded-2xl p-2.5 space-y-2.5 min-h-[120px] flex flex-col"
                          >
                            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-zinc-400 pb-1 border-b border-slate-100 dark:border-zinc-800">
                              <span className="flex items-center gap-1.5">
                                <span className={`w-2.5 h-2.5 rounded-full ${col.dotColor}`} />
                                <span>{col.title}</span>
                              </span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-zinc-800">
                                {colTasks.length}
                              </span>
                            </div>
                            <div className="space-y-2 flex-1">
                              {colTasks.map((task) => renderTaskCard(task, col))}
                              {colTasks.length === 0 && (
                                <div className="h-14 flex items-center justify-center text-[10px] font-semibold text-slate-300 dark:text-zinc-600 border border-dashed border-slate-200 dark:border-zinc-800 rounded-xl">
                                  Empty
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {/* 3B. DEDICATED TIMELINE / GANTT VIEW */}
      {viewMode === 'timeline' && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-sm overflow-hidden flex flex-col space-y-3 p-4">
          {/* Timeline Navigation Header */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-zinc-800">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
                <CalendarRange size={16} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                    {timelineDays[0]?.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} –{' '}
                    {timelineDays[timelineDays.length - 1]?.toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </h3>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300">
                    14-Day Sprint Window
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                  Interactive Gantt chart: horizontal duration bars from creation to deadline
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 self-end sm:self-auto">
              <button
                type="button"
                onClick={() => setTimelineOffsetDays((prev) => prev - 7)}
                className="h-8 px-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-bold transition flex items-center gap-1"
                title="Shift 7 days earlier"
              >
                <ChevronLeft size={14} />
                <span>Prev 7d</span>
              </button>
              <button
                type="button"
                onClick={() => setTimelineOffsetDays(0)}
                className={`h-8 px-3 rounded-xl border text-xs font-bold transition ${
                  timelineOffsetDays === 0
                    ? 'bg-purple-50 dark:bg-purple-950/60 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300'
                    : 'border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                }`}
                title="Reset to today"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setTimelineOffsetDays((prev) => prev + 7)}
                className="h-8 px-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-bold transition flex items-center gap-1"
                title="Shift 7 days later"
              >
                <span>Next 7d</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          {/* Timeline Grid */}
          <div className="overflow-x-auto min-w-full">
            <div className="min-w-[900px] flex flex-col">
              {/* Day Headers Row */}
              <div className="flex items-center border-b border-slate-200 dark:border-zinc-800 pb-2">
                <div className="w-72 shrink-0 px-3 font-extrabold text-[11px] uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Task & Assignee
                </div>
                <div className="flex-1 flex items-center">
                  {timelineDays.map((d, idx) => {
                    const isToday = d.getTime() === todayMidnight;
                    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                    return (
                      <div
                        key={idx}
                        className={`flex-1 text-center py-1 px-0.5 border-l border-slate-100 dark:border-zinc-800/80 ${
                          isWeekend ? 'bg-slate-50/50 dark:bg-zinc-800/20' : ''
                        }`}
                      >
                        <span className="block text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase">
                          {d.toLocaleDateString(undefined, { weekday: 'narrow' })}
                        </span>
                        <span
                          className={`inline-block text-xs font-extrabold px-1.5 py-0.5 rounded-lg ${
                            isToday
                              ? 'bg-purple-600 text-white shadow-xs'
                              : 'text-slate-700 dark:text-zinc-300'
                          }`}
                        >
                          {d.getDate()}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Task Rows */}
              <div className="divide-y divide-slate-100 dark:divide-zinc-800/60 relative">
                {/* Vertical "Today" Marker Line across all rows */}
                {todayPct !== null && (
                  <div
                    style={{ left: `calc(18rem + ${todayPct * 0.01} * (100% - 18rem))` }}
                    className="absolute top-0 bottom-0 w-0.5 bg-purple-500/70 dark:bg-purple-400/70 z-10 pointer-events-none"
                  >
                    <span className="absolute -top-3 -translate-x-1/2 px-1 py-0.2 rounded text-[8px] font-black uppercase bg-purple-600 text-white shadow-2xs">
                      Today
                    </span>
                  </div>
                )}

                {filteredTasks.length === 0 ? (
                  <div className="py-16 text-center text-xs text-slate-400 dark:text-zinc-500 space-y-1">
                    <p className="font-bold text-slate-600 dark:text-zinc-300">No tasks match your filters</p>
                    <p className="text-[11px]">Add a new task or adjust your search and assignee filters.</p>
                  </div>
                ) : (
                  filteredTasks.map((task) => {
                    const metrics = getTaskTimelineMetrics(task);
                    const isDone = task.status === 'done';

                    return (
                      <div
                        key={task._id}
                        className="flex items-center min-h-[46px] hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition group"
                      >
                        {/* Left Info Column */}
                        <div
                          onClick={() => setActiveTaskId(task._id)}
                          className="w-80 shrink-0 px-3 py-1 flex items-center justify-between gap-2 cursor-pointer border-r border-slate-100 dark:border-zinc-800/80"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            {/* Ticket Key */}
                            <button
                              type="button"
                              onClick={(e) => copyTicketKey(task, e)}
                              title="Copy Ticket ID"
                              className="px-1 py-0.2 rounded font-mono font-bold text-[9px] bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 hover:text-purple-600 dark:hover:text-purple-400 shrink-0 border border-slate-200 dark:border-zinc-700 cursor-pointer"
                            >
                              {task.ticketKey || 'TASK'}
                            </button>
                            {renderIssueTypeBadge(task.issueType)}
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                task.status === 'done'
                                  ? 'bg-emerald-500'
                                  : task.status === 'in_progress'
                                  ? 'bg-purple-500'
                                  : task.status === 'review'
                                  ? 'bg-amber-500'
                                  : 'bg-slate-400'
                              }`}
                            />
                            <span
                              className={`text-xs font-bold truncate ${
                                isDone
                                  ? 'line-through text-slate-400 dark:text-zinc-500'
                                  : 'text-slate-800 dark:text-zinc-200 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition'
                              }`}
                            >
                              {task.title}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {task.storyPoints !== null && task.storyPoints !== undefined && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400">
                                {task.storyPoints}p
                              </span>
                            )}
                            {task.assignedTo?.email && (
                              <div
                                className="w-5 h-5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold text-[9px]"
                                title={`Assigned to: ${task.assignedTo.name || task.assignedTo.email}`}
                              >
                                {(task.assignedTo.name || task.assignedTo.email).slice(0, 1).toUpperCase()}
                              </div>
                            )}
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                                task.priority === 'urgent'
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                  : task.priority === 'high'
                                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                  : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                              }`}
                            >
                              {task.priority || 'med'}
                            </span>
                          </div>
                        </div>

                        {/* Right Timeline Duration Track */}
                        <div className="flex-1 relative h-9 flex items-center px-1">
                          {/* Grid Column Backgrounds */}
                          <div className="absolute inset-0 flex pointer-events-none">
                            {timelineDays.map((d, i) => (
                              <div
                                key={i}
                                className="flex-1 border-l border-slate-100/80 dark:border-zinc-800/40 h-full"
                              />
                            ))}
                          </div>

                          {/* Gantt Bar */}
                          {metrics ? (
                            <div
                              onClick={() => setActiveTaskId(task._id)}
                              style={{
                                left: `${metrics.left}%`,
                                width: `${metrics.width}%`,
                              }}
                              className={`absolute h-7 rounded-xl px-2.5 flex items-center justify-between text-xs font-bold shadow-sm cursor-pointer transition hover:brightness-110 hover:scale-[1.01] z-20 ${getTimelineBarColor(
                                task.status
                              )} ${metrics.isOverdue ? 'ring-2 ring-rose-500 ring-offset-1 dark:ring-offset-zinc-900' : ''}`}
                              title={`${task.title} • Status: ${task.status} • Due: ${
                                task.deadline ? new Date(task.deadline).toLocaleDateString() : 'No deadline'
                              } (Click to open)`}
                            >
                              <span className="truncate text-[11px] leading-tight font-extrabold flex items-center gap-1.5 min-w-0">
                                {isDone && <Check size={11} strokeWidth={3} className="shrink-0" />}
                                <span className="truncate">{task.title}</span>
                              </span>
                              {metrics.isOverdue && (
                                <span className="shrink-0 text-[9px] font-black uppercase px-1 rounded bg-rose-500 text-white ml-1">
                                  Overdue
                                </span>
                              )}
                            </div>
                          ) : (
                            <div
                              onClick={() => setActiveTaskId(task._id)}
                              className="text-[10px] text-slate-400 dark:text-zinc-500 italic pl-3 cursor-pointer hover:underline"
                            >
                              Outside current 14d window •{' '}
                              {task.deadline ? `Due ${new Date(task.deadline).toLocaleDateString()}` : 'No date'}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3C. LINEAR-STYLE LIST VIEW */}
      {viewMode === 'list' && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-sm overflow-hidden flex flex-col divide-y divide-slate-100 dark:divide-zinc-800">
          {/* Table Header */}
          <div className="px-4 py-3 bg-slate-50/70 dark:bg-zinc-800/40 flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            <div className="flex items-center gap-4 flex-1">
              <span className="w-28">Status</span>
              <span className="flex-1">Task Title</span>
            </div>
            <div className="flex items-center gap-6 shrink-0">
              <span className="w-24">Assignee</span>
              <span className="w-20">Priority</span>
              <span className="w-24">Due Date</span>
              <span className="w-20 text-right">Subtasks</span>
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400 dark:text-zinc-500 space-y-1">
              <p className="font-bold text-slate-600 dark:text-zinc-300">No tasks match your filters</p>
              <p className="text-[11px]">Add a new task or adjust your search and filters.</p>
            </div>
          ) : (
            filteredTasks.map((task) => {
              const isDone = task.status === 'done';
              const subtasks = task.subtasks || [];
              const completedSubtasks = subtasks.filter((s) => s.completed).length;

              return (
                <div
                  key={task._id}
                  onClick={() => setActiveTaskId(task._id)}
                  className="px-4 py-3 flex items-center justify-between hover:bg-slate-50/80 dark:hover:bg-zinc-800/50 transition cursor-pointer group"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0 pr-4">
                    {/* Status Badge */}
                    <span
                      className={`w-28 shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold ${
                        task.status === 'done'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : task.status === 'in_progress'
                          ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                          : task.status === 'review'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          task.status === 'done'
                            ? 'bg-emerald-500'
                            : task.status === 'in_progress'
                            ? 'bg-purple-500'
                            : task.status === 'review'
                            ? 'bg-amber-500'
                            : 'bg-slate-400'
                        }`}
                      />
                      <span>{(task.status || 'todo').replace('_', ' ').toUpperCase()}</span>
                    </span>

                    {/* Ticket ID */}
                    <button
                      type="button"
                      onClick={(e) => copyTicketKey(task, e)}
                      title="Copy Ticket ID"
                      className="px-1.5 py-0.5 rounded font-mono font-bold text-[10px] bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 hover:text-purple-600 dark:hover:text-purple-400 shrink-0 border border-slate-200 dark:border-zinc-700 cursor-pointer"
                    >
                      {task.ticketKey || 'TASK'}
                    </button>

                    {/* Issue Type */}
                    {renderIssueTypeBadge(task.issueType)}

                    {/* Story Points */}
                    {task.storyPoints !== null && task.storyPoints !== undefined && (
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 shrink-0 border border-slate-200/80 dark:border-zinc-700">
                        {task.storyPoints}p
                      </span>
                    )}

                    {/* Title & Tags */}
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-bold truncate ${
                          isDone
                            ? 'line-through text-slate-400 dark:text-zinc-500'
                            : 'text-slate-800 dark:text-zinc-200 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition'
                        }`}
                      >
                        {task.title}
                      </p>
                      {(task.labels || []).length > 0 && (
                        <div className="flex items-center gap-1 mt-0.5">
                          {task.labels.map((lbl, idx) => (
                            <span
                              key={idx}
                              className="text-[9px] font-extrabold px-1.5 py-0.2 rounded-md bg-purple-50 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300"
                            >
                              #{lbl.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-6 shrink-0 text-xs">
                    {/* Assignee */}
                    <div className="w-24 truncate text-slate-600 dark:text-zinc-300 font-semibold text-[11px] flex items-center gap-1.5">
                      {task.assignedTo?.email ? (
                        <>
                          <div className="w-5 h-5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold text-[9px] shrink-0">
                            {(task.assignedTo.name || task.assignedTo.email).slice(0, 1).toUpperCase()}
                          </div>
                          <span className="truncate">
                            {task.assignedTo.name || task.assignedTo.email.split('@')[0]}
                          </span>
                        </>
                      ) : (
                        <span className="text-slate-400 italic">Unassigned</span>
                      )}
                    </div>

                    {/* Priority */}
                    <span
                      className={`w-20 text-center px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase ${
                        task.priority === 'urgent'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                          : task.priority === 'high'
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      {task.priority || 'medium'}
                    </span>

                    {/* Due Date */}
                    <div className="w-24 text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                      {task.deadline ? (
                        new Date(task.deadline).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })
                      ) : (
                        <span className="text-slate-300 dark:text-zinc-600">—</span>
                      )}
                    </div>

                    {/* Subtasks Progress */}
                    <div className="w-20 text-right text-[11px] font-bold text-slate-500 dark:text-zinc-400">
                      {subtasks.length > 0 ? `${completedSubtasks}/${subtasks.length}` : '—'}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 3D. AGILE PRODUCT BACKLOG & SPRINT SCOPE VIEW */}
      {viewMode === 'backlog' && (
        <div className="space-y-6 animate-in fade-in duration-150">
          {/* Active Sprint Section */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center font-bold text-xs shadow-2xs">
                  <Zap size={15} />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Active Sprint</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold">
                      {activeSprintTasks.length} tasks • {activeSprintTasks.reduce((s, t) => s + (Number(t.storyPoints) || 0), 0)} pts
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Committed tasks currently in active development.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setNewStatus('todo');
                  setNewSprintStatus('active');
                  setShowCreateModal(true);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={13} />
                <span>Add to Sprint</span>
              </button>
            </div>

            {activeSprintTasks.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 dark:text-zinc-500 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl">
                No tasks in current sprint. Move items from the backlog below or click "Add to Sprint".
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-zinc-800/80 border border-slate-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden">
                {activeSprintTasks.map((task) => (
                  <div
                    key={task._id}
                    onClick={() => setActiveTaskId(task._id)}
                    className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-zinc-800/50 transition cursor-pointer"
                  >
                    {/* Left: Ticket ID, Issue Type, Title */}
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={(e) => copyTicketKey(task, e)}
                        title="Copy Ticket ID"
                        className="px-1.5 py-0.5 rounded font-mono font-bold text-[10px] bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 hover:text-purple-600 dark:hover:text-purple-400 shrink-0 border border-slate-200 dark:border-zinc-700 cursor-pointer"
                      >
                        {task.ticketKey || 'TASK'}
                      </button>
                      {renderIssueTypeBadge(task.issueType)}
                      <span className="text-xs font-bold truncate text-slate-900 dark:text-white">
                        {task.title}
                      </span>
                      {task.priority && (
                        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded shrink-0 ${
                          task.priority === 'urgent' ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' :
                          task.priority === 'high' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' :
                          'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300'
                        }`}>
                          {task.priority}
                        </span>
                      )}
                    </div>

                    {/* Right: Points & Move to Backlog */}
                    <div className="flex items-center gap-3 shrink-0">
                      {task.storyPoints !== null && task.storyPoints !== undefined && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700">
                          {task.storyPoints} pts
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveToSprint(task._id, 'backlog');
                        }}
                        className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 font-bold text-xs transition border border-slate-200 dark:border-zinc-700 cursor-pointer"
                        title="Send back to Product Backlog"
                      >
                        To Backlog
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Product Backlog Section */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center font-bold text-xs">
                  <Layers size={15} />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Product Backlog</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-bold">
                      {backlogTasks.length} tasks • {backlogTasks.reduce((s, t) => s + (Number(t.storyPoints) || 0), 0)} pts
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Unscheduled work items and future product ideas.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setNewStatus('todo');
                  setNewSprintStatus('backlog');
                  setShowCreateModal(true);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer border border-slate-200 dark:border-zinc-700"
              >
                <Plus size={13} />
                <span>Add to Backlog</span>
              </button>
            </div>

            {backlogTasks.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 dark:text-zinc-500 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl">
                Backlog is empty. All tasks are currently in the active sprint!
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-zinc-800/80 border border-slate-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden">
                {backlogTasks.map((task) => (
                  <div
                    key={task._id}
                    onClick={() => setActiveTaskId(task._id)}
                    className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-zinc-800/50 transition cursor-pointer"
                  >
                    {/* Left */}
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={(e) => copyTicketKey(task, e)}
                        title="Copy Ticket ID"
                        className="px-1.5 py-0.5 rounded font-mono font-bold text-[10px] bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 hover:text-purple-600 dark:hover:text-purple-400 shrink-0 border border-slate-200 dark:border-zinc-700"
                      >
                        {task.ticketKey || 'TASK'}
                      </button>
                      {renderIssueTypeBadge(task.issueType)}
                      <span className="text-xs font-bold truncate text-slate-900 dark:text-white">
                        {task.title}
                      </span>
                      {task.priority && (
                        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded shrink-0 ${
                          task.priority === 'urgent' ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' :
                          task.priority === 'high' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' :
                          'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300'
                        }`}>
                          {task.priority}
                        </span>
                      )}
                    </div>

                    {/* Right: Points & Move to Sprint */}
                    <div className="flex items-center gap-3 shrink-0">
                      {task.storyPoints !== null && task.storyPoints !== undefined && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700">
                          {task.storyPoints} pts
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveToSprint(task._id, 'active');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                        title="Move to Active Sprint"
                      >
                        <span>Move to Sprint</span>
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3E. PROJECT MILESTONES & ROADMAP VIEW */}
      {viewMode === 'milestones' && (
        <div className="space-y-6 animate-fadeIn pb-12">
          {/* Milestone Header Banner */}
          <div className="p-6 rounded-3xl bg-gradient-to-br from-indigo-500/10 via-purple-500/5 to-transparent border border-indigo-500/20 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-purple-600 text-white shadow-md shadow-purple-500/20">
                  <Target size={20} />
                </div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  Project Milestones &amp; Releases
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Track deliverables, story point burn-down, release deadlines, and team velocity across delivery phases.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateMilestoneModal(true)}
              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition flex items-center gap-2 shadow-md shadow-purple-500/20 cursor-pointer shrink-0 self-start md:self-auto"
            >
              <Plus size={15} />
              <span>New Milestone</span>
            </button>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-xs">
              <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Total Milestones</span>
              <span className="text-2xl font-black text-slate-900 dark:text-white">{milestones.length}</span>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-xs">
              <span className="text-[10px] font-bold uppercase text-indigo-500 block mb-1">In Progress</span>
              <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
                {milestones.filter((m) => m.status === 'in_progress').length}
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-xs">
              <span className="text-[10px] font-bold uppercase text-amber-500 block mb-1">At Risk / Delayed</span>
              <span className="text-2xl font-black text-amber-600 dark:text-amber-400">
                {milestones.filter((m) => m.status === 'at_risk' || m.status === 'delayed').length}
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-xs">
              <span className="text-[10px] font-bold uppercase text-emerald-500 block mb-1">Completed</span>
              <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                {milestones.filter((m) => m.status === 'completed').length}
              </span>
            </div>
          </div>

          {/* Milestones Grid or Empty State */}
          {milestones.length === 0 ? (
            <div className="text-center py-16 px-4 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 mx-auto flex items-center justify-center">
                <Target size={28} />
              </div>
              <h3 className="text-base font-bold text-slate-800 dark:text-zinc-200">No project milestones yet</h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
                Group tasks into high-level milestones (e.g. &quot;v1.0 Beta&quot;, &quot;Mobile App MVP&quot;, &quot;Q1 Launch&quot;) to visualize delivery timelines and progress.
              </p>
              <button
                type="button"
                onClick={() => setShowCreateMilestoneModal(true)}
                className="mt-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Plus size={14} />
                <span>Create Your First Milestone</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {milestones.map((m) => {
                const targetDateObj = m.targetDate ? new Date(m.targetDate) : null;
                const now = new Date();
                const isOverdue = targetDateObj && targetDateObj < now && m.status !== 'completed';
                const daysLeft = targetDateObj
                  ? Math.ceil((targetDateObj.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
                  : null;

                const linkedTasks = tasks.filter((t) => t.milestone === m._id || t.milestoneTitle === m.title);
                const isExpanded = !!expandedMilestones[m._id];

                return (
                  <div
                    key={m._id}
                    className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:border-purple-300 dark:hover:border-purple-700 transition shadow-sm space-y-4"
                    style={{ borderTopWidth: '4px', borderTopColor: m.color || '#6366f1' }}
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-base font-bold text-slate-900 dark:text-white">
                            {m.title}
                          </h4>
                          <select
                            value={m.status || 'in_progress'}
                            onChange={(e) => handleUpdateMilestoneStatus(m._id, e.target.value)}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border cursor-pointer outline-none ${
                              m.status === 'completed'
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                                : m.status === 'at_risk'
                                ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800'
                                : m.status === 'delayed'
                                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                                : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800'
                            }`}
                          >
                            <option value="planning">Planning</option>
                            <option value="in_progress">In Progress</option>
                            <option value="at_risk">At Risk</option>
                            <option value="delayed">Delayed</option>
                            <option value="completed">Completed</option>
                          </select>
                        </div>
                        {m.description && (
                          <p className="text-xs text-slate-500 dark:text-zinc-400 line-clamp-2">
                            {m.description}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteMilestone(m._id)}
                        className="text-slate-400 hover:text-rose-500 transition p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                        title="Delete Milestone"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    {/* Target Date & Timeline Info */}
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400 pt-1 border-t border-slate-100 dark:border-zinc-800/60">
                      <div className="flex items-center gap-1.5 font-medium">
                        <CalendarIcon size={13} className="text-purple-600 dark:text-purple-400" />
                        <span>
                          Target: {targetDateObj ? targetDateObj.toLocaleDateString() : 'No date'}
                        </span>
                      </div>
                      <div>
                        {m.status === 'completed' ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                            <CheckCircle2 size={13} /> Completed
                          </span>
                        ) : isOverdue ? (
                          <span className="text-rose-600 dark:text-rose-400 font-bold">
                            Overdue ({Math.abs(daysLeft)}d ago)
                          </span>
                        ) : daysLeft !== null ? (
                          <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                            {daysLeft === 0 ? 'Due Today' : `${daysLeft} days left`}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {/* Progress Bar & Stats */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-700 dark:text-zinc-300">
                          {m.completedTasks ?? linkedTasks.filter((t) => t.status === 'done').length} / {m.totalTasks ?? linkedTasks.length} Tasks
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500 dark:text-zinc-400 text-[11px]">
                            {m.completedPoints ?? linkedTasks.filter((t) => t.status === 'done').reduce((acc, t) => acc + (t.storyPoints || 0), 0)} / {m.totalPoints ?? linkedTasks.reduce((acc, t) => acc + (t.storyPoints || 0), 0)} pts
                          </span>
                          <span className="font-extrabold text-purple-600 dark:text-purple-400">
                            {m.progressPct ?? (linkedTasks.length > 0 ? Math.round((linkedTasks.filter((t) => t.status === 'done').length / linkedTasks.length) * 100) : 0)}%
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${m.progressPct ?? (linkedTasks.length > 0 ? Math.round((linkedTasks.filter((t) => t.status === 'done').length / linkedTasks.length) * 100) : 0)}%`,
                            backgroundColor: m.color || '#6366f1',
                          }}
                        />
                      </div>
                    </div>

                    {/* Linked Tasks Accordion */}
                    <div className="pt-2 border-t border-slate-100 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedMilestones((prev) => ({ ...prev, [m._id]: !prev[m._id] }))
                        }
                        className="w-full flex items-center justify-between text-xs font-bold text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition py-1 cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          <ListIcon size={13} />
                          <span>Linked Issues ({linkedTasks.length})</span>
                        </span>
                        {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      </button>

                      {isExpanded && (
                        <div className="mt-2 space-y-1.5 max-h-48 overflow-y-auto pr-1">
                          {linkedTasks.length === 0 ? (
                            <p className="text-[11px] text-slate-400 py-2 text-center">
                              No tasks assigned to this milestone yet. Tag tasks in the card drawer.
                            </p>
                          ) : (
                            linkedTasks.map((task) => (
                              <div
                                key={task._id}
                                onClick={() => setActiveTaskId(task._id)}
                                className="p-2 rounded-xl bg-slate-50 dark:bg-zinc-800/60 hover:bg-slate-100 dark:hover:bg-zinc-800 transition flex items-center justify-between gap-2 text-xs cursor-pointer border border-slate-100 dark:border-zinc-800"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-mono text-[10px] font-bold text-purple-600 dark:text-purple-400">
                                    {task.ticketKey || 'TASK'}
                                  </span>
                                  <span className={`truncate font-medium ${task.status === 'done' ? 'line-through text-slate-400' : 'text-slate-800 dark:text-zinc-200'}`}>
                                    {task.title}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {task.storyPoints && (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300">
                                      {task.storyPoints}pt
                                    </span>
                                  )}
                                  <span className="capitalize text-[10px] font-bold text-slate-500">
                                    {task.status.replace('_', ' ')}
                                  </span>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. CENTER TASK DETAILS & DISCUSSION MODAL */}
      {activeTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 md:p-6 bg-black/70 backdrop-blur-md animate-fadeIn"
          onClick={() => setActiveTaskId(null)}
        >
          <div
            className="w-full max-w-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-h-[90vh] p-5 sm:p-6 shadow-2xl flex flex-col overflow-y-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2 flex-wrap">
                {/* 1-Click Ticket Key Copy */}
                <button
                  type="button"
                  onClick={(e) => copyTicketKey(activeTask, e)}
                  title="Click to copy Ticket Key"
                  className="px-2 py-0.5 rounded-md font-mono font-extrabold text-[10px] bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/60 dark:hover:bg-purple-900/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 transition cursor-pointer flex items-center gap-1"
                >
                  <Copy size={10} />
                  <span>{activeTask.ticketKey || 'TASK'}</span>
                </button>

                {/* 1-Click Copy Git Branch Command */}
                <button
                  type="button"
                  onClick={(e) => copyGitBranch(activeTask, e)}
                  title="Copy Git checkout branch command"
                  className="px-2 py-0.5 rounded-md font-mono font-bold text-[10px] bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 transition cursor-pointer flex items-center gap-1"
                >
                  <GitBranch size={10} />
                  <span>git branch</span>
                </button>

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

                {activeTask.timeSpentMinutes > 0 && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 flex items-center gap-1 border border-amber-200 dark:border-amber-800/60">
                    <Zap size={11} className="text-amber-500 fill-amber-500" />
                    <span>{activeTask.timeSpentMinutes}m focused</span>
                  </span>
                )}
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

            {/* Attributes Modifier: Status, Assignee, Due Date */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 text-xs">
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

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Due Date
                  </label>
                  <button
                    type="button"
                    onClick={() => navigate('/team/calendar')}
                    className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                    title="Open on Team Calendar"
                  >
                    Calendar ↗
                  </button>
                </div>
                <input
                  type="date"
                  value={activeTask.deadline ? new Date(activeTask.deadline).toISOString().split('T')[0] : ''}
                  onChange={async (e) => {
                    const newDeadline = e.target.value ? new Date(e.target.value) : null;
                    await api.updateTeamTask(activeTeamId, activeTask._id, { deadline: newDeadline });
                    setTasks((prev) =>
                      prev.map((t) => (t._id === activeTask._id ? { ...t, deadline: newDeadline } : t))
                    );
                    toast('Due date updated', 'success');
                  }}
                  className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 font-semibold text-slate-800 dark:text-zinc-200 outline-none"
                />
              </div>
            </div>

            {/* Jira-Inspired Agile Attributes: Issue Type, Story Points, Sprint Scope, Blocked By, Milestone, Recurring */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3.5 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 text-xs">
              {/* Issue Type */}
              <div>
                <label className="text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase block mb-1">
                  Issue Type
                </label>
                <select
                  value={activeTask.issueType || 'task'}
                  onChange={(e) => handleUpdateAgileField(activeTask._id, { issueType: e.target.value })}
                  className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 font-bold text-slate-800 dark:text-zinc-200 outline-none capitalize"
                >
                  {ISSUE_TYPES.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Story Points */}
              <div>
                <label className="text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase block mb-1">
                  Story Points
                </label>
                <select
                  value={activeTask.storyPoints ?? ''}
                  onChange={(e) => {
                    const val = e.target.value === '' ? null : Number(e.target.value);
                    handleUpdateAgileField(activeTask._id, { storyPoints: val });
                  }}
                  className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 font-bold text-slate-800 dark:text-zinc-200 outline-none"
                >
                  <option value="">None (0 pts)</option>
                  {STORY_POINTS_PRESETS.map((pts) => (
                    <option key={pts} value={pts}>
                      {pts} {pts === 1 ? 'pt' : 'pts'}
                    </option>
                  ))}
                </select>
              </div>

              {/* Sprint Destination */}
              <div>
                <label className="text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase block mb-1">
                  Sprint Scope
                </label>
                <select
                  value={activeTask.sprintStatus || 'active'}
                  onChange={(e) => handleUpdateAgileField(activeTask._id, { sprintStatus: e.target.value })}
                  className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 font-bold text-slate-800 dark:text-zinc-200 outline-none"
                >
                  <option value="active">Active Sprint</option>
                  <option value="backlog">Product Backlog</option>
                  <option value="completed">Completed</option>
                </select>
              </div>

              {/* Dependency / Blocked By */}
              <div>
                <label className="text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase block mb-1">
                  Blocked By
                </label>
                <select
                  value={activeTask.blockedBy?.[0]?.taskId || ''}
                  onChange={(e) => {
                    const selectedId = e.target.value;
                    const blockerTask = tasks.find((t) => t._id === selectedId);
                    const blockedBy = blockerTask
                      ? [{ taskId: blockerTask._id, ticketKey: blockerTask.ticketKey, title: blockerTask.title }]
                      : [];
                    handleUpdateAgileField(activeTask._id, { blockedBy });
                  }}
                  className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 font-semibold text-slate-800 dark:text-zinc-200 outline-none"
                >
                  <option value="">None (Clear)</option>
                  {tasks
                    .filter((t) => t._id !== activeTask._id)
                    .map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.ticketKey || 'TASK'}: {t.title.slice(0, 22)}
                      </option>
                    ))}
                </select>
              </div>

              {/* Milestone */}
              <div>
                <label className="text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase block mb-1 flex items-center gap-1">
                  <Target size={11} className="text-purple-600 dark:text-purple-400" />
                  <span>Milestone</span>
                </label>
                <select
                  value={activeTask.milestone || ''}
                  onChange={(e) => {
                    const mId = e.target.value;
                    const mObj = milestones.find((m) => m._id === mId);
                    handleUpdateAgileField(activeTask._id, {
                      milestone: mId || null,
                      milestoneTitle: mObj ? mObj.title : '',
                    });
                  }}
                  className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 font-bold text-slate-800 dark:text-zinc-200 outline-none"
                >
                  <option value="">None (No Milestone)</option>
                  {milestones.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Recurring Schedule */}
              <div>
                <label className="text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase block mb-1 flex items-center gap-1">
                  <Repeat size={11} className="text-purple-600 dark:text-purple-400" />
                  <span>Repeat</span>
                </label>
                <select
                  value={activeTask.recurring?.isRecurring ? (activeTask.recurring?.frequency || 'weekly') : 'none'}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'none') {
                      handleUpdateAgileField(activeTask._id, {
                        recurring: { isRecurring: false, frequency: 'weekly' },
                      });
                    } else {
                      handleUpdateAgileField(activeTask._id, {
                        recurring: { isRecurring: true, frequency: val },
                      });
                    }
                  }}
                  className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 font-bold text-slate-800 dark:text-zinc-200 outline-none"
                >
                  <option value="none">One-off (No repeat)</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="biweekly">Bi-weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
            </div>

            {/* Labels & Tags Manager */}
            <div className="space-y-1.5 p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <Tag size={12} />
                <span>Task Labels &amp; Categories</span>
              </span>
              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                {PRESET_LABELS.map((lbl) => {
                  const isSelected = (activeTask.labels || []).some((l) => l.name === lbl.name);
                  return (
                    <button
                      key={lbl.name}
                      type="button"
                      onClick={() => handleToggleTaskLabel(activeTask._id, lbl)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                        isSelected
                          ? LABEL_COLOR_CLASSES[lbl.color] + ' shadow-xs ring-1 ring-current'
                          : 'bg-white dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 border border-slate-200 dark:border-zinc-700 hover:border-slate-300'
                      }`}
                    >
                      <span>#{lbl.name}</span>
                      {isSelected && <Check size={11} strokeWidth={3} />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* CONNECTED APP ACTION: Launch Deep Work Focus Session */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-50 to-amber-100/50 dark:from-amber-950/30 dark:to-zinc-900 border border-amber-200/80 dark:border-amber-800/40 flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <Zap size={14} className="text-amber-500 fill-amber-500" />
                  <span>Deep Work Focus Session</span>
                </p>
                <p className="text-[11px] text-amber-800/80 dark:text-amber-400/80">
                  {activeTask.timeSpentMinutes > 0
                    ? `${activeTask.timeSpentMinutes} minutes logged to this task so far.`
                    : 'Start a Pomodoro focus sprint to log time on this task.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  navigate(
                    `/focus?taskId=${activeTask._id}&taskTitle=${encodeURIComponent(
                      activeTask.title
                    )}&teamId=${activeTeamId}`
                  );
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-sm transition flex items-center gap-1.5 shrink-0"
              >
                <Zap size={13} className="fill-white" />
                <span>Start Focus</span>
              </button>
            </div>

            {/* CONNECTED APP ACTION: Living Specs & Team Notes */}
            <div className="space-y-2.5 p-4 rounded-3xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                  <FileText size={14} />
                  <span>Living Specs &amp; Team Notes ({(activeTask.linkedNotes || []).length})</span>
                </span>

                <button
                  type="button"
                  onClick={handleCreateSpecNote}
                  className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                >
                  <Plus size={12} />
                  <span>+ Create Linked Spec</span>
                </button>
              </div>

              {/* Linked Notes List */}
              <div className="space-y-1.5">
                {(activeTask.linkedNotes || []).map((ln, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700/80 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm">📝</span>
                      <span className="font-bold text-slate-900 dark:text-white truncate">
                        {ln.title}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate(`/notes?id=${ln.noteId}`)}
                      className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 font-bold text-[11px] flex items-center gap-1 transition"
                    >
                      <span>Open Note</span>
                      <ExternalLink size={10} />
                    </button>
                  </div>
                ))}

                {(activeTask.linkedNotes || []).length === 0 && (
                  <p className="text-xs text-slate-400 italic">
                    No documents linked yet. Create a live spec doc or link an existing team note.
                  </p>
                )}
              </div>

              {/* Link existing team note dropdown */}
              {teamNotes.length > 0 && (
                <div className="pt-1 flex items-center gap-2 text-xs">
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        handleLinkExistingNote(e.target.value);
                        e.target.value = '';
                      }
                    }}
                    className="flex-1 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-700 dark:text-zinc-300 outline-none"
                  >
                    <option value="" disabled>
                      + Link an existing Team Note...
                    </option>
                    {teamNotes.map((n) => (
                      <option key={n._id} value={n._id}>
                        {n.icon || '📝'} {n.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* SUBTASKS & CHECKLIST MANAGER */}
            <div className="space-y-2.5 p-4 rounded-3xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
                  <CheckSquare size={14} />
                  <span>
                    Subtasks &amp; Checklist ({(activeTask.subtasks || []).filter((s) => s.completed).length}/{(activeTask.subtasks || []).length})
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
                  <span>Files &amp; Image Attachments ({(activeTask.attachments || []).length})</span>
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

            {/* TABBED FOOTER: DISCUSSION / @MENTIONS vs ACTIVITY TIMELINE */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-3 border-b border-slate-200 dark:border-zinc-800 pb-2">
                <button
                  type="button"
                  onClick={() => setDrawerTab('comments')}
                  className={`text-xs font-bold pb-1 flex items-center gap-1.5 transition ${
                    drawerTab === 'comments'
                      ? 'text-purple-600 dark:text-purple-400 border-b-2 border-purple-600 dark:border-purple-400'
                      : 'text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300'
                  }`}
                >
                  <MessageSquare size={13} />
                  <span>Discussion ({(activeTask.comments || []).length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDrawerTab('activity')}
                  className={`text-xs font-bold pb-1 flex items-center gap-1.5 transition ${
                    drawerTab === 'activity'
                      ? 'text-purple-600 dark:text-purple-400 border-b-2 border-purple-600 dark:border-purple-400'
                      : 'text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300'
                  }`}
                >
                  <History size={13} />
                  <span>Activity History ({(activeTask.activityLog || []).length})</span>
                </button>
              </div>

              {/* COMMENTS TAB */}
              {drawerTab === 'comments' && (
                <div className="space-y-3.5">
                  <div className="space-y-2.5 max-h-64 sm:max-h-72 overflow-y-auto pr-1">
                    {(activeTask.comments || []).length === 0 ? (
                      <div className="py-8 px-4 flex flex-col items-center justify-center text-center space-y-2 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl bg-slate-50/50 dark:bg-zinc-800/20">
                        <div className="w-10 h-10 rounded-2xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                          <MessageSquare size={18} />
                        </div>
                        <div className="space-y-0.5">
                          <p className="text-xs font-bold text-slate-700 dark:text-zinc-300">No discussion comments yet</p>
                          <p className="text-[11px] text-slate-400 dark:text-zinc-500">Start the conversation below or type @ to mention a teammate.</p>
                        </div>
                      </div>
                    ) : (
                      (activeTask.comments || []).map((c, i) => {
                        const isCurrentUser =
                          c.user === user?._id ||
                          c.user?.toString() === user?._id?.toString() ||
                          c.name === user?.name;
                        const canDelete = isCurrentUser || currentMember?.role === 'lead' || currentMember?.role === 'admin';

                        return (
                          <div
                            key={c._id || i}
                            className="p-3 rounded-2xl bg-white dark:bg-zinc-800/80 border border-slate-200/80 dark:border-zinc-700/70 shadow-2xs space-y-2 text-xs group transition hover:border-slate-300 dark:hover:border-zinc-600"
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-purple-500 to-indigo-600 text-white flex items-center justify-center font-bold text-[10px] shrink-0 shadow-2xs">
                                  {c.avatar ? (
                                    <img src={c.avatar} alt={c.name} className="w-full h-full rounded-full object-cover" />
                                  ) : (
                                    (c.name || 'U').slice(0, 1).toUpperCase()
                                  )}
                                </div>
                                <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                  <span>{c.name}</span>
                                  {isCurrentUser && (
                                    <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded-full bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300">
                                      You
                                    </span>
                                  )}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-[10px] text-slate-400 dark:text-zinc-500">
                                  {formatCommentTime(c.createdAt)}
                                </span>
                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteComment(activeTask._id, c._id)}
                                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-500 rounded-lg transition"
                                    title="Delete comment"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            </div>

                            <p className="text-slate-700 dark:text-zinc-200 leading-relaxed break-words whitespace-pre-wrap pl-8">
                              {renderCommentContent(c.content)}
                            </p>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Comment Input with @Mention autocomplete and in-chat violet mention styling */}
                  <div className="relative">
                    {/* Mention popup */}
                    {mentionSuggestions.length > 0 && (
                      <div className="absolute bottom-full mb-1 left-0 w-64 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl shadow-xl p-1.5 z-30 space-y-1 animate-in fade-in duration-100">
                        <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          Mention team member
                        </div>
                        <div className="max-h-40 overflow-y-auto space-y-0.5">
                          {mentionSuggestions.map((m) => (
                            <button
                              key={m.email}
                              type="button"
                              onClick={() => handleSelectMention(m.name || m.email.split('@')[0])}
                              className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-purple-50 dark:hover:bg-purple-950/50 text-xs text-slate-800 dark:text-zinc-200 flex items-center justify-between transition group/item"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-5 h-5 rounded-full bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300 font-bold text-[9px] flex items-center justify-center shrink-0">
                                  {(m.name || m.email).slice(0, 1).toUpperCase()}
                                </div>
                                <span className="font-bold truncate">{m.name || m.email}</span>
                              </div>
                              <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400 bg-purple-100/60 dark:bg-purple-900/40 px-1.5 py-0.5 rounded-md">
                                @{m.name || m.email.split('@')[0]}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 focus-within:border-purple-500 focus-within:ring-2 focus-within:ring-purple-500/20 rounded-2xl p-2.5 transition space-y-2">
                      <div className="relative">
                        <div
                          ref={commentEditorRef}
                          contentEditable
                          suppressContentEditableWarning
                          onInput={handleEditorInput}
                          onKeyDown={handleEditorKeyDown}
                          data-placeholder="Write a comment... (type @ to mention a teammate)"
                          className="w-full min-h-[38px] max-h-28 overflow-y-auto text-xs text-slate-900 dark:text-white outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-slate-400 dark:empty:before:text-zinc-500 empty:before:pointer-events-none"
                        />
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-zinc-700/60 text-[10px] text-slate-400">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (commentEditorRef.current) {
                                commentEditorRef.current.focus();
                                document.execCommand('insertText', false, '@');
                                setMentionQuery('');
                              }
                            }}
                            className="p-1 rounded-md hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-500 hover:text-purple-600 dark:hover:text-purple-400 transition flex items-center gap-1 font-bold text-[11px]"
                            title="Insert @mention"
                          >
                            <AtSign size={13} />
                            <span>Mention</span>
                          </button>
                          <span className="hidden sm:inline">Press Enter ↵ to send • Shift+Enter for new line</span>
                        </div>

                        <button
                          type="button"
                          onClick={handleAddComment}
                          disabled={!commentText.trim() || postingComment}
                          className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5 shrink-0"
                        >
                          <Send size={12} />
                          <span>{postingComment ? 'Sending...' : 'Send'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ACTIVITY TIMELINE TAB */}
              {drawerTab === 'activity' && (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {(activeTask.activityLog || []).length === 0 ? (
                    <p className="text-xs text-slate-400 italic">No activity recorded yet.</p>
                  ) : (
                    [...(activeTask.activityLog || [])].reverse().map((act, i) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-zinc-800 text-xs flex items-start gap-2.5"
                      >
                        <span className="text-xs mt-0.5">📌</span>
                        <div className="min-w-0 flex-1">
                          <p className="text-slate-800 dark:text-zinc-200 font-semibold">
                            <span className="font-bold text-slate-900 dark:text-white">{act.user}</span>{' '}
                            {act.details || act.action}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {new Date(act.timestamp || Date.now()).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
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
                  Description &amp; Specifications
                </label>
                <textarea
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Add technical requirements, links, or instructions..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none resize-none"
                />
              </div>

              {/* Tags / Labels Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Tags &amp; Labels
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {PRESET_LABELS.map((lbl) => {
                    const isSelected = newLabels.some((l) => l.name === lbl.name);
                    return (
                      <button
                        key={lbl.name}
                        type="button"
                        onClick={() => toggleCreateLabel(lbl)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                          isSelected
                            ? LABEL_COLOR_CLASSES[lbl.color] + ' shadow-xs ring-1 ring-current'
                            : 'bg-slate-50 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-700'
                        }`}
                      >
                        <span>#{lbl.name}</span>
                        {isSelected && <Check size={11} strokeWidth={3} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Jira-Inspired Agile Fields: Issue Type & Story Points & Sprint Scope */}
              <div className="space-y-3 p-3.5 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40">
                {/* Issue Type Selector Pills */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                    Issue Type
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {ISSUE_TYPES.map((it) => {
                      const Icon = it.icon;
                      const isSelected = newIssueType === it.id;
                      return (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => setNewIssueType(it.id)}
                          className={`p-2 rounded-xl text-xs font-bold flex flex-col items-center gap-1 border transition cursor-pointer ${
                            isSelected
                              ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                              : 'bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700 hover:border-purple-400'
                          }`}
                        >
                          <Icon size={14} className={isSelected ? 'text-white' : it.iconColor} />
                          <span>{it.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                      Story Points
                    </label>
                    <select
                      value={newStoryPoints}
                      onChange={(e) => setNewStoryPoints(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                    >
                      <option value="">No Estimate (0 pts)</option>
                      {STORY_POINTS_PRESETS.map((pts) => (
                        <option key={pts} value={pts}>
                          {pts} {pts === 1 ? 'Point' : 'Points'}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                      Destination
                    </label>
                    <select
                      value={newSprintStatus}
                      onChange={(e) => setNewSprintStatus(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                    >
                      <option value="active">Active Sprint</option>
                      <option value="backlog">Product Backlog</option>
                    </select>
                  </div>
                </div>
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
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
                      Due Date
                    </label>
                    <div className="flex items-center gap-1 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setNewDeadline(new Date().toISOString().split('T')[0])}
                        className="text-purple-600 dark:text-purple-400 hover:underline"
                      >
                        Today
                      </button>
                      <span>•</span>
                      <button
                        type="button"
                        onClick={() => {
                          const tomorrow = new Date();
                          tomorrow.setDate(tomorrow.getDate() + 1);
                          setNewDeadline(tomorrow.toISOString().split('T')[0]);
                        }}
                        className="text-purple-600 dark:text-purple-400 hover:underline"
                      >
                        Tmrw
                      </button>
                    </div>
                  </div>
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

      {/* MODAL: CREATE MILESTONE */}
      {showCreateMilestoneModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn"
          onClick={() => setShowCreateMilestoneModal(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Target size={18} className="text-purple-600 dark:text-purple-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Create Project Milestone
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateMilestoneModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateMilestone} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Milestone Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. v2.0 Beta Release, Mobile App MVP"
                  value={newMilestoneData.title}
                  onChange={(e) => setNewMilestoneData({ ...newMilestoneData, title: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Key goals, deliverables, and release acceptance criteria..."
                  value={newMilestoneData.description}
                  onChange={(e) => setNewMilestoneData({ ...newMilestoneData, description: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-purple-500 resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Target Launch Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={newMilestoneData.targetDate}
                    onChange={(e) => setNewMilestoneData({ ...newMilestoneData, targetDate: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Initial Status
                  </label>
                  <select
                    value={newMilestoneData.status}
                    onChange={(e) => setNewMilestoneData({ ...newMilestoneData, status: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-purple-500"
                  >
                    <option value="planning">Planning</option>
                    <option value="in_progress">In Progress</option>
                    <option value="at_risk">At Risk</option>
                    <option value="delayed">Delayed</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Milestone Accent Color
                </label>
                <div className="flex items-center gap-3">
                  {['#6366f1', '#8b5cf6', '#ec4899', '#06b6d4', '#10b981', '#f59e0b', '#ef4444'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewMilestoneData({ ...newMilestoneData, color: c })}
                      className={`w-7 h-7 rounded-full transition-transform cursor-pointer border-2 ${
                        newMilestoneData.color === c ? 'scale-125 border-slate-900 dark:border-white shadow-md' : 'border-transparent hover:scale-110'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowCreateMilestoneModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold text-slate-700 dark:text-zinc-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition shadow-sm cursor-pointer"
                >
                  Create Milestone
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: PROJECT & SPRINT TEMPLATES */}
      {showTemplatesModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn"
          onClick={() => setShowTemplatesModal(false)}
        >
          <div
            className="w-full max-w-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-purple-600 dark:text-purple-400" />
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Project &amp; Workflow Templates
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Apply industry-standard project templates to bootstrap your sprint backlog in 1 click.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplatesModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              {/* Template 1 */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-700/60 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
                    <Zap size={16} />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Sprint Starter Kit
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Bootstrap a high-performing sprint with architecture planning, backlog grooming, and daily syncs.
                  </p>
                  <span className="inline-block text-[10px] font-bold text-purple-600 dark:text-purple-400">
                    3 initial tasks • Estimated 11 pts
                  </span>
                </div>
                <button
                  type="button"
                  disabled={applyingTemplate}
                  onClick={() => handleApplyTemplate('sprint_starter')}
                  className="w-full py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {applyingTemplate ? 'Applying...' : 'Apply Sprint Starter'}
                </button>
              </div>

              {/* Template 2 */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-700/60 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                    <Target size={16} />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Feature Launch Workflow
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Full end-to-end lifecycle: Product Spec, Tech Design, Implementation, QA Regression, and Production Release.
                  </p>
                  <span className="inline-block text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                    5 structured tasks • Full SDLC
                  </span>
                </div>
                <button
                  type="button"
                  disabled={applyingTemplate}
                  onClick={() => handleApplyTemplate('feature_launch')}
                  className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {applyingTemplate ? 'Applying...' : 'Apply Feature Launch'}
                </button>
              </div>

              {/* Template 3 */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-700/60 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
                    <AlertTriangle size={16} />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Bug Triage &amp; Hotfix
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Standard operating procedure for urgent issues: Repro, Root-cause analysis, Patch PR, and Regression Verification.
                  </p>
                  <span className="inline-block text-[10px] font-bold text-rose-600 dark:text-rose-400">
                    4 structured steps • High Priority
                  </span>
                </div>
                <button
                  type="button"
                  disabled={applyingTemplate}
                  onClick={() => handleApplyTemplate('bug_triage')}
                  className="w-full py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {applyingTemplate ? 'Applying...' : 'Apply Bug Triage'}
                </button>
              </div>

              {/* Template 4 */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-700/60 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                    <Users size={16} />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    New Teammate Onboarding
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Turn a new hire into an active contributor: Dev environment, architecture walkthrough, first good issue, and buddy sync.
                  </p>
                  <span className="inline-block text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                    4 onboarding steps • HR &amp; Engineering
                  </span>
                </div>
                <button
                  type="button"
                  disabled={applyingTemplate}
                  onClick={() => handleApplyTemplate('teammate_onboarding')}
                  className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {applyingTemplate ? 'Applying...' : 'Apply Onboarding'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: REPORTS & EXPORT */}
      {showExportModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn"
          onClick={() => setShowExportModal(false)}
        >
          <div
            className="w-full max-w-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <FileSpreadsheet size={18} className="text-purple-600 dark:text-purple-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Sprint Reports &amp; Data Export
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-zinc-800 pb-2">
              <button
                type="button"
                onClick={() => setExportTab('retro')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  exportTab === 'retro'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
                }`}
              >
                Sprint Retrospective
              </button>
              <button
                type="button"
                onClick={() => setExportTab('timesheet')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  exportTab === 'timesheet'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
                }`}
              >
                Timesheet Export
              </button>
              <button
                type="button"
                onClick={() => setExportTab('backlog')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  exportTab === 'backlog'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
                }`}
              >
                Backlog CSV
              </button>
            </div>

            {/* Retrospective Summary */}
            {exportTab === 'retro' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-purple-700 dark:text-purple-300">
                      Sprint Performance Summary
                    </span>
                    <span className="text-[10px] font-mono text-purple-600 dark:text-purple-400">
                      {new Date().toLocaleDateString()}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-purple-100 dark:border-purple-900/40">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Completion</span>
                      <span className="text-lg font-black text-purple-600 dark:text-purple-400">
                        {sprintMetrics.progressPct}%
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-purple-100 dark:border-purple-900/40">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Velocity Burned</span>
                      <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                        {sprintMetrics.completedPoints} / {sprintMetrics.totalPoints} pts
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-purple-100 dark:border-purple-900/40">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Tasks Done</span>
                      <span className="text-lg font-black text-indigo-600 dark:text-indigo-400">
                        {sprintMetrics.completedCount} / {sprintMetrics.totalTasks}
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed pt-1">
                    Team is currently completing <strong>{sprintMetrics.completedCount}</strong> out of <strong>{sprintMetrics.totalTasks}</strong> active sprint items. Total velocity delivered this cycle is <strong>{sprintMetrics.completedPoints} story points</strong>.
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-slate-500">Save summary for stakeholder review</span>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Printer size={13} />
                    <span>Print / Save PDF</span>
                  </button>
                </div>
              </div>
            )}

            {/* Timesheet Tab */}
            {exportTab === 'timesheet' && (
              <div className="space-y-4">
                <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                  Export an itemized timesheet detailing all time logged by team members, ticket keys, task titles, completion statuses, and deadlines.
                </p>
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 text-xs font-mono text-slate-600 dark:text-zinc-400">
                  Total Effort Logged: <strong>{tasks.reduce((sum, t) => sum + (t.timeSpentMinutes || 0), 0)} mins</strong> (~{(tasks.reduce((sum, t) => sum + (t.timeSpentMinutes || 0), 0) / 60).toFixed(1)} hrs across {tasks.length} tasks)
                </div>
                <div className="flex items-center justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleExportTimesheetCSV}
                    className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Download size={13} />
                    <span>Download Timesheet CSV</span>
                  </button>
                </div>
              </div>
            )}

            {/* Backlog Tab */}
            {exportTab === 'backlog' && (
              <div className="space-y-4">
                <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                  Export the full backlog and sprint inventory with ticket keys, story points, issue types, milestones, and subtask progress.
                </p>
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 text-xs font-mono text-slate-600 dark:text-zinc-400">
                  Total Items in Scope: <strong>{tasks.length} tasks</strong> ({tasks.filter((t) => t.sprintStatus === 'backlog').length} in backlog, {tasks.filter((t) => t.sprintStatus !== 'backlog').length} in sprint)
                </div>
                <div className="flex items-center justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleExportBacklogCSV}
                    className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Download size={13} />
                    <span>Download Backlog CSV</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: ADD CUSTOM BOARD COLUMN */}
      {showAddColumnModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn"
          onClick={() => setShowAddColumnModal(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Add Custom Workflow Stage
              </h3>
              <button
                type="button"
                onClick={() => setShowAddColumnModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddCustomColumn} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Stage Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. QA Staging, Design Review, Blocked"
                  value={newColumnData.title}
                  onChange={(e) => setNewColumnData({ ...newColumnData, title: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Dot Accent Color
                </label>
                <div className="flex items-center gap-3">
                  {[
                    { dot: 'bg-cyan-500', border: 'border-cyan-400/80' },
                    { dot: 'bg-indigo-500', border: 'border-indigo-400/80' },
                    { dot: 'bg-emerald-500', border: 'border-emerald-400/80' },
                    { dot: 'bg-amber-500', border: 'border-amber-400/80' },
                    { dot: 'bg-rose-500', border: 'border-rose-400/80' },
                    { dot: 'bg-violet-500', border: 'border-violet-400/80' },
                  ].map((item) => (
                    <button
                      key={item.dot}
                      type="button"
                      onClick={() =>
                        setNewColumnData({
                          ...newColumnData,
                          dotColor: item.dot,
                          color: item.border,
                        })
                      }
                      className={`w-7 h-7 rounded-full ${item.dot} transition-transform cursor-pointer border-2 ${
                        newColumnData.dotColor === item.dot
                          ? 'scale-125 border-slate-900 dark:border-white shadow-md'
                          : 'border-transparent hover:scale-110'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowAddColumnModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-bold text-slate-700 dark:text-zinc-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition shadow-sm cursor-pointer"
                >
                  Add Stage
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
