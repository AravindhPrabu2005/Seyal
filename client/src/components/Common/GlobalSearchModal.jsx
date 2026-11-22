import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  X,
  FileText,
  CheckSquare,
  Flame,
  Calendar as CalendarIcon,
  AlarmClock,
  Bell,
  Timer,
  BarChart3,
  Settings,
  ArrowRight,
  CornerDownLeft,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Plus,
  Tag,
  Folder,
  Layers,
  Sparkles,
  CheckCircle2,
  Circle,
  Clock,
  Trophy,
  Zap,
  CalendarRange,
  Filter,
  Slash,
  Command,
  ExternalLink,
  Copy,
  Check,
  Eye,
  HelpCircle,
  History,
  RotateCcw,
  User,
  AlertCircle,
  Hash,
  Target,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { api } from '../../api';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { sounds } from '../../utils/audio';
import { parseNaturalLanguageTask } from '../../utils/naturalLanguageTaskParser';
import { localDb } from '../../utils/localDb';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'notes', label: 'Notes', icon: FileText, color: 'text-blue-500' },
  { id: 'todos', label: 'Tasks', icon: CheckSquare, color: 'text-purple-500' },
  { id: 'habits', label: 'Habits', icon: Flame, color: 'text-emerald-500' },
  { id: 'events', label: 'Calendar', icon: CalendarIcon, color: 'text-amber-500' },
  { id: 'alarms', label: 'Alarms', icon: AlarmClock, color: 'text-rose-500' },
  { id: 'actions', label: 'Commands', icon: Slash, color: 'text-indigo-500' },
];

// Persistent cache in memory for 0ms initial render
let memorySearchCache = null;

const getCachedSearchData = () => {
  if (memorySearchCache) return memorySearchCache;
  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem('seyal_search_cache_v2');
      if (cached) {
        memorySearchCache = JSON.parse(cached);
        return memorySearchCache;
      }
    } catch (e) {}
  }
  return null;
};

const saveCachedSearchData = (data) => {
  memorySearchCache = data;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('seyal_search_cache_v2', JSON.stringify(data));
    } catch (e) {}
    localDb.set('seyal_search_cache_v2', data);
  }
};

