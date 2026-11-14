import React, { useState, useEffect, useRef, useMemo } from 'react';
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
  { id: 'actions', label: 'Actions', icon: Sparkles, color: 'text-indigo-500' },
];

// Module-level persistent cache for 0ms instant display across modal opens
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

export const GlobalSearchModal = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();
  const { soundEnabled, setSoundEnabled, toast } = useNotification();
  const { user } = useAuth();
  const { activeTeamId, switchWorkspace } = useWorkspace();

  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Natural language parsed task intent
  const parsedQuickTask = useMemo(() => parseNaturalLanguageTask(query), [query]);

  // Initialize immediately from persistent cache for 0ms initial paint
  const initialCache = getCachedSearchData();

  const [notes, setNotes] = useState(() => initialCache?.notes || []);
  const [todos, setTodos] = useState(() => initialCache?.todos || []);
  const [teamTasks, setTeamTasks] = useState(() => initialCache?.teamTasks || []);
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
        setHabits(cached.habits || []);
        setEvents(cached.events || []);
        setAlarms(cached.alarms || []);
        setReminders(cached.reminders || []);
        setLoading(false);
      }
    });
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

  // Background refresh function using the high-performance unified search snapshot
  const refreshSearchData = async (showLoadingSpinner = false) => {
    if (showLoadingSpinner) setLoading(true);
    try {
      const res = await api.getSearchSnapshot();
      const data = res.data || {};

      setNotes(data.notes || []);
      setTodos(data.todos || []);
      setTeamTasks(data.teamTasks || []);
      setHabits(data.habits || []);
      setEvents(data.events || []);
      setAlarms(data.alarms || []);
      setReminders(data.reminders || []);

      saveCachedSearchData(data);
    } catch (err) {
      console.warn('Unified snapshot failed, using fallback:', err);
      try {
        const [notesRes, todosRes, teamTasksRes, habitsRes, eventsRes, alarmsRes, remRes] =
          await Promise.allSettled([
            api.getNotes(),
            api.getTodos(),
            api.getAllTeamTasks(),
            api.getHabits(),
            api.getEvents(),
            api.getAlarms(),
            api.getReminders(),
          ]);

        const fallback = {
          notes: notesRes.status === 'fulfilled' ? notesRes.value?.data || [] : [],
          todos: todosRes.status === 'fulfilled' ? todosRes.value?.data || [] : [],
          teamTasks: teamTasksRes.status === 'fulfilled' ? teamTasksRes.value?.data || [] : [],
          habits: habitsRes.status === 'fulfilled' ? habitsRes.value?.data || [] : [],
          events: eventsRes.status === 'fulfilled' ? eventsRes.value?.data || [] : [],
          alarms: alarmsRes.status === 'fulfilled' ? alarmsRes.value?.data || [] : [],
          reminders: remRes.status === 'fulfilled' ? remRes.value?.data || [] : [],
        };

        setNotes(fallback.notes);
        setTodos(fallback.todos);
        setTeamTasks(fallback.teamTasks);
        setHabits(fallback.habits);
        setEvents(fallback.events);
        setAlarms(fallback.alarms);
        setReminders(fallback.reminders);

        saveCachedSearchData(fallback);
      } catch (fallbackErr) {}
    } finally {
      setLoading(false);
    }
  };

  // Revalidate on modal open without blocking the user
  useEffect(() => {
    if (!isOpen) return;

    setQuery('');
    setActiveTab('all');
    setSelectedIndex(0);

    // If cache already exists, revalidate silently; otherwise show loader
    const hasExistingCache = Boolean(getCachedSearchData());
    refreshSearchData(!hasExistingCache);

    const timer = setTimeout(() => {
      if (inputRef.current) inputRef.current.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [isOpen]);

  // Keep search cache in sync when tasks or notes are modified elsewhere in the app
  useEffect(() => {
    const handleSilentSync = () => refreshSearchData(false);
    window.addEventListener('seyal_team_tasks_updated', handleSilentSync);
    window.addEventListener('seyal_notes_updated', handleSilentSync);
    window.addEventListener('seyal_new_note', handleSilentSync);
    return () => {
      window.removeEventListener('seyal_team_tasks_updated', handleSilentSync);
      window.removeEventListener('seyal_notes_updated', handleSilentSync);
      window.removeEventListener('seyal_new_note', handleSilentSync);
    };
  }, []);

  // Quick Action Items
  const quickActions = useMemo(() => {
    return [
      {
        id: 'action-new-note',
        type: 'action',
        title: 'Create New Note',
        subtitle: 'Start a blank document or markdown note',
        icon: Plus,
        badge: 'Note',
        badgeColor: 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border-blue-200 dark:border-blue-800',
        run: () => {
          navigate('/notes');
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent('seyal_new_note'));
          }, 150);
        },
      },
      {
        id: 'action-new-task',
        type: 'action',
        title: 'Create New Task',
        subtitle: 'Add item to To-Do Manager',
        icon: Plus,
        badge: 'Task',
        badgeColor: 'bg-purple-100 text-purple-700 dark:bg-purple-950/70 dark:text-purple-300 border-purple-200 dark:border-purple-800',
        run: () => {
          navigate('/todos');
        },
      },
      {
        id: 'action-stopwatch',
        type: 'action',
        title: 'Precision Stopwatch',
        subtitle: 'Measure lap times with millisecond accuracy',
        icon: Timer,
        badge: 'Timer',
        badgeColor: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
        run: () => {
          navigate('/focus?tab=stopwatch');
        },
      },
      {
        id: 'action-focus',
        type: 'action',
        title: 'Start Pomodoro Focus Session',
        subtitle: '25-minute deep focus with ambient noise',
        icon: Timer,
        badge: 'Focus',
        badgeColor: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800',
        run: () => {
          navigate('/focus');
        },
      },
      {
        id: 'action-toggle-theme',
        type: 'action',
        title: `Switch to ${isDark ? 'Light' : 'Dark'} Mode`,
        subtitle: 'Toggle workspace visual contrast',
        icon: isDark ? Sun : Moon,
        badge: 'Appearance',
        badgeColor: 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        run: () => {
          toggleTheme();
          toast(`Switched to ${!isDark ? 'Dark' : 'Light'} theme`, 'info');
        },
      },
      {
        id: 'action-toggle-sound',
        type: 'action',
        title: soundEnabled ? 'Mute Sound Effects' : 'Enable Audio Feedback',
        subtitle: 'Toggle timer chimes and click sounds',
        icon: soundEnabled ? VolumeX : Volume2,
        badge: 'Audio',
        badgeColor: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border-slate-200 dark:border-zinc-700',
        run: () => {
          setSoundEnabled(!soundEnabled);
          toast(soundEnabled ? 'Audio feedback muted' : 'Audio feedback enabled', 'info');
        },
      },
      {
        id: 'action-nav-dashboard',
        type: 'action',
        title: 'Go to Dashboard Overview',
        subtitle: 'Widget metrics, active items & streaks',
        icon: BarChart3,
        badge: 'Nav',
        badgeColor: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border-slate-200 dark:border-zinc-700',
        run: () => navigate('/dashboard'),
      },
      {
        id: 'action-nav-calendar',
        type: 'action',
        title: 'Go to Calendar & Events',
        subtitle: 'Monthly schedules and deadlines',
        icon: CalendarIcon,
        badge: 'Nav',
        badgeColor: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border-slate-200 dark:border-zinc-700',
        run: () => navigate('/calendar'),
      },
      {
        id: 'action-nav-habits',
        type: 'action',
        title: 'Go to Habit Tracker',
        subtitle: 'Streaks and daily consistency',
        icon: Flame,
        badge: 'Nav',
        badgeColor: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border-slate-200 dark:border-zinc-700',
        run: () => navigate('/habits'),
      },
      {
        id: 'action-nav-alarms',
        type: 'action',
        title: 'Go to Alarms & Chimes',
        subtitle: 'Audio alarms and scheduled reminders',
        icon: AlarmClock,
        badge: 'Nav',
        badgeColor: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border-slate-200 dark:border-zinc-700',
        run: () => navigate('/alarms'),
      },
      {
        id: 'action-weekly-wrap',
        type: 'action',
        title: 'Weekly Productivity Wrap',
        subtitle: 'Spotify-style performance wrap, stats, and 7-day deep work heatmap',
        icon: Trophy,
        badge: 'Wrap',
        badgeColor: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border-purple-200 dark:border-purple-800',
        run: () => {
          navigate('/dashboard');
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent('seyal_open_weekly_wrap'));
          }, 150);
        },
      },
      {
        id: 'action-nav-profile',
        type: 'action',
        title: 'Account & Workspace Settings',
        subtitle: 'Manage profile, plan and password',
        icon: Settings,
        badge: 'Settings',
        badgeColor: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border-slate-200 dark:border-zinc-700',
        run: () => navigate('/profile'),
      },
    ];
  }, [isDark, soundEnabled, toggleTheme, setSoundEnabled, toast, navigate]);

  // Aggregate and filter results with relevance scoring and result capping (top 60)
  const filteredResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items = [];

    // Helper to compute match relevance score
    const getMatchScore = (title, extraTokens = '') => {
      if (!q) return 1;
      const lowerTitle = (title || '').toLowerCase();
      if (lowerTitle === q) return 100;
      if (lowerTitle.startsWith(q)) return 85;
      if (lowerTitle.includes(q)) return 60;
      if (extraTokens && extraTokens.includes(q)) return 35;
      return 0;
    };

    // 1. NOTES
    if (activeTab === 'all' || activeTab === 'notes') {
      notes.forEach((note) => {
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
            badge: note.folder || (note.isShared ? 'Shared' : 'Note'),
            badgeColor: 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300 border-blue-200 dark:border-blue-800',
            date: note.updatedAt ? new Date(note.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : null,
            run: () => navigate(`/notes?id=${note._id}`),
          });
        }
      });
    }

    // 2. TODOS (Team Tasks & Personal Tasks)
    if (activeTab === 'all' || activeTab === 'todos') {
      // 2A. Team Workspace Kanban Tasks
      teamTasks.forEach((task) => {
        const extra = `${task.description || ''} ${task.assignedTo?.name || ''} ${task.assignedTo?.email || ''} ${(task.labels || []).join(' ')} ${(task.subtasks || []).map((s) => s.title).join(' ')} ${(task.comments || []).map((c) => c.content).join(' ')} ${(task.linkedNotes || []).map((n) => n.title).join(' ')} ${task.team?.name || ''} ${task.status || ''} ${task.priority || ''}`.toLowerCase();
        const score = getMatchScore(task.title, extra);

        if (score > 0) {
          const teamId = task.team?._id || task.team;
          const teamName = task.team?.name || 'Team Workspace';
          const isDone = task.status === 'done';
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
            date: task.deadline
              ? new Date(task.deadline).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
              : null,
            run: () => {
              if (teamId) {
                switchWorkspace('team', teamId);
              }
              navigate(`/todos?id=${task._id}`);
            },
          });
        }
      });

      // 2B. Personal Tasks
      todos.forEach((todo) => {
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
            icon: todo.completed ? CheckCircle2 : CheckSquare,
            badge: todo.completed
              ? 'Personal • Done'
              : `Personal • ${todo.priority ? todo.priority.toUpperCase() : 'TASK'}`,
            badgeColor: todo.completed
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : todo.priority === 'urgent' || todo.priority === 'high'
              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border-rose-200 dark:border-rose-800'
              : 'bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300 border-purple-200 dark:border-purple-800',
            date: todo.dueDate
              ? new Date(todo.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
              : null,
            run: () => {
              switchWorkspace('personal');
              navigate(`/todos?id=${todo._id}`);
            },
          });
        }
      });
    }

    // 3. HABITS
    if (activeTab === 'all' || activeTab === 'habits') {
      habits.forEach((habit) => {
        const score = getMatchScore(habit.title, (habit.description || '').toLowerCase());
        if (score > 0) {
          items.push({
            score,
            id: `habit-${habit._id}`,
            entityId: habit._id,
            type: 'habit',
            title: habit.title,
            subtitle: habit.description || `${habit.streak || 0} day streak • ${habit.frequency || 'daily'}`,
            icon: Flame,
            badge: `${habit.streak || 0}d Streak`,
            badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
            run: () => navigate('/habits'),
          });
        }
      });
    }

    // 4. EVENTS
    if (activeTab === 'all' || activeTab === 'events') {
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
            run: () => navigate('/calendar'),
          });
        }
      });
    }

    // 5. ALARMS & REMINDERS
    if (activeTab === 'all' || activeTab === 'alarms') {
      alarms.forEach((alarm) => {
        const score = getMatchScore(alarm.label, (alarm.time || '').toLowerCase());
        if (score > 0) {
          items.push({
            score,
            id: `alarm-${alarm._id}`,
            entityId: alarm._id,
            type: 'alarm',
            title: alarm.label || 'Alarm',
            subtitle: `Scheduled daily chime at ${alarm.time} • ${alarm.isEnabled ? 'Active' : 'Disabled'}`,
            icon: AlarmClock,
            badge: alarm.time,
            badgeColor: 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border-rose-200 dark:border-rose-800',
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
            run: () => navigate('/reminders'),
          });
        }
      });
    }

    // 6. QUICK ACTIONS & NAVIGATION
    if (activeTab === 'all' || activeTab === 'actions') {
      quickActions.forEach((act) => {
        const score = getMatchScore(act.title, (act.subtitle || '').toLowerCase());
        if (score > 0) {
          items.push({ score: score + 5, ...act });
        }
      });
    }

    // Sort by relevance score descending and cap to top 60 items for blazing fast rendering
    items.sort((a, b) => b.score - a.score);

    // Prepend Natural Language Quick-Add action when query has a valid task title
    if (parsedQuickTask.title && parsedQuickTask.title.length >= 2) {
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
    query,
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
    quickActions,
    navigate,
    switchWorkspace,
  ]);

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

  // Keyboard navigation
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
        onClose();
        current.run();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  if (!isOpen) return null;

  // Highlight helper
  const highlightMatch = (text, term) => {
    if (!text) return '';
    if (!term) return text;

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

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-start justify-center p-3 sm:p-6 md:p-12 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh] transition-all"
      >
        {/* Top Multi-Color Brand Line */}
        <div className="h-1 w-full bg-gradient-to-r from-red-500 via-green-500 via-amber-400 to-blue-500" />

        {/* Search Header Bar */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-zinc-800 flex items-center gap-3.5">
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
            placeholder="Search notes, tasks, habits, calendar, actions... (or type to filter)"
            className="w-full bg-transparent text-base sm:text-lg font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none"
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

        {/* Smart Natural Language Quick-Add Card when intent is detected */}
        {parsedQuickTask.title && parsedQuickTask.isCommand && (
          <div className="px-4 py-2.5 bg-gradient-to-r from-purple-50 via-indigo-50/50 to-pink-50/30 dark:from-purple-950/40 dark:via-indigo-950/30 dark:to-pink-950/20 border-b border-purple-200/60 dark:border-purple-800/60 flex items-center justify-between gap-3 animate-in fade-in duration-100">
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
              {parsedQuickTask.tag && (
                <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 shadow-2xs">
                  🏷️ #{parsedQuickTask.tag}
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

        {/* Filter Category Pills */}
        <div className="px-4 py-2.5 border-b border-slate-100 dark:border-zinc-800/80 bg-slate-50/80 dark:bg-zinc-900/60 flex items-center gap-2 overflow-x-auto no-scrollbar">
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

        {/* Results List */}
        <div
          ref={resultsContainerRef}
          className="flex-1 overflow-y-auto p-2 divide-y divide-slate-100 dark:divide-zinc-800/60"
        >
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-400 dark:text-zinc-500 gap-2">
              <div className="w-6 h-6 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs font-medium">Scanning workspace...</span>
            </div>
          ) : filteredResults.length === 0 ? (
            <div className="py-12 text-center text-slate-500 dark:text-zinc-400 text-xs space-y-1">
              <p className="font-semibold text-slate-700 dark:text-zinc-200">
                No matching results found for "{query}"
              </p>
              <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                Try searching for note titles, todo categories, habit names, or quick actions.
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
                    onClose();
                    if (item.run) item.run();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`p-3 rounded-xl flex items-center justify-between gap-3 cursor-pointer transition ${
                    isSelected
                      ? 'bg-purple-50 dark:bg-purple-950/40 border border-purple-200/80 dark:border-purple-800/80 shadow-2xs'
                      : 'hover:bg-slate-50 dark:hover:bg-zinc-800/50 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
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

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                          {highlightMatch(item.title, query)}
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
                          {highlightMatch(item.subtitle, query)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.date && (
                      <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-medium hidden sm:inline">
                        {item.date}
                      </span>
                    )}
                    {isSelected && (
                      <span className="flex items-center gap-1 text-[10px] font-bold text-purple-600 dark:text-purple-400 bg-white dark:bg-zinc-900 px-1.5 py-0.5 rounded border border-purple-200 dark:border-purple-800">
                        <CornerDownLeft size={10} /> {item.isQuickAdd ? 'Create' : 'Jump'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Shortcut Bar */}
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-zinc-950 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400 select-none">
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
              Select / Quick Add
            </span>
            <span className="hidden sm:inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 font-bold text-[9px] text-slate-700 dark:text-zinc-300">
                ESC
              </kbd>{' '}
              Close
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-purple-600 dark:text-purple-400 font-semibold text-[11px]">
            <Zap size={12} className="fill-current" />
            <span>Type "+task title Friday !urgent" to quick add</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GlobalSearchModal;