// Power Search Syntax Parser: Extracts is:done, is:pending, priority:urgent, @me, #tag, etc.
const parseSearchSyntax = (rawQuery = '') => {
  let query = rawQuery.trim();
  const filters = {
    isDone: null, // true | false
    isPinned: null,
    priority: null, // 'urgent' | 'high' | 'medium' | 'low'
    assignedToMe: false,
    tag: null,
  };

  // 1. is:done / is:completed / is:pending / is:open
  if (/(?:^|\s)is:(?:done|completed)\b/i.test(query)) {
    filters.isDone = true;
    query = query.replace(/(?:^|\s)is:(?:done|completed)\b/gi, ' ');
  } else if (/(?:^|\s)is:(?:pending|open|todo)\b/i.test(query)) {
    filters.isDone = false;
    query = query.replace(/(?:^|\s)is:(?:pending|open|todo)\b/gi, ' ');
  }

  // 2. is:pinned / is:starred
  if (/(?:^|\s)is:(?:pinned|starred|important)\b/i.test(query)) {
    filters.isPinned = true;
    query = query.replace(/(?:^|\s)is:(?:pinned|starred|important)\b/gi, ' ');
  }

  // 3. priority:urgent / priority:high / priority:medium / priority:low (or !urgent, !high)
  const prioMatch = query.match(/(?:^|\s)(?:priority:([a-zA-Z]+)|!([a-zA-Z]+))\b/i);
  if (prioMatch) {
    const val = (prioMatch[1] || prioMatch[2]).toLowerCase();
    if (['urgent', 'high', 'medium', 'low'].includes(val)) {
      filters.priority = val;
      query = query.replace(prioMatch[0], ' ');
    }
  }

  // 4. @me (assigned to me)
  if (/(?:^|\s)@me\b/i.test(query)) {
    filters.assignedToMe = true;
    query = query.replace(/(?:^|\s)@me\b/gi, ' ');
  }

  // 5. #tag
  const tagMatch = query.match(/(?:^|\s)#([a-zA-Z0-9_-]+)\b/);
  if (tagMatch) {
    filters.tag = tagMatch[1].toLowerCase();
    query = query.replace(tagMatch[0], ' ');
  }

  return {
    cleanQuery: query.trim(),
    filters,
    hasActiveFilters:
      filters.isDone !== null ||
      filters.isPinned !== null ||
      filters.priority !== null ||
      filters.assignedToMe ||
      filters.tag !== null,
  };
};

export const GlobalSearchModal = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const { soundEnabled, setSoundEnabled, toast } = useNotification();
  const { user } = useAuth();
  const { teams, activeTeamId, switchWorkspace } = useWorkspace();

  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Recent Searches and Recent Items state
  const [recentSearches, setRecentSearches] = useState(() => {
    try {
      const saved = localStorage.getItem('seyal_recent_searches');
      return saved ? JSON.parse(saved) : ['weekly wrap', 'project notes', '#work'];
    } catch {
      return [];
    }
  });

  const [recentItems, setRecentItems] = useState(() => {
    try {
      const saved = localStorage.getItem('seyal_recent_items');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Natural language task intent parser
  const parsedQuickTask = useMemo(() => parseNaturalLanguageTask(query), [query]);

  // Power syntax parser (filters + clean query)
  const { cleanQuery, filters, hasActiveFilters } = useMemo(
    () => parseSearchSyntax(query),
    [query]
  );

  // Initialize from cache
  const initialCache = getCachedSearchData();
  const [notes, setNotes] = useState(() => initialCache?.notes || []);
  const [todos, setTodos] = useState(() => initialCache?.todos || []);
  const [teamTasks, setTeamTasks] = useState(() => initialCache?.teamTasks || []);
  const [milestones, setMilestones] = useState(() => initialCache?.milestones || []);
  const [habits, setHabits] = useState(() => initialCache?.habits || []);
  const [events, setEvents] = useState(() => initialCache?.events || []);
  const [alarms, setAlarms] = useState(() => initialCache?.alarms || []);
  const [reminders, setReminders] = useState(() => initialCache?.reminders || []);
  const [loading, setLoading] = useState(() => !initialCache);

  const inputRef = useRef(null);
  const resultsContainerRef = useRef(null);

  // Enterprise IndexedDB async hydration on mount
  useEffect(() => {
    localDb.get('seyal_search_cache_v2').then((cached) => {
      if (cached && !memorySearchCache) {
        memorySearchCache = cached;
        setNotes(cached.notes || []);
        setTodos(cached.todos || []);
        setTeamTasks(cached.teamTasks || []);
        setMilestones(cached.milestones || []);
        setHabits(cached.habits || []);
        setEvents(cached.events || []);
        setAlarms(cached.alarms || []);
        setReminders(cached.reminders || []);
        setLoading(false);
      }
    });
  }, []);

  // Save item to Recent Items
  const recordRecentItem = useCallback((item) => {
    if (!item || item.type === 'action' || item.type === 'quick-add') return;
    try {
      setRecentItems((prev) => {
        const filtered = prev.filter((i) => i.id !== item.id);
        const updated = [
          {
            id: item.id,
            entityId: item.entityId,
            type: item.type,
            title: item.title,
            subtitle: item.subtitle,
            badge: item.badge,
            badgeColor: item.badgeColor,
            timestamp: Date.now(),
          },
          ...filtered,
        ].slice(0, 6);
        localStorage.setItem('seyal_recent_items', JSON.stringify(updated));
        return updated;
      });
    } catch (e) {}
  }, []);

  // Save query to Recent Searches
  const recordRecentSearch = useCallback((q) => {
    const trimmed = (q || '').trim();
    if (!trimmed || trimmed.startsWith('/')) return;
    try {
      setRecentSearches((prev) => {
        const filtered = prev.filter((s) => s.toLowerCase() !== trimmed.toLowerCase());
        const updated = [trimmed, ...filtered].slice(0, 6);
        localStorage.setItem('seyal_recent_searches', JSON.stringify(updated));
        return updated;
      });
    } catch (e) {}
  }, []);

  const handleClearRecentSearches = (e) => {
    e.stopPropagation();
    setRecentSearches([]);
    localStorage.removeItem('seyal_recent_searches');
    toast('Recent search history cleared', 'info');
  };

  // Background refresh function using the high-performance unified search snapshot
  const refreshSearchData = async (showLoadingSpinner = false) => {
    if (showLoadingSpinner) setLoading(true);
    try {
      const res = await api.getSearchSnapshot();
      const data = res.data || {};

      setNotes(data.notes || []);
      setTodos(data.todos || []);
      setTeamTasks(data.teamTasks || []);
      setMilestones(data.milestones || []);
      setHabits(data.habits || []);
      setEvents(data.events || []);
      setAlarms(data.alarms || []);
      setReminders(data.reminders || []);

      saveCachedSearchData(data);
    } catch (err) {
      console.warn('Unified snapshot failed, using fallback:', err);
    } finally {
      setLoading(false);
    }
  };

  // Reset & focus on modal open
  useEffect(() => {
    if (!isOpen) return;

    setQuery('');
    setActiveTab('all');
    setSelectedIndex(0);

    const hasExistingCache = Boolean(getCachedSearchData());
    refreshSearchData(!hasExistingCache);

    const timer = setTimeout(() => {
      if (inputRef.current) inputRef.current.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [isOpen]);

  // Keep search cache in sync when tasks or notes are modified
  useEffect(() => {
    const handleSilentSync = () => refreshSearchData(false);
    window.addEventListener('seyal_team_tasks_updated', handleSilentSync);
    window.addEventListener('seyal_notes_updated', handleSilentSync);
    window.addEventListener('seyal_new_note', handleSilentSync);
    window.addEventListener('seyal_todos_updated', handleSilentSync);
    return () => {
      window.removeEventListener('seyal_team_tasks_updated', handleSilentSync);
      window.removeEventListener('seyal_notes_updated', handleSilentSync);
      window.removeEventListener('seyal_new_note', handleSilentSync);
      window.removeEventListener('seyal_todos_updated', handleSilentSync);
    };
  }, []);

  // Quick Task execution from Natural Language Search
  const handleExecuteQuickAdd = async (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!parsedQuickTask.title) return;
    sounds.playClick();
    try {
      const isTeamTask = Boolean(activeTeamId && (parsedQuickTask.isCommand || parsedQuickTask.assignee));
      let createdItem = null;

      if (isTeamTask) {
        const res = await api.createTeamTask(activeTeamId, {
          title: parsedQuickTask.title,
          priority: parsedQuickTask.priority || 'medium',
          deadline: parsedQuickTask.dueDate || null,
          status: 'todo',
          labels: parsedQuickTask.tag ? [{ name: parsedQuickTask.tag, color: 'indigo' }] : [],
        });
        createdItem = res.data;
        window.dispatchEvent(new CustomEvent('seyal_team_tasks_updated'));
      } else {
        const res = await api.createTodo({
          title: parsedQuickTask.title,
          priority: parsedQuickTask.priority || 'medium',
          dueDate: parsedQuickTask.dueDate || null,
          category: parsedQuickTask.tag ? `#${parsedQuickTask.tag}` : 'General',
        });
        createdItem = res.data;
        window.dispatchEvent(new CustomEvent('seyal_todos_updated'));
        window.dispatchEvent(new CustomEvent('seyal_dashboard_updated'));
      }

      sounds.playSuccess();
      confetti({ particleCount: 35, spread: 60, origin: { y: 0.5 } });
      toast(`Task created: "${parsedQuickTask.title}"! 🚀`, 'success');

      if (createdItem) {
        if (isTeamTask) {
          setTeamTasks((prev) => [createdItem, ...prev]);
        } else {
          setTodos((prev) => [createdItem, ...prev]);
        }
      }

      setQuery('');
      onClose();
    } catch (err) {
      console.error(err);
      toast('Failed to create quick task', 'error');
    }
  };

  // Inline Quick Toggle for Todos / Team Tasks / Habits directly inside search
  const handleInlineToggleItem = async (e, item) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    sounds.playClick();

    if (item.type === 'todo') {
      const isTeamTask = item.id.startsWith('team-task-');
      if (isTeamTask) {
        const teamId = item.data?.team?._id || item.data?.team || activeTeamId;
        const nextStatus = item.data?.status === 'done' ? 'todo' : 'done';
        try {
          const res = await api.updateTeamTask(teamId, item.entityId, { status: nextStatus });
          setTeamTasks((prev) => prev.map((t) => (t._id === item.entityId ? { ...t, status: nextStatus } : t)));
          sounds.playSuccess();
          if (nextStatus === 'done') confetti({ particleCount: 30, spread: 50, origin: { y: 0.7 } });
          toast(`Task marked ${nextStatus.toUpperCase()}!`, 'success');
        } catch (err) {
          toast('Failed to update task status', 'error');
        }
      } else {
        try {
          const res = await api.toggleTodo(item.entityId);
          setTodos((prev) => prev.map((t) => (t._id === item.entityId ? res.data : t)));
          sounds.playSuccess();
          if (res.data?.completed) confetti({ particleCount: 30, spread: 50, origin: { y: 0.7 } });
          toast(res.data?.completed ? 'Task completed! 🎉' : 'Task reopened', 'success');
        } catch (err) {
          toast('Failed to update todo', 'error');
        }
      }
    } else if (item.type === 'habit') {
      const todayStr = new Date().toISOString().slice(0, 10);
      try {
        const res = await api.toggleHabitDate(item.entityId, todayStr);
        setHabits((prev) => prev.map((h) => (h._id === item.entityId ? res.data : h)));
        sounds.playSuccess();
        confetti({ particleCount: 40, spread: 55, origin: { y: 0.7 } });
        toast('Habit marked done for today! 🔥', 'success');
      } catch (err) {
        toast('Failed to update habit', 'error');
      }
    }
  };

  // Slash Commands Definitions (Raycast / Slack style)
  const slashCommands = useMemo(() => {
    return [
      {
        id: 'slash-note',
        command: '/note',
        label: '/note [title]',
        title: 'Create Blank Note',
        subtitle: 'Start writing a rich markdown note instantly',
        icon: FileText,
        badge: 'Editor',
        badgeColor: 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border-blue-200 dark:border-blue-800',
        execute: (arg) => {
          if (arg && arg.trim()) {
            api.createNote({ title: arg.trim(), content: '' }).then((res) => {
              navigate(`/notes?id=${res.data?._id}`);
            });
          } else {
            navigate('/notes');
            setTimeout(() => window.dispatchEvent(new CustomEvent('seyal_new_note')), 150);
          }
        },
      },
      {
        id: 'slash-todo',
        command: '/todo',
        label: '/todo [title] [!priority] [#tag]',
        title: 'Add New Task',
        subtitle: 'Fast capture task with priority & due dates',
        icon: CheckSquare,
        badge: 'Task',
        badgeColor: 'bg-purple-100 text-purple-700 dark:bg-purple-950/70 dark:text-purple-300 border-purple-200 dark:border-purple-800',
        execute: (arg) => {
          if (arg && arg.trim()) {
            const parsed = parseNaturalLanguageTask(arg);
            api.createTodo({
              title: parsed.title,
              priority: parsed.priority || 'medium',
              dueDate: parsed.dueDate || null,
              category: parsed.tag ? `#${parsed.tag}` : 'General',
            }).then(() => {
              toast(`Task "${parsed.title}" added!`, 'success');
              navigate('/todos');
            });
          } else {
            navigate('/todos');
          }
        },
      },
      {
        id: 'slash-focus',
        command: '/focus',
        label: '/focus [mins]',
        title: 'Start Pomodoro Session',
        subtitle: 'Deep focus with ambient background noise',
        icon: Timer,
        badge: 'Focus',
        badgeColor: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800',
        execute: (arg) => {
          const mins = parseInt(arg, 10);
          navigate(`/focus${mins && !isNaN(mins) ? `?duration=${mins}` : ''}`);
        },
      },
      {
        id: 'slash-stopwatch',
        command: '/stopwatch',
        label: '/stopwatch',
        title: 'Precision Stopwatch',
        subtitle: 'Measure lap times with millisecond accuracy',
        icon: Clock,
        badge: 'Stopwatch',
        badgeColor: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
        execute: () => navigate('/focus?tab=stopwatch'),
      },
      {
        id: 'slash-theme',
        command: '/theme',
        label: '/theme (or /dark /light)',
        title: 'Toggle Color Theme',
        subtitle: `Switch between Light and Dark mode (currently ${isDark ? 'Dark' : 'Light'})`,
        icon: isDark ? Sun : Moon,
        badge: 'Theme',
        badgeColor: 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        execute: () => {
          toggleTheme();
          toast(`Switched to ${!isDark ? 'Dark' : 'Light'} theme`, 'info');
        },
      },
      {
        id: 'slash-sound',
        command: '/sound',
        label: '/sound (or /mute)',
        title: 'Toggle Sound Effects',
        subtitle: soundEnabled ? 'Mute sound chimes & alerts' : 'Enable audio feedback chimes',
        icon: soundEnabled ? VolumeX : Volume2,
        badge: 'Audio',
        badgeColor: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border-slate-200 dark:border-zinc-700',
        execute: () => {
          setSoundEnabled(!soundEnabled);
          toast(soundEnabled ? 'Audio feedback muted' : 'Audio feedback enabled', 'info');
        },
      },
      {
        id: 'slash-team',
        command: '/team',
        label: '/team [name]',
        title: 'Switch Team Workspace',
        subtitle: 'Jump between active team squads',
        icon: Layers,
        badge: 'Workspace',
        badgeColor: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
        execute: (arg) => {
          if (arg && arg.trim() && teams && teams.length > 0) {
            const match = teams.find((t) => t.name.toLowerCase().includes(arg.toLowerCase().trim()));
            if (match) {
              switchWorkspace('team', match._id);
              toast(`Switched to "${match.name}"`, 'success');
              navigate('/team/dashboard');
              return;
            }
          }
          navigate('/team/dashboard');
        },
      },
      {
        id: 'slash-cal',
        command: '/cal',
        label: '/cal (or /calendar)',
        title: 'Go to Calendar',
        subtitle: 'View monthly schedule and deadlines',
        icon: CalendarIcon,
        badge: 'Calendar',
        badgeColor: 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        execute: () => navigate('/calendar'),
      },
      {
        id: 'slash-habits',
        command: '/habits',
        label: '/habits',
        title: 'Go to Habit Tracker',
        subtitle: 'Check streaks and daily routines',
        icon: Flame,
        badge: 'Habits',
        badgeColor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        execute: () => navigate('/habits'),
      },
      {
        id: 'slash-wrap',
        command: '/wrap',
        label: '/wrap',
        title: 'Weekly Productivity Wrap',
        subtitle: 'Open Spotify-style 7-day deep work heatmap and analytics',
        icon: Trophy,
        badge: 'Wrap',
        badgeColor: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border-purple-200 dark:border-purple-800',
        execute: () => {
          navigate('/dashboard');
          setTimeout(() => window.dispatchEvent(new CustomEvent('seyal_open_weekly_wrap')), 150);
        },
      },
      {
        id: 'slash-settings',
        command: '/settings',
        label: '/settings (or /profile)',
        title: 'Account Settings',
        subtitle: 'Manage profile, subscription plan, and password',
        icon: Settings,
        badge: 'Account',
        badgeColor: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border-slate-200 dark:border-zinc-700',
        execute: () => navigate('/profile'),
      },
    ];
  }, [isDark, soundEnabled, toggleTheme, setSoundEnabled, toast, navigate, teams, switchWorkspace]);

  // Aggregate and filter results with Power Search Syntax & Relevance scoring
  const filteredResults = useMemo(() => {
    const q = cleanQuery.toLowerCase();
    const isSlashMode = query.startsWith('/');
    const items = [];

    // 1. SLASH COMMANDS (When typing /)
    if (isSlashMode || activeTab === 'actions') {
      const slashTerm = query.slice(1).split(' ')[0].toLowerCase();
      const slashArg = query.includes(' ') ? query.slice(query.indexOf(' ') + 1) : '';

      slashCommands.forEach((cmd) => {
        const match = !slashTerm || cmd.command.slice(1).toLowerCase().startsWith(slashTerm) || cmd.title.toLowerCase().includes(slashTerm);
        if (match) {
          items.push({
            score: 1000,
            id: cmd.id,
            type: 'action',
            title: cmd.title,
            subtitle: `${cmd.label} • ${cmd.subtitle}`,
            icon: cmd.icon,
            badge: cmd.badge,
            badgeColor: cmd.badgeColor,
            data: cmd,
            run: () => cmd.execute(slashArg),
          });
        }
      });

      if (isSlashMode) return items;
    }

    // Helper for computing match score
    const getMatchScore = (title, extraTokens = '') => {
      if (!q) return 1;
      const lowerTitle = (title || '').toLowerCase();
      if (lowerTitle === q) return 100;
      if (lowerTitle.startsWith(q)) return 85;
      if (lowerTitle.includes(q)) return 60;
      if (extraTokens && extraTokens.includes(q)) return 35;
      return 0;
    };

    // 2. NOTES
    if (activeTab === 'all' || activeTab === 'notes') {
      notes.forEach((note) => {
        // Apply Power Syntax filters
        if (filters.isPinned !== null && Boolean(note.isPinned) !== filters.isPinned) return;
        if (filters.tag && !(note.tags || []).some((t) => t.toLowerCase() === filters.tag)) return;
        if (filters.isDone !== null) return; // Notes do not have done status

        const extra = `${note.content || ''} ${note.folder || ''} ${(note.tags || []).join(' ')} ${note.team?.name || ''}`.toLowerCase();
        const score = getMatchScore(note.title, extra);
        if (score > 0) {
          items.push({
            score,
            id: `note-${note._id}`,
            entityId: note._id,
            type: 'note',
            title: note.title || 'Untitled Note',
            subtitle: note.content ? note.content.slice(0, 110).replace(/#+|\*+|`+/g, '') : (note.folder || 'Personal Document'),
            icon: FileText,
            badge: note.folder || (note.team ? 'Team Note' : note.isShared ? 'Shared' : 'Note'),
            badgeColor: 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300 border-blue-200 dark:border-blue-800',
            date: note.updatedAt ? new Date(note.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : null,
            data: note,
            run: () => navigate(`/notes?id=${note._id}`),
          });
        }
      });

      // 3C. Team Milestones & Releases
      milestones.forEach((m) => {
        const score = getMatchScore(m.title, (m.description || '').toLowerCase());
        if (score > 0) {
          const teamId = m.team?._id || m.team;
          const teamName = m.team?.name || 'Team Workspace';
          const readableStatus = (m.status || 'in_progress').replace('_', ' ').toUpperCase();
          items.push({
            score: score + 5,
            id: `milestone-${m._id}`,
            entityId: m._id,
            type: 'milestone',
            title: m.title,
            subtitle: m.description ? m.description.slice(0, 95) : `${teamName} • Project Milestone • ${readableStatus}`,
            icon: Target,
            badge: `${teamName} • ${readableStatus}`,
            badgeColor: 'bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300 border-purple-200 dark:border-purple-800',
            date: m.targetDate ? new Date(m.targetDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : null,
            data: m,
            run: () => {
              if (teamId) switchWorkspace('team', teamId);
              navigate(`/todos?view=milestones`);
            },
          });
        }
      });
    }

    // 3. TODOS & TEAM TASKS
    if (activeTab === 'all' || activeTab === 'todos') {
      // 3A. Team Workspace Kanban Tasks
      teamTasks.forEach((task) => {
        const isDone = task.status === 'done';
        if (filters.isDone !== null && isDone !== filters.isDone) return;
        if (filters.priority && (task.priority || 'medium').toLowerCase() !== filters.priority) return;
        if (filters.assignedToMe && task.assignedTo?.user?.toString() !== user?._id && task.assignedTo?.email?.toLowerCase() !== user?.email?.toLowerCase()) return;
        if (filters.tag && !(task.labels || []).some((l) => (l.name || l).toLowerCase() === filters.tag)) return;

        const extra = `${task.description || ''} ${task.assignedTo?.name || ''} ${task.assignedTo?.email || ''} ${(task.labels || []).join(' ')} ${(task.subtasks || []).map((s) => s.title).join(' ')} ${(task.comments || []).map((c) => c.content).join(' ')} ${task.team?.name || ''} ${task.status || ''} ${task.priority || ''}`.toLowerCase();
        const score = getMatchScore(task.title, extra);

        if (score > 0) {
          const teamId = task.team?._id || task.team;
          const teamName = task.team?.name || 'Team Workspace';
          const readableStatus = (task.status || 'todo').replace('_', ' ').toUpperCase();

          items.push({
            score,
            id: `team-task-${task._id}`,
            entityId: task._id,
            type: 'todo',
            title: task.title,
            subtitle: task.description
              ? task.description.slice(0, 95)
              : `${teamName} • ${task.assignedTo?.name || 'Unassigned'} • ${readableStatus}`,
            icon: isDone ? CheckCircle2 : CheckSquare,
            badge: `${teamName} • ${readableStatus}`,
            badgeColor: isDone
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : task.priority === 'urgent'
              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border-rose-200 dark:border-rose-800'
              : task.priority === 'high'
              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border-amber-200 dark:border-amber-800'
              : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
            date: task.deadline ? new Date(task.deadline).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : null,
            data: task,
            run: () => {
              if (teamId) switchWorkspace('team', teamId);
              navigate(`/todos?id=${task._id}`);
            },
          });
        }
      });

      // 3B. Personal Tasks
      todos.forEach((todo) => {
        const isDone = Boolean(todo.completed);
        if (filters.isDone !== null && isDone !== filters.isDone) return;
        if (filters.priority && (todo.priority || 'medium').toLowerCase() !== filters.priority) return;
        if (filters.isPinned !== null && Boolean(todo.isImportant) !== filters.isPinned) return;
        if (filters.tag && (todo.category || '').toLowerCase() !== filters.tag && !(todo.tags || []).some((t) => t.toLowerCase() === filters.tag)) return;

        const extra = `${todo.description || ''} ${todo.category || ''} ${todo.notes || ''} ${(todo.tags || []).join(' ')} ${(todo.subtasks || []).map((s) => s.text || s.title).join(' ')} ${todo.priority || ''}`.toLowerCase();
        const score = getMatchScore(todo.title, extra);

        if (score > 0) {
          items.push({
            score,
            id: `todo-${todo._id}`,
            entityId: todo._id,
            type: 'todo',
            title: todo.title,
            subtitle: todo.description
              ? todo.description.slice(0, 95)
              : todo.notes
              ? todo.notes.slice(0, 95)
              : `Personal • ${todo.category || 'General'} • ${todo.priority || 'medium'} priority`,
            icon: isDone ? CheckCircle2 : CheckSquare,
            badge: isDone ? 'Personal • Done' : `Personal • ${todo.priority ? todo.priority.toUpperCase() : 'TASK'}`,
            badgeColor: isDone
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : todo.priority === 'urgent' || todo.priority === 'high'
              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border-rose-200 dark:border-rose-800'
              : 'bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300 border-purple-200 dark:border-purple-800',
            date: todo.dueDate ? new Date(todo.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : null,
            data: todo,
            run: () => {
              switchWorkspace('personal');
              navigate(`/todos?id=${todo._id}`);
            },
          });
        }
      });

      // 3C. Team Milestones & Releases
      milestones.forEach((m) => {
        const score = getMatchScore(m.title, (m.description || '').toLowerCase());
        if (score > 0) {
          const teamId = m.team?._id || m.team;
          const teamName = m.team?.name || 'Team Workspace';
          const readableStatus = (m.status || 'in_progress').replace('_', ' ').toUpperCase();
          items.push({
            score: score + 5,
            id: `milestone-${m._id}`,
            entityId: m._id,
            type: 'milestone',
            title: m.title,
            subtitle: m.description ? m.description.slice(0, 95) : `${teamName} • Project Milestone • ${readableStatus}`,
            icon: Target,
            badge: `${teamName} • ${readableStatus}`,
            badgeColor: 'bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300 border-purple-200 dark:border-purple-800',
            date: m.targetDate ? new Date(m.targetDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : null,
            data: m,
            run: () => {
              if (teamId) switchWorkspace('team', teamId);
              navigate(`/todos?view=milestones`);
            },
          });
        }
      });
    }

    // 4. HABITS
    if (activeTab === 'all' || activeTab === 'habits') {
      if (!filters.isDone && filters.priority === null && !filters.assignedToMe) {
        habits.forEach((habit) => {
          const habitTitle = habit.name || habit.title || 'Habit';
          const score = getMatchScore(habitTitle, (habit.description || '').toLowerCase());
          if (score > 0) {
            items.push({
              score,
              id: `habit-${habit._id}`,
              entityId: habit._id,
              type: 'habit',
              title: habitTitle,
              subtitle: habit.description || `${habit.streak || 0} day streak • ${habit.frequency || 'daily'}`,
              icon: Flame,
              badge: `${habit.streak || 0}d Streak`,
              badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
              data: habit,
              run: () => navigate('/habits'),
            });
          }
        });
      }
    }

    // 5. EVENTS
    if (activeTab === 'all' || activeTab === 'events') {
      if (!filters.isDone && filters.priority === null && !filters.assignedToMe) {
        events.forEach((ev) => {
          const score = getMatchScore(ev.title, `${ev.category || ''} ${ev.meetingType || ''}`.toLowerCase());
          if (score > 0) {
            items.push({
              score,
              id: `event-${ev._id}`,
              entityId: ev._id,
              type: 'event',
              title: ev.title,
              subtitle: ev.startDate ? new Date(ev.startDate).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : (ev.category || 'Calendar Event'),
              icon: CalendarIcon,
              badge: ev.category || 'EVENT',
              badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border-amber-200 dark:border-amber-800',
              data: ev,
              run: () => navigate('/calendar'),
            });
          }
        });
      }
    }

    // 6. ALARMS & REMINDERS
    if (activeTab === 'all' || activeTab === 'alarms') {
      if (!filters.isDone && filters.priority === null && !filters.assignedToMe) {
        alarms.forEach((alarm) => {
          const score = getMatchScore(alarm.label, (alarm.time || '').toLowerCase());
          if (score > 0) {
            items.push({
              score,
              id: `alarm-${alarm._id}`,
              entityId: alarm._id,
              type: 'alarm',
              title: alarm.label || 'Alarm',
              subtitle: `Daily chime at ${alarm.time} • ${alarm.isEnabled ? 'Active' : 'Disabled'}`,
              icon: AlarmClock,
              badge: alarm.time,
              badgeColor: 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border-rose-200 dark:border-rose-800',
              data: alarm,
              run: () => navigate('/alarms'),
            });
          }
        });

        reminders.forEach((rem) => {
          const score = getMatchScore(rem.title, '');
          if (score > 0) {
            items.push({
              score,
              id: `reminder-${rem._id}`,
              entityId: rem._id,
              type: 'reminder',
              title: rem.title,
              subtitle: rem.datetime ? new Date(rem.datetime).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Reminder',
              icon: Bell,
              badge: rem.isCompleted ? 'Done' : 'REMINDER',
              badgeColor: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
              data: rem,
              run: () => navigate('/reminders'),
            });
          }
        });
      }
    }

    // Sort by relevance score descending
    items.sort((a, b) => b.score - a.score);

    // Prepend Natural Language Quick-Add action when query has a valid task title
    if (parsedQuickTask.title && parsedQuickTask.title.length >= 2 && !isSlashMode) {
      const isTeam = Boolean(activeTeamId);
      items.unshift({
        score: 99999,
        id: 'quick-action-natural-task',
        isQuickAdd: true,
        type: 'quick-add',
        title: `Create Task: "${parsedQuickTask.title}"`,
        subtitle: `⚡ Quick Add • ${
          parsedQuickTask.dueLabel ? `📅 ${parsedQuickTask.dueLabel} • ` : ''
        }${
          parsedQuickTask.priority !== 'medium' ? `⚡ ${parsedQuickTask.priority.toUpperCase()} • ` : ''
        }${parsedQuickTask.assignee ? `👤 @${parsedQuickTask.assignee} • ` : ''}${
          parsedQuickTask.tag ? `🏷️ #${parsedQuickTask.tag} • ` : ''
        }${isTeam ? 'Team Kanban' : 'Personal Tasks'} • Press Enter ↵`,
        icon: Zap,
        badge: '↵ Create',
        badgeColor: 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-black shadow-xs',
        run: handleExecuteQuickAdd,
        parsed: parsedQuickTask,
      });
    }

    return items.slice(0, 60);
  }, [
    cleanQuery,
    query,
    filters,
    parsedQuickTask,
    activeTeamId,
    activeTab,
    notes,
    todos,
    teamTasks,
    habits,
    events,
    alarms,
    reminders,
    slashCommands,
    user,
    navigate,
    switchWorkspace,
  ]);

  // Active selected item for the Peek View Preview Pane
  const selectedItem = useMemo(() => {
    return filteredResults[selectedIndex] || filteredResults[0] || null;
  }, [filteredResults, selectedIndex]);

  // Adjust selection if out of bounds
  useEffect(() => {
    if (selectedIndex >= filteredResults.length) {
      setSelectedIndex(Math.max(0, filteredResults.length - 1));
    }
  }, [filteredResults.length, selectedIndex]);

  // Scroll active item into view
  useEffect(() => {
    if (!resultsContainerRef.current) return;
    const activeEl = resultsContainerRef.current.querySelector(`[data-index="${selectedIndex}"]`);
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  // Keyboard navigation & Shortcuts (Arrows, Enter, Space for inline toggle)
  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < filteredResults.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : filteredResults.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const current = filteredResults[selectedIndex];
      if (current && current.run) {
        sounds.playClick();
        recordRecentSearch(query);
        recordRecentItem(current);
        onClose();
        current.run();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === ' ' && e.ctrlKey) {
      // Ctrl + Space to inline toggle completion of current task / habit
      e.preventDefault();
      const current = filteredResults[selectedIndex];
      if (current && (current.type === 'todo' || current.type === 'habit')) {
        handleInlineToggleItem(e, current);
      }
    }
  };

  // Match highlighter helper with context extraction
  const highlightMatch = (text, term) => {
    if (!text) return '';
    if (!term || term.startsWith('/')) return text;

    const idx = text.toLowerCase().indexOf(term.toLowerCase());
    if (idx === -1) return text;

    const before = text.slice(0, idx);
    const match = text.slice(idx, idx + term.length);
    const after = text.slice(idx + term.length);

    return (
      <>
        {before}
        <mark className="bg-purple-200 dark:bg-purple-900/70 text-purple-900 dark:text-purple-200 rounded px-0.5 font-bold">
          {match}
        </mark>
        {after}
      </>
    );
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-start justify-center p-2 sm:p-4 md:p-8 lg:p-12 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] h-[660px] transition-all"
      >
        {/* Top Brand Accent Line */}
        <div className="h-1 w-full bg-gradient-to-r from-purple-500 via-indigo-500 via-pink-500 to-amber-400" />

        {/* 1. SEARCH HEADER INPUT BAR */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-zinc-800 flex items-center gap-3.5 bg-white dark:bg-zinc-900 shrink-0">
          <Search size={22} className="text-purple-600 dark:text-purple-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search notes, tasks, habits, commands (or type / for actions, is:done, @me, #tag)..."
            className="w-full bg-transparent text-sm sm:text-base font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none"
          />
          {query ? (
            <button
              onClick={() => {
                setQuery('');
                setSelectedIndex(0);
                if (inputRef.current) inputRef.current.focus();
              }}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
              title="Clear search"
            >
              <X size={16} />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center px-2 py-1 text-[10px] font-mono font-bold text-slate-400 dark:text-zinc-500 bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded shadow-2xs">
              ESC
            </kbd>
          )}
        </div>

        {/* 2. ACTIVE SYNTAX FILTER PILLS */}
        {hasActiveFilters && (
          <div className="px-4 py-2 bg-purple-50/70 dark:bg-purple-950/30 border-b border-purple-100 dark:border-purple-900/50 flex items-center gap-2 overflow-x-auto text-xs shrink-0">
            <span className="font-bold text-purple-700 dark:text-purple-300 text-[11px] flex items-center gap-1 shrink-0">
              <Filter size={12} /> Filters:
            </span>
            {filters.isDone !== null && (
              <span className="px-2 py-0.5 rounded-lg bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 text-[10px] font-bold">
                Status: {filters.isDone ? 'Completed' : 'Pending'}
              </span>
            )}
            {filters.priority && (
              <span className="px-2 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 text-[10px] font-bold uppercase">
                ⚡ {filters.priority}
              </span>
            )}
            {filters.assignedToMe && (
              <span className="px-2 py-0.5 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 text-[10px] font-bold">
                👤 Assigned to Me
              </span>
            )}
            {filters.isPinned && (
              <span className="px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                ⭐ Important / Pinned
              </span>
            )}
            {filters.tag && (
              <span className="px-2 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 text-[10px] font-bold">
                🏷️ #{filters.tag}
              </span>
            )}
            <button
              onClick={() => setQuery(cleanQuery)}
              className="text-[10px] text-purple-600 dark:text-purple-400 underline hover:text-purple-800 ml-auto shrink-0"
            >
              Clear filters
            </button>
          </div>
        )}

        {/* 3. NATURAL LANGUAGE QUICK ADD BAR */}
        {parsedQuickTask.title && parsedQuickTask.isCommand && (
          <div className="px-4 py-2 bg-gradient-to-r from-purple-50 via-indigo-50/50 to-pink-50/30 dark:from-purple-950/40 dark:via-indigo-950/30 dark:to-pink-950/20 border-b border-purple-200/60 dark:border-purple-800/60 flex items-center justify-between gap-3 animate-in fade-in duration-100 shrink-0">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <span className="flex items-center gap-1 text-xs font-black text-purple-700 dark:text-purple-300 shrink-0">
                <Zap size={14} className="fill-current text-purple-600 dark:text-purple-400" />
                <span>Quick Add:</span>
              </span>
              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                "{parsedQuickTask.title}"
              </span>
              {parsedQuickTask.dueLabel && (
                <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 shadow-2xs">
                  📅 {parsedQuickTask.dueLabel}
                </span>
              )}
              {parsedQuickTask.priority !== 'medium' && (
                <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 uppercase shadow-2xs">
                  ⚡ {parsedQuickTask.priority}
                </span>
              )}
              {parsedQuickTask.assignee && (
                <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 shadow-2xs">
                  👤 @{parsedQuickTask.assignee}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleExecuteQuickAdd}
              className="shrink-0 px-3 py-1 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-xs shadow-xs hover:scale-105 active:scale-95 transition flex items-center gap-1"
            >
              <span>Create Task</span>
              <CornerDownLeft size={12} />
            </button>
          </div>
        )}

        {/* 4. CATEGORY TABS BAR */}
        <div className="px-4 py-2 border-b border-slate-100 dark:border-zinc-800/80 bg-slate-50/80 dark:bg-zinc-900/60 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isCurrent = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setSelectedIndex(0);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                  isCurrent
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-200/60 dark:hover:bg-zinc-800'
                }`}
              >
                {Icon && <Icon size={13} className={isCurrent ? 'text-white' : tab.color} />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 5. SPLIT-PANE BODY (Left: List, Right: Peek Preview) */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* LEFT COLUMN: Search Results & Zero-State List */}
          <div
            ref={resultsContainerRef}
            className="flex-1 w-full md:w-[56%] overflow-y-auto p-2 divide-y divide-slate-100 dark:divide-zinc-800/60 border-r border-slate-100 dark:border-zinc-800"
          >
            {/* Zero State: Show Recent Searches & Quick Jumps when query is empty */}
            {query === '' && activeTab === 'all' && (
              <div className="p-3 space-y-4 mb-2">
                {/* Recent Search Queries */}
                {recentSearches.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
                      <span className="flex items-center gap-1">
                        <History size={12} /> Recent Searches
                      </span>
                      <button
                        onClick={handleClearRecentSearches}
                        className="text-[10px] text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300 normal-case"
                      >
                        Clear
                      </button>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {recentSearches.map((s, idx) => (
                        <button
                          key={idx}
                          onClick={() => {
                            setQuery(s);
                            setSelectedIndex(0);
                          }}
                          className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-purple-50 dark:hover:bg-purple-950 text-slate-700 dark:text-zinc-300 hover:text-purple-600 dark:hover:text-purple-400 text-xs font-medium transition flex items-center gap-1.5"
                        >
                          <Search size={11} className="text-slate-400" />
                          <span>{s}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quick Navigation Commands */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider block">
                    ⚡ Quick Power Filters
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {[
                      { label: 'is:done', filter: 'is:done' },
                      { label: 'is:pending', filter: 'is:pending' },
                      { label: 'priority:urgent', filter: 'priority:urgent' },
                      { label: '@me', filter: '@me' },
                      { label: '/note', filter: '/note ' },
                      { label: '/focus 25', filter: '/focus 25' },
                    ].map((btn, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          setQuery(btn.filter);
                          setSelectedIndex(0);
                        }}
                        className="px-2 py-0.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-[11px] font-mono text-slate-600 dark:text-zinc-400 hover:border-purple-400 hover:text-purple-600 dark:hover:text-purple-300 transition"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Results Rendering */}
            {loading ? (
              <div className="py-16 flex flex-col items-center justify-center text-slate-400 dark:text-zinc-500 gap-2">
                <div className="w-6 h-6 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                <span className="text-xs font-medium">Scanning workspace...</span>
              </div>
            ) : filteredResults.length === 0 ? (
              <div className="py-16 text-center text-slate-500 dark:text-zinc-400 text-xs space-y-1.5">
                <p className="font-bold text-slate-700 dark:text-zinc-200 text-sm">
                  No matches found for "{query}"
                </p>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                  Try power filters like <code className="font-mono bg-slate-100 dark:bg-zinc-800 px-1 py-0.5 rounded">is:done</code>, <code className="font-mono bg-slate-100 dark:bg-zinc-800 px-1 py-0.5 rounded">@me</code>, or slash commands like <code className="font-mono bg-slate-100 dark:bg-zinc-800 px-1 py-0.5 rounded">/note</code>
                </p>
              </div>
            ) : (
              filteredResults.map((item, idx) => {
                const Icon = item.icon || FileText;
                const isSelected = idx === selectedIndex;

                return (
                  <div
                    key={item.id}
                    data-index={idx}
                    onClick={() => {
                      sounds.playClick();
                      recordRecentSearch(query);
                      recordRecentItem(item);
                      onClose();
                      if (item.run) item.run();
                    }}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`p-3 rounded-2xl flex items-center justify-between gap-3 cursor-pointer transition ${
                      isSelected
                        ? 'bg-purple-50 dark:bg-purple-950/40 border border-purple-200/80 dark:border-purple-800/80 shadow-2xs'
                        : 'hover:bg-slate-50 dark:hover:bg-zinc-800/50 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {/* Icon */}
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                          item.isQuickAdd
                            ? 'bg-gradient-to-tr from-purple-600 to-indigo-600 text-white border-purple-500 shadow-xs'
                            : item.type === 'note'
                            ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900/50'
                            : item.type === 'todo'
                            ? 'bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-900/50'
                            : item.type === 'habit'
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/50'
                            : item.type === 'event'
                            ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900/50'
                            : item.type === 'alarm'
                            ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/50'
                            : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-900/50'
                        }`}
                      >
                        <Icon size={16} />
                      </div>

                      {/* Content */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                            {highlightMatch(item.title, cleanQuery)}
                          </span>
                          {item.badge && (
                            <span
                              className={`px-1.5 py-0.2 text-[9px] font-extrabold uppercase rounded-md border tracking-wider shrink-0 ${
                                item.badgeColor || 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </div>
                        {item.subtitle && (
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                            {highlightMatch(item.subtitle, cleanQuery)}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right Action Hint */}
                    <div className="flex items-center gap-2 shrink-0">
                      {/* Direct Inline Toggle button for Todo / Habit */}
                      {(item.type === 'todo' || item.type === 'habit') && (
                        <button
                          type="button"
                          onClick={(e) => handleInlineToggleItem(e, item)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition"
                          title="Toggle completion (Ctrl+Space)"
                        >
                          <CheckCircle2 size={15} />
                        </button>
                      )}

                      {item.date && (
                        <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-medium hidden sm:inline">
                          {item.date}
                        </span>
                      )}
                      {isSelected && (
                        <span className="flex items-center gap-1 text-[10px] font-bold text-purple-600 dark:text-purple-400 bg-white dark:bg-zinc-900 px-1.5 py-0.5 rounded border border-purple-200 dark:border-purple-800">
                          <CornerDownLeft size={10} /> {item.isQuickAdd ? 'Create' : 'Open'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* RIGHT COLUMN: Desktop Peek View Live Preview */}
          <div className="hidden md:flex md:w-[44%] bg-slate-50/70 dark:bg-zinc-950/70 p-5 flex-col overflow-y-auto">
            {selectedItem ? (
              <div className="space-y-4 animate-in fade-in duration-100">
                {/* Header Badge & Category */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-zinc-500 flex items-center gap-1">
                    <Eye size={12} /> {selectedItem.type.toUpperCase()} PREVIEW
                  </span>
                  {selectedItem.badge && (
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase border ${
                        selectedItem.badgeColor || 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {selectedItem.badge}
                    </span>
                  )}
                </div>

                {/* Title */}
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                    {selectedItem.title}
                  </h3>
                  {selectedItem.subtitle && (
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
                      {selectedItem.subtitle}
                    </p>
                  )}
                </div>

                {/* Specific Detail Previews based on Entity Type */}
                {selectedItem.type === 'note' && (
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-zinc-300">
                      <FileText size={14} className="text-blue-500" />
                      <span>Note Content Snippet</span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-zinc-400 max-h-48 overflow-y-auto leading-relaxed bg-slate-50 dark:bg-zinc-950 p-2.5 rounded-xl font-mono text-[11px]">
                      {selectedItem.data?.content ? (
                        highlightMatch(selectedItem.data.content.slice(0, 400), cleanQuery)
                      ) : (
                        <span className="italic text-slate-400">Blank note content</span>
                      )}
                    </div>
                    {selectedItem.data?.tags && selectedItem.data.tags.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-1">
                        {selectedItem.data.tags.map((t, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-semibold"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {selectedItem.type === 'todo' && (
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-3">
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2 rounded-xl bg-slate-50 dark:bg-zinc-950">
                        <span className="text-slate-400 block text-[10px]">Priority</span>
                        <span className="font-bold uppercase text-slate-800 dark:text-zinc-200">
                          ⚡ {selectedItem.data?.priority || 'Medium'}
                        </span>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-50 dark:bg-zinc-950">
                        <span className="text-slate-400 block text-[10px]">Status</span>
                        <span className="font-bold uppercase text-slate-800 dark:text-zinc-200">
                          {selectedItem.data?.status || (selectedItem.data?.completed ? 'Done' : 'Pending')}
                        </span>
                      </div>
                    </div>

                    {selectedItem.data?.deadline && (
                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-400">
                        <CalendarIcon size={13} className="text-purple-500" />
                        <span>Deadline: {new Date(selectedItem.data.deadline).toLocaleDateString()}</span>
                      </div>
                    )}

                    {selectedItem.data?.subtasks && selectedItem.data.subtasks.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          Subtasks ({selectedItem.data.subtasks.filter((s) => s.completed).length}/
                          {selectedItem.data.subtasks.length})
                        </span>
                        <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                          {selectedItem.data.subtasks.map((s, idx) => (
                            <div key={idx} className="flex items-center gap-2 text-xs text-slate-700 dark:text-zinc-300">
                              <span className={s.completed ? 'text-emerald-500 font-bold' : 'text-slate-400'}>
                                {s.completed ? '✓' : '○'}
                              </span>
                              <span className={s.completed ? 'line-through text-slate-400' : ''}>
                                {s.title || s.text}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {selectedItem.type === 'habit' && (
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-3">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300">
                      <div>
                        <span className="text-[10px] uppercase font-bold block">Current Consistency</span>
                        <span className="text-xl font-black">🔥 {selectedItem.data?.streak || 0} Days</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] uppercase font-bold block">Best Record</span>
                        <span className="text-sm font-bold">🏆 {selectedItem.data?.bestStreak || 0}d</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleInlineToggleItem(e, selectedItem)}
                      className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs transition"
                    >
                      Toggle Today's Checkin
                    </button>
                  </div>
                )}

                {selectedItem.type === 'action' && (
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-2 text-xs">
                    <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-zinc-200">
                      <Zap size={14} className="text-indigo-500" />
                      <span>Instant Command Trigger</span>
                    </div>
                    <p className="text-slate-600 dark:text-zinc-400 text-xs leading-relaxed">
                      Press <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 border text-[10px]">Enter</kbd> to execute this action immediately.
                    </p>
                  </div>
                )}

                {/* Primary Action Button */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      recordRecentSearch(query);
                      recordRecentItem(selectedItem);
                      onClose();
                      if (selectedItem.run) selectedItem.run();
                    }}
                    className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-sm transition flex items-center justify-center gap-1.5"
                  >
                    <span>{selectedItem.isQuickAdd ? 'Create Task' : 'Open / Execute'}</span>
                    <CornerDownLeft size={13} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 dark:text-zinc-600 text-xs text-center space-y-2 p-6">
                <Search size={32} className="opacity-40" />
                <p>Select any item from the left list to see its live peek preview.</p>
              </div>
            )}
          </div>
        </div>

        {/* 6. FOOTER SHORTCUT BAR */}
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-zinc-950 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400 select-none shrink-0">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 font-bold text-[9px] text-slate-700 dark:text-zinc-300">
                ↑
              </kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 font-bold text-[9px] text-slate-700 dark:text-zinc-300">
                ↓
              </kbd>{' '}
              Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 font-bold text-[9px] text-slate-700 dark:text-zinc-300">
                ↵
              </kbd>{' '}
              Open
            </span>
            <span className="hidden sm:inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 font-bold text-[9px] text-slate-700 dark:text-zinc-300">
                Ctrl+Space
              </kbd>{' '}
              Toggle Task/Habit
            </span>
            <span className="hidden md:inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 font-bold text-[9px] text-slate-700 dark:text-zinc-300">
                ESC
              </kbd>{' '}
              Close
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-purple-600 dark:text-purple-400 font-semibold text-[11px]">
            <Zap size={12} className="fill-current" />
            <span>Type "/" for instant actions, or "+task" for quick capture</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GlobalSearchModal;
