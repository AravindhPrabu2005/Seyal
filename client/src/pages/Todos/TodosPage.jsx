import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  CheckSquare,
  Plus,
  Search,
  CheckCircle2,
  Circle,
  Calendar as CalendarIcon,
  Trash2,
  X,
  LayoutGrid,
  List,
  Sun,
  Star,
  Clock,
  Repeat,
  Bell,
  Tag,
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  FolderPlus,
  Sparkles,
  Check,
  MoreVertical,
  Flame,
  Layers,
  BookOpen,
  Moon,
  PartyPopper,
  CheckCheck,
  Wand2,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  FileText,
  Copy,
  Download,
  Play,
  Timer,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { api } from '../../api';
import { useNotification } from '../../context/NotificationContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { sounds } from '../../utils/audio';
import { parseNaturalLanguageTask } from '../../utils/nlpTaskParser';
import { TeamTodosView } from '../../components/Teams/TeamTodosView';

// Microsoft To Do Smart Views
const SMART_VIEWS = [
  { id: 'my_day', label: 'My Day', icon: Sun, color: 'text-amber-500' },
  { id: 'important', label: 'Important', icon: Star, color: 'text-amber-400' },
  { id: 'planned', label: 'Planned', icon: CalendarIcon, color: 'text-indigo-500' },
  { id: 'all', label: 'All Tasks', icon: Layers, color: 'text-purple-500' },
  { id: 'completed', label: 'Completed', icon: CheckCircle2, color: 'text-emerald-500' },
];

export const TodosPage = () => {
  const { workspaceType } = useWorkspace();
  const isTeamWorkspace = workspaceType === 'team' || workspaceType === 'enterprise';

  if (isTeamWorkspace) {
    return <TeamTodosView />;
  }

  const { toast } = useNotification();
  const location = useLocation();
  const navigate = useNavigate();
  const [todos, setTodos] = useState([]);
  const [loading, setLoading] = useState(true);

  // Connected App state (Habits & Notes)
  const [habits, setHabits] = useState([]);
  const [notesList, setNotesList] = useState([]);

  // Active Navigation: smart view ('my_day', 'important', 'planned', 'all', 'completed') or custom category
  const [activeView, setActiveView] = useState('my_day');
  const [search, setSearch] = useState('');
  const [selectedPriority, setSelectedPriority] = useState('All');

  // Microsoft To Do Sliding Detail Drawer
  const [activeTodoId, setActiveTodoId] = useState(null);
  const [activeStepInput, setActiveStepInput] = useState('');

  // Handle URL navigation (e.g., from Global Search /todos?id=xyz)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const id = params.get('id');
    const view = params.get('view');
    if (id) {
      setActiveTodoId(id);
      setActiveView('all');
    } else if (view) {
      setActiveView(view);
    }
  }, [location.search]);

  // Quick-Add Bar State (Microsoft To Do style)
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDueDate, setQuickDueDate] = useState('');
  const [quickIsMyDay, setQuickIsMyDay] = useState(false);
  const [quickIsImportant, setQuickIsImportant] = useState(false);
  const [quickCategory, setQuickCategory] = useState('Work');
  const [quickPriority, setQuickPriority] = useState('medium');
  const [quickRepeat, setQuickRepeat] = useState('none');
  const quickInputRef = useRef(null);

  // Custom Categories / Lists
  const [customLists, setCustomLists] = useState(() => {
    try {
      const saved = localStorage.getItem('seyal_todo_lists');
      return saved ? JSON.parse(saved) : ['Work', 'Personal', 'Shopping', 'Study', 'Health'];
    } catch (e) {
      return ['Work', 'Personal', 'Shopping', 'Study', 'Health'];
    }
  });
  const [newListName, setNewListName] = useState('');
  const [showNewListModal, setShowNewListModal] = useState(false);
  const [showPlanMyDayModal, setShowPlanMyDayModal] = useState(false);
  const [showEveningReviewModal, setShowEveningReviewModal] = useState(false);
  const [showStandupModal, setShowStandupModal] = useState(false);
  const [standupMarkdown, setStandupMarkdown] = useState('');

  // Sorting: 'manual' | 'priority' | 'due_date' | 'alphabetical' | 'created'
  const [sortBy, setSortBy] = useState('manual');
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc' | 'desc'
  const [showCompletedSection, setShowCompletedSection] = useState(false);

  // Expandable subtask checklists on cards: { [todoId]: boolean }
  const [expandedCardSubtasks, setExpandedCardSubtasks] = useState({});
  const [cardNewStepInput, setCardNewStepInput] = useState({});

  // Suggestions for Plan My Day: uncompleted tasks not yet in My Day
  const suggestedTasks = todos
    .filter((t) => !t.completed && !t.isMyDay)
    .sort((a, b) => {
      const pMap = { urgent: 4, high: 3, medium: 2, low: 1 };
      const pDiff = (pMap[b.priority] || 2) - (pMap[a.priority] || 2);
      if (pDiff !== 0) return pDiff;
      if (a.dueDate && b.dueDate) return new Date(a.dueDate) - new Date(b.dueDate);
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return 0;
    });

  // Tasks for Evening Review
  const completedToday = todos.filter((t) => t.completed && t.isMyDay);
  const pendingMyDay = todos.filter((t) => !t.completed && t.isMyDay);

  const handleAddAllSuggestions = async () => {
    sounds.playSuccess();
    const batch = suggestedTasks.slice(0, 10);
    try {
      const results = await Promise.all(
        batch.map((t) => api.updateTodo(t._id, { isMyDay: true }))
      );
      setTodos((prev) => {
        const map = new Map(results.map((r) => [r.data._id, r.data]));
        return prev.map((t) => (map.has(t._id) ? map.get(t._id) : t));
      });
      toast(`Added ${batch.length} priority tasks to My Day! ☀️`, 'success');
      setShowPlanMyDayModal(false);
    } catch (err) {
      toast('Failed to update tasks', 'error');
    }
  };

  const handleClearMyDayPending = async () => {
    sounds.playClick();
    try {
      const results = await Promise.all(
        pendingMyDay.map((t) => api.updateTodo(t._id, { isMyDay: false }))
      );
      setTodos((prev) => {
        const map = new Map(results.map((r) => [r.data._id, r.data]));
        return prev.map((t) => (map.has(t._id) ? map.get(t._id) : t));
      });
      toast('Unfinished tasks moved back to backlog for a fresh start tomorrow! 🌙', 'success');
      setShowEveningReviewModal(false);
    } catch (err) {
      toast('Failed to update tasks', 'error');
    }
  };

  const handleCompleteAllMyDayPending = async () => {
    sounds.playCelebration();
    confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
    try {
      const results = await Promise.all(
        pendingMyDay.map((t) => api.updateTodo(t._id, { completed: true }))
      );
      setTodos((prev) => {
        const map = new Map(results.map((r) => [r.data._id, r.data]));
        return prev.map((t) => (map.has(t._id) ? map.get(t._id) : t));
      });
      toast('All pending tasks marked completed! Spectacular job today! 🏆', 'success');
      setShowEveningReviewModal(false);
    } catch (err) {
      toast('Failed to complete tasks', 'error');
    }
  };

  const fetchTodos = async () => {
    try {
      setLoading(true);
      const res = await api.getTodos();
      setTodos(res.data || []);
    } catch (err) {
      toast('Failed to load todos', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTodos();
    api.getHabits().then((r) => setHabits(r.data || [])).catch(() => {});
    api.getNotes().then((r) => setNotesList(r.data || [])).catch(() => {});

    const handleUpdate = () => {
      fetchTodos();
      api.getHabits().then((r) => setHabits(r.data || [])).catch(() => {});
    };
    window.addEventListener('seyal_todos_updated', handleUpdate);
    return () => window.removeEventListener('seyal_todos_updated', handleUpdate);
  }, []);

  // Connected Habit Toggle from My Day
  const handleToggleHabitToday = (habitId, e) => {
    e?.stopPropagation();
    sounds.playClick();
    const todayStr = new Date().toISOString().slice(0, 10);
    const habit = habits.find((h) => h._id === habitId);
    if (!habit) return;

    const completed = habit.completedDates || [];
    const wasCompleted = completed.includes(todayStr);
    const updatedDates = wasCompleted
      ? completed.filter((d) => d !== todayStr)
      : [...completed, todayStr];

    // Instant optimistic update
    setHabits((prev) =>
      prev.map((h) => (h._id === habitId ? { ...h, completedDates: updatedDates } : h))
    );
    if (!wasCompleted) {
      sounds.playSuccess();
      confetti({ particleCount: 35, spread: 60, origin: { y: 0.7 } });
      toast('Habit logged for today! 🌿', 'success');
    }

    api
      .toggleHabitDate(habitId, todayStr)
      .then((res) => {
        if (res?.data) {
          setHabits((prev) => prev.map((h) => (h._id === habitId ? res.data : h)));
          window.dispatchEvent(new CustomEvent('seyal_dashboard_updated'));
        }
      })
      .catch(() => {
        setHabits((prev) => prev.map((h) => (h._id === habitId ? habit : h)));
        toast('Failed to update habit', 'error');
      });
  };

  // Connected Note Creator from Task Drawer
  const handleCreateLinkedNote = async (todo) => {
    sounds.playClick();
    try {
      const res = await api.createNote({
        title: `Task Spec: ${todo.title}`,
        content: `<h2>📋 Task Spec: ${todo.title}</h2>
<p><strong>Category:</strong> ${todo.category || 'General'} • <strong>Priority:</strong> ${todo.priority || 'Medium'}</p>
${todo.dueDate ? `<p><strong>Due Date:</strong> ${new Date(todo.dueDate).toLocaleDateString()}</p>` : ''}
<hr/>
<h3>🎯 Objective & Requirements</h3>
<p>${todo.description || 'Add notes, research, and technical specifications here...'}</p>
<br/>
<h3>☑️ Key Milestones</h3>
${(todo.subtasks || []).map((s) => `<p>[${s.completed ? 'x' : ' '}] ${s.text}</p>`).join('') || '<p>[ ] Milestone 1</p>'}`,
        category: todo.category || 'Tasks',
        tags: ['task', 'spec', (todo.category || 'work').toLowerCase()],
      });

      if (res.data?._id) {
        await api.updateTodo(todo._id, { linkedNoteId: res.data._id });
        setTodos((prev) =>
          prev.map((t) => (t._id === todo._id ? { ...t, linkedNoteId: res.data._id } : t))
        );
        toast('Note created and linked! Opening note... 📝', 'success');
        navigate(`/notes?id=${res.data._id}`);
      }
    } catch (err) {
      toast('Failed to create linked note', 'error');
    }
  };

  // Keyboard shortcut to close modals & drawer with ESC
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showPlanMyDayModal) setShowPlanMyDayModal(false);
        if (showEveningReviewModal) setShowEveningReviewModal(false);
        if (showNewListModal) setShowNewListModal(false);
        if (showStandupModal) setShowStandupModal(false);
        if (activeTodoId) setActiveTodoId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showPlanMyDayModal, showEveningReviewModal, showNewListModal, showStandupModal, activeTodoId]);

  // Find currently open todo in drawer
  const activeTodo = todos.find((t) => t._id === activeTodoId) || null;

  // 1-Click Toggle Completion
  const handleToggleTodo = async (id, currentCompleted, e) => {
    if (e) e.stopPropagation();
    sounds.playClick();

    if (!currentCompleted) {
      confetti({
        particleCount: 50,
        spread: 65,
        origin: { y: 0.8 },
      });
      sounds.playSuccess();
    }

    try {
      const res = await api.toggleTodo(id);
      setTodos((prev) => prev.map((t) => (t._id === id ? res.data : t)));
      toast(res.data.completed ? 'Task completed! 🎯' : 'Task marked pending', 'success');
    } catch (err) {
      toast('Failed to update todo', 'error');
    }
  };

  // 1-Click Star / Important Toggle
  const handleToggleStar = async (id, e) => {
    if (e) e.stopPropagation();
    sounds.playClick();
    try {
      const res = await api.toggleTodoStar(id);
      setTodos((prev) => prev.map((t) => (t._id === id ? res.data : t)));
      toast(res.data.isImportant ? 'Marked as Important ⭐' : 'Removed from Important', 'info');
    } catch (err) {
      toast('Failed to update importance', 'error');
    }
  };

  // 1-Click My Day Toggle
  const handleToggleMyDay = async (id, e) => {
    if (e) e.stopPropagation();
    sounds.playClick();
    try {
      const res = await api.toggleTodoMyDay(id);
      setTodos((prev) => prev.map((t) => (t._id === id ? res.data : t)));
      toast(res.data.isMyDay ? 'Added to My Day ☀️' : 'Removed from My Day', 'info');
    } catch (err) {
      toast('Failed to update My Day', 'error');
    }
  };

  // Microsoft To Do Fast Inline Create with Natural Language Parsing
  const handleQuickAdd = async (e) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;

    sounds.playClick();
    const parsed = parseNaturalLanguageTask(quickTitle);
    const finalTitle = parsed.cleanTitle || quickTitle.trim();
    const isAddingToMyDay = activeView === 'my_day' || quickIsMyDay || parsed.isMyDay;
    const isAddingToImportant = activeView === 'important' || quickIsImportant || parsed.isImportant;
    const finalDueDate = quickDueDate
      ? new Date(quickDueDate).toISOString()
      : parsed.dueDate || null;
    const finalPriority = parsed.priority || (isAddingToImportant ? 'high' : quickPriority);
    const assignedCategory = parsed.category || (customLists.includes(activeView) ? activeView : quickCategory);

    try {
      const res = await api.createTodo({
        title: finalTitle,
        description: '',
        category: assignedCategory,
        priority: finalPriority,
        dueDate: finalDueDate,
        isMyDay: isAddingToMyDay,
        isImportant: isAddingToImportant,
        repeat: quickRepeat,
        subtasks: [],
      });

      setTodos((prev) => [res.data, ...prev]);
      setQuickTitle('');
      setQuickDueDate('');
      setQuickIsMyDay(false);
      setQuickIsImportant(false);
      setQuickRepeat('none');
      sounds.playSuccess();
      toast('Task added to your list! 🚀', 'success');
    } catch (err) {
      toast(err.message || 'Failed to create task', 'error');
    }
  };

  // Update specific fields on active todo
  const updateActiveTodoField = async (field, value) => {
    if (!activeTodo) return;
    try {
      const updatedData = { ...activeTodo, [field]: value };
      setTodos((prev) => prev.map((t) => (t._id === activeTodo._id ? updatedData : t)));
      const res = await api.updateTodo(activeTodo._id, { [field]: value });
      setTodos((prev) => prev.map((t) => (t._id === activeTodo._id ? res.data : t)));
    } catch (err) {
      toast('Failed to save update', 'error');
    }
  };

  // Subtask ("Steps") Operations in Drawer
  const handleAddStep = async (e) => {
    e.preventDefault();
    if (!activeStepInput.trim() || !activeTodo) return;
    sounds.playClick();

    const newStep = {
      id: Date.now().toString(),
      text: activeStepInput.trim(),
      completed: false,
    };
    const updatedSubtasks = [...(activeTodo.subtasks || []), newStep];
    setActiveStepInput('');

    try {
      const res = await api.updateTodo(activeTodo._id, { subtasks: updatedSubtasks });
      setTodos((prev) => prev.map((t) => (t._id === activeTodo._id ? res.data : t)));
    } catch (err) {
      toast('Failed to add step', 'error');
    }
  };

  const handleToggleStep = async (stepId) => {
    if (!activeTodo || !stepId) return;
    sounds.playClick();
    const updatedSubtasks = (activeTodo.subtasks || []).map((s) =>
      s?.id === stepId ? { ...s, completed: !s.completed } : s
    );

    try {
      const res = await api.updateTodo(activeTodo._id, { subtasks: updatedSubtasks });
      setTodos((prev) => prev.map((t) => (t._id === activeTodo._id ? res.data : t)));
    } catch (err) {
      toast('Failed to update step', 'error');
    }
  };

  const handleDeleteStep = async (stepId) => {
    if (!activeTodo || !stepId) return;
    sounds.playClick();
    const updatedSubtasks = (activeTodo.subtasks || []).filter((s) => s?.id !== stepId);

    try {
      const res = await api.updateTodo(activeTodo._id, { subtasks: updatedSubtasks });
      setTodos((prev) => prev.map((t) => (t._id === activeTodo._id ? res.data : t)));
    } catch (err) {
      toast('Failed to delete step', 'error');
    }
  };

  // Card-Level Interactive Subtasks (Inline Checklist)
  const handleToggleCardSubtask = async (todoId, stepId, e) => {
    if (e) e.stopPropagation();
    sounds.playClick();
    const targetTodo = todos.find((t) => t._id === todoId);
    if (!targetTodo) return;

    const updatedSubtasks = (targetTodo.subtasks || []).map((s) =>
      s?.id === stepId ? { ...s, completed: !s.completed } : s
    );

    setTodos((prev) =>
      prev.map((t) => (t._id === todoId ? { ...t, subtasks: updatedSubtasks } : t))
    );

    const allDone = updatedSubtasks.length > 0 && updatedSubtasks.every((s) => s.completed);
    if (allDone) {
      sounds.playCelebration();
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.6 } });
      toast('All steps completed! 🎯', 'success');
    }

    try {
      await api.updateTodo(todoId, { subtasks: updatedSubtasks });
    } catch (err) {
      toast('Failed to update step', 'error');
    }
  };

  const handleAddCardSubtask = async (todoId, stepText, e) => {
    if (e) e.preventDefault();
    if (!stepText || !stepText.trim()) return;
    sounds.playClick();
    const targetTodo = todos.find((t) => t._id === todoId);
    if (!targetTodo) return;

    const newStep = {
      id: Date.now().toString(),
      text: stepText.trim(),
      completed: false,
    };
    const updatedSubtasks = [...(targetTodo.subtasks || []), newStep];

    setTodos((prev) =>
      prev.map((t) => (t._id === todoId ? { ...t, subtasks: updatedSubtasks } : t))
    );

    try {
      await api.updateTodo(todoId, { subtasks: updatedSubtasks });
      toast('Step added! 📝', 'success');
    } catch (err) {
      toast('Failed to add step', 'error');
    }
  };

  const handleDeleteCardSubtask = async (todoId, stepId, e) => {
    if (e) e.stopPropagation();
    sounds.playClick();
    const targetTodo = todos.find((t) => t._id === todoId);
    if (!targetTodo) return;

    const updatedSubtasks = (targetTodo.subtasks || []).filter((s) => s?.id !== stepId);

    setTodos((prev) =>
      prev.map((t) => (t._id === todoId ? { ...t, subtasks: updatedSubtasks } : t))
    );

    try {
      await api.updateTodo(todoId, { subtasks: updatedSubtasks });
    } catch (err) {
      toast('Failed to delete step', 'error');
    }
  };

  // Delete Task
  const handleDeleteTask = async (id, e) => {
    if (e) e.stopPropagation();
    sounds.playClick();
    try {
      await api.deleteTodo(id);
      setTodos((prev) => prev.filter((t) => t._id !== id));
      if (activeTodoId === id) setActiveTodoId(null);
      toast('Task deleted', 'info');
    } catch (err) {
      toast('Failed to delete task', 'error');
    }
  };

  // Add custom list
  const handleAddCustomList = (e) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    const name = newListName.trim();
    if (customLists.includes(name)) {
      toast('List already exists', 'info');
      return;
    }
    const updated = [...customLists, name];
    setCustomLists(updated);
    localStorage.setItem('seyal_todo_lists', JSON.stringify(updated));
    setNewListName('');
    setShowNewListModal(false);
    setActiveView(name);
    toast(`List "${name}" created! 📁`, 'success');
  };

  // Date helpers
  const isToday = (dateStr) => {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    const today = new Date();
    return (
      d.getDate() === today.getDate() &&
      d.getMonth() === today.getMonth() &&
      d.getFullYear() === today.getFullYear()
    );
  };

  const isOverdue = (dateStr) => {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return d < now;
  };

  // Format Due Date Badge
  const formatDueBadge = (dueDate) => {
    if (!dueDate) return null;
    const d = new Date(dueDate);
    const overdue = isOverdue(dueDate);
    const today = isToday(dueDate);

    let label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (today) label = 'Today';

    return (
      <span
        className={`px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1 ${
          overdue
            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
            : today
            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
            : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300'
        }`}
      >
        <CalendarIcon size={10} />
        <span>{overdue ? `Overdue • ${label}` : label}</span>
      </span>
    );
  };

  // Filter Todos according to active view & search
  const filteredTodos = todos.filter((t) => {
    // Search
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const matchTitle = (t.title || '').toLowerCase().includes(q);
      const matchDesc = (t.description || '').toLowerCase().includes(q);
      const matchNotes = (t.notes || '').toLowerCase().includes(q);
      const matchCategory = (t.category || '').toLowerCase().includes(q);
      const matchTags = (t.tags || []).some((tag) => tag.toLowerCase().includes(q));
      const matchSubtasks = (t.subtasks || []).some((st) => (st.title || '').toLowerCase().includes(q));
      if (!matchTitle && !matchDesc && !matchNotes && !matchCategory && !matchTags && !matchSubtasks) return false;
    }

    // Priority filter
    if (selectedPriority !== 'All' && t.priority !== selectedPriority) {
      return false;
    }

    // Smart View Filtering
    if (activeView === 'my_day') {
      return t.isMyDay;
    }
    if (activeView === 'important') {
      return t.isImportant || t.priority === 'urgent' || t.priority === 'high';
    }
    if (activeView === 'planned') {
      return Boolean(t.dueDate);
    }
    if (activeView === 'completed') {
      return Boolean(t.completed);
    }
    if (activeView === 'all') {
      return true;
    }

    // Custom Category Lists
    return t.category === activeView;
  });

  // 1-Click & Drag status mover for Kanban board
  const handleMoveStatus = async (id, targetStatus) => {
    sounds.playClick();
    const isDone = targetStatus === 'done';
    setTodos((prev) =>
      prev.map((t) => (t._id === id ? { ...t, status: targetStatus, completed: isDone } : t))
    );
    try {
      await api.updateTodo(id, { status: targetStatus, completed: isDone });
      if (isDone) {
        sounds.playComplete();
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
      }
    } catch (err) {
      toast('Failed to move task status', 'error');
      fetchTodos();
    }
  };

  // Sort tasks within each Kanban column
  const sortTasks = (items) => {
    if (sortBy === 'manual') return items;
    return [...items].sort((a, b) => {
      if (sortBy === 'priority') {
        const pMap = { urgent: 4, high: 3, medium: 2, low: 1 };
        const diff = (pMap[b.priority] || 2) - (pMap[a.priority] || 2);
        return sortOrder === 'asc' ? diff : -diff;
      }
      if (sortBy === 'due_date') {
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        const diff = new Date(a.dueDate) - new Date(b.dueDate);
        return sortOrder === 'asc' ? diff : -diff;
      }
      if (sortBy === 'alphabetical') {
        const cmp = (a.title || '').localeCompare(b.title || '');
        return sortOrder === 'asc' ? cmp : -cmp;
      }
      if (sortBy === 'created') {
        const diff = new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        return sortOrder === 'asc' ? diff : -diff;
      }
      return 0;
    });
  };

  // Toggle card-level subtask expansion
  const toggleCardSubtasksExpanded = (todoId, e) => {
    e?.stopPropagation();
    sounds.playClick();
    setExpandedCardSubtasks((prev) => ({
      ...prev,
      [todoId]: !prev[todoId],
    }));
  };

  // Generate Daily Standup Summary markdown
  const generateStandupSummary = () => {
    const todayStr = new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    const completedTasks = todos.filter((t) => t.completed || t.status === 'done');
    const inProgressTasks = todos.filter(
      (t) =>
        !t.completed &&
        (t.status === 'in_progress' ||
          (!t.status && t.subtasks?.length > 0 && t.subtasks.some((s) => s.completed)))
    );
    const todoTasks = todos.filter(
      (t) =>
        !t.completed &&
        (t.status === 'todo' ||
          (!t.status && (!t.subtasks || t.subtasks.length === 0 || !t.subtasks.some((s) => s.completed))))
    );

    let md = `# ☀️ Daily Standup Summary — ${todayStr}\n\n`;

    md += `### ✅ Done (${completedTasks.length})\n`;
    if (completedTasks.length === 0) {
      md += `_No tasks completed yet today._\n`;
    } else {
      completedTasks.forEach((t) => {
        const cat = t.category ? ` [${t.category}]` : '';
        md += `- [x] ${t.title}${cat}\n`;
      });
    }

    md += `\n### ⏳ In Progress (${inProgressTasks.length})\n`;
    if (inProgressTasks.length === 0) {
      md += `_No active tasks in progress._\n`;
    } else {
      inProgressTasks.forEach((t) => {
        const cat = t.category ? ` [${t.category}]` : '';
        const p = t.priority && t.priority !== 'medium' ? ` (!${t.priority})` : '';
        const steps =
          (t.subtasks || []).length > 0
            ? ` (${t.subtasks.filter((s) => s.completed).length}/${t.subtasks.length} steps)`
            : '';
        md += `- [/] ${t.title}${cat}${p}${steps}\n`;
      });
    }

    md += `\n### 📋 Up Next / To Do (${todoTasks.length})\n`;
    if (todoTasks.length === 0) {
      md += `_All tasks are underway or conquered!_\n`;
    } else {
      todoTasks.slice(0, 15).forEach((t) => {
        const cat = t.category ? ` [${t.category}]` : '';
        const due = t.dueDate ? ` (Due: ${new Date(t.dueDate).toLocaleDateString()})` : '';
        md += `- [ ] ${t.title}${cat}${due}\n`;
      });
      if (todoTasks.length > 15) {
        md += `_...and ${todoTasks.length - 15} more in backlog._\n`;
      }
    }

    return md;
  };

  const handleOpenStandup = () => {
    sounds.playClick();
    const md = generateStandupSummary();
    setStandupMarkdown(md);
    setShowStandupModal(true);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(md).then(() => {
        sounds.playSuccess();
        toast('Daily standup copied to clipboard! 📋', 'success');
      }).catch(() => {
        toast('Daily standup generated!', 'info');
      });
    }
  };

  const handleCopyStandup = () => {
    sounds.playClick();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(standupMarkdown).then(() => {
        sounds.playSuccess();
        toast('Copied to clipboard! 📋', 'success');
      });
    }
  };

  const handleDownloadStandup = () => {
    sounds.playClick();
    const blob = new Blob([standupMarkdown], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `seyal-standup-${new Date().toISOString().slice(0, 10)}.md`;
    link.click();
    URL.revokeObjectURL(url);
    toast('Downloaded standup summary! 📥', 'success');
  };

  // Active and Completed tasks for Microsoft To-Do list view
  const activeTasks = sortTasks(
    filteredTodos.filter((t) => !t.completed && t.status !== 'done')
  );
  const completedTasks =
    activeView === 'completed'
      ? sortTasks(filteredTodos)
      : sortTasks(filteredTodos.filter((t) => t.completed || t.status === 'done'));

  const currentViewObj = SMART_VIEWS.find((v) => v.id === activeView);
  const currentViewLabel = currentViewObj ? currentViewObj.label : activeView;

  // Active view date header (Microsoft To Do style)
  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="flex h-full min-h-[calc(100vh-4rem)] w-full pb-12 gap-5 relative">
      {/* ======================================================== */}
      {/* LEFT NAVIGATION: SMART LISTS & CUSTOM LISTS             */}
      {/* ======================================================== */}
      <aside className="w-64 shrink-0 hidden md:flex flex-col gap-5 select-none">
        {/* Smart Lists Card */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-3 shadow-sm space-y-1">
          {SMART_VIEWS.map((item) => {
            const Icon = item.icon;
            const isCurrent = activeView === item.id;
            let count = 0;
            if (item.id === 'my_day') count = todos.filter((t) => t.isMyDay && !t.completed).length;
            else if (item.id === 'important')
              count = todos.filter((t) => (t.isImportant || t.priority === 'urgent') && !t.completed).length;
            else if (item.id === 'planned') count = todos.filter((t) => t.dueDate && !t.completed).length;
            else if (item.id === 'all') count = todos.filter((t) => !t.completed).length;
            else if (item.id === 'completed') count = todos.filter((t) => t.completed).length;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setActiveView(item.id);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-bold transition ${
                  isCurrent
                    ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/60 shadow-xs'
                    : 'text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800/60'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon size={16} className={item.color} />
                  <span>{item.label}</span>
                </div>
                {count > 0 && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isCurrent
                        ? 'bg-purple-200 text-purple-900 dark:bg-purple-900 dark:text-purple-100'
                        : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-300'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Custom Lists Card */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-3.5 shadow-sm space-y-2 flex-1">
          <div className="flex items-center justify-between px-2 pt-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-zinc-400">
              Custom Lists
            </span>
            <button
              type="button"
              onClick={() => setShowNewListModal(true)}
              className="p-1 rounded-lg text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/40 transition"
              title="Add New List"
            >
              <Plus size={14} />
            </button>
          </div>

          <div className="space-y-1 overflow-y-auto max-h-[300px]">
            {customLists.map((cat) => {
              const isCurrent = activeView === cat;
              const count = todos.filter((t) => t.category === cat && !t.completed).length;

              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setActiveView(cat);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs font-semibold transition ${
                    isCurrent
                      ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/60 font-bold'
                      : 'text-slate-600 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <span className="w-2 h-2 rounded-full bg-purple-500" />
                    <span className="truncate">{cat}</span>
                  </div>
                  {count > 0 && (
                    <span className="text-[10px] text-slate-400 dark:text-zinc-400 font-bold">{count}</span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowNewListModal(true)}
            className="w-full py-2 px-3 rounded-2xl border border-dashed border-slate-300 dark:border-zinc-800 hover:border-purple-400 text-slate-600 dark:text-zinc-300 text-xs font-semibold transition flex items-center justify-center gap-1.5"
          >
            <FolderPlus size={13} className="text-purple-600 dark:text-purple-400" />
            <span>+ New List</span>
          </button>
        </div>
      </aside>

      {/* ======================================================== */}
      {/* CENTER WORKSPACE: MAIN TASK STREAM                      */}
      {/* ======================================================== */}
      <main className="flex-1 flex flex-col min-w-0 space-y-3 sm:space-y-4">
        {/* MOBILE SMART LISTS & CUSTOM LISTS PILL STRIP */}
        <div className="md:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-2 px-2 pb-1 pt-0.5 select-none">
          {SMART_VIEWS.map((item) => {
            const Icon = item.icon;
            const isCurrent = activeView === item.id;
            let count = 0;
            if (item.id === 'my_day') count = todos.filter((t) => t.isMyDay && !t.completed).length;
            else if (item.id === 'important')
              count = todos.filter((t) => (t.isImportant || t.priority === 'urgent') && !t.completed).length;
            else if (item.id === 'planned') count = todos.filter((t) => t.dueDate && !t.completed).length;
            else if (item.id === 'all') count = todos.filter((t) => !t.completed).length;
            else if (item.id === 'completed') count = todos.filter((t) => t.completed).length;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setActiveView(item.id);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition shrink-0 ${
                  isCurrent
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-800'
                }`}
              >
                <Icon size={13} className={isCurrent ? 'text-white' : item.color} />
                <span>{item.label}</span>
                {count > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      isCurrent
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
          {/* Custom Lists on Mobile */}
          {customLists.map((cat) => {
            const isCurrent = activeView === cat;
            const count = todos.filter((t) => t.category === cat && !t.completed).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setActiveView(cat);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition shrink-0 ${
                  isCurrent
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-800'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                <span>{cat}</span>
                {count > 0 && <span className="text-[10px] text-slate-400 font-bold">{count}</span>}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowNewListModal(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-dashed border-slate-300 dark:border-zinc-700 text-purple-600 dark:text-purple-400 shrink-0"
          >
            <Plus size={13} />
            <span>New List</span>
          </button>
        </div>

        {/* Header Banner */}
        <div className="p-3.5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 transition-colors">
          <div className="space-y-0.5 sm:space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2 sm:gap-2.5">
                {activeView === 'my_day' && <Sun className="text-amber-500 fill-amber-500 shrink-0" size={20} />}
                {activeView === 'important' && <Star className="text-amber-400 fill-amber-400 shrink-0" size={20} />}
                {activeView === 'planned' && <CalendarIcon className="text-indigo-500 shrink-0" size={20} />}
                {activeView === 'completed' && <CheckCircle2 className="text-emerald-500 shrink-0" size={20} />}
                {activeView === 'all' && <Layers className="text-purple-500 shrink-0" size={20} />}
                <span className="truncate">{currentViewLabel}</span>
              </h1>
            </div>
            {activeView === 'my_day' ? (
              <p className="text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-zinc-300 truncate">
                {todayFormatted} • Today's focus goals
              </p>
            ) : (
              <p className="text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-zinc-300">
                {filteredTodos.filter((t) => t.completed).length} of {filteredTodos.length} completed
              </p>
            )}
          </div>

          {/* Quick Action Buttons Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 sm:mx-0 sm:px-0 pb-0.5 sm:pb-0 shrink-0">
            {/* Morning Kickoff Plan My Day button */}
            <button
              type="button"
              onClick={() => setShowPlanMyDayModal(true)}
              className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition shadow-2xs shrink-0"
              title="Plan your daily agenda with smart backlog suggestions"
            >
              <Sun size={13} className="fill-amber-500 text-amber-500" />
              <span>Plan Day</span>
              {suggestedTasks.length > 0 && (
                <span className="w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] flex items-center justify-center font-bold">
                  {suggestedTasks.length > 9 ? '9+' : suggestedTasks.length}
                </span>
              )}
            </button>

            {/* Evening Review button */}
            <button
              type="button"
              onClick={() => {
                setShowEveningReviewModal(true);
                if (completedToday.length > 0) {
                  confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
                  sounds.playCelebration();
                }
              }}
              className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition shadow-2xs shrink-0"
              title="Review today's accomplishments and wrap up your day"
            >
              <Moon size={13} className="text-indigo-500" />
              <span>Review</span>
            </button>

            {/* Standup Summary Export button (Feature 8) */}
            <button
              type="button"
              onClick={handleOpenStandup}
              className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 dark:hover:bg-purple-900/50 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition shadow-2xs shrink-0"
              title="Generate and copy your 1-click Daily Standup Summary"
            >
              <FileText size={13} className="text-purple-600 dark:text-purple-400" />
              <span>Standup</span>
            </button>
          </div>
        </div>

        {/* Dedicated Search & Filter Controls Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 p-1.5 sm:p-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xs">
          {/* Search Input - Full width, comfortable, never dashing */}
          <div className="relative flex-1 group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-purple-600 transition" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks by title, note, or tag..."
              className="w-full h-9 sm:h-10 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl pl-9 pr-20 sm:pr-24 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/15 transition"
            />
            {search && (
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                <span className="text-[10px] sm:text-[11px] font-bold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60 px-1.5 sm:px-2 py-0.5 rounded-md border border-purple-200 dark:border-purple-800/60 hidden sm:inline-block">
                  {filteredTodos.length} found
                </span>
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-200/60 dark:hover:bg-zinc-700 transition"
                  title="Clear search"
                >
                  <X size={13} />
                </button>
              </div>
            )}
          </div>

          {/* Sort & Filter Controls: 2-column 50/50 split on phones, inline on desktop */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-2 shrink-0">
            {/* Column Sorting Dropdown & Order Toggle */}
            <div className="h-9 sm:h-10 flex items-center bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl px-1.5 shrink-0 shadow-2xs">
              <select
                value={sortBy}
                onChange={(e) => {
                  sounds.playClick();
                  setSortBy(e.target.value);
                }}
                className="bg-transparent text-xs font-semibold text-slate-700 dark:text-zinc-200 py-1 pl-1 pr-0.5 outline-none cursor-pointer w-full truncate"
                title="Sort tasks"
              >
                <option value="manual">Sort: Manual</option>
                <option value="priority">Sort: Priority</option>
                <option value="due_date">Sort: Due Date</option>
                <option value="alphabetical">Sort: Title</option>
                <option value="created">Sort: Created</option>
              </select>

              {sortBy !== 'manual' && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
                  }}
                  className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-500 dark:text-zinc-300 transition shrink-0"
                  title={sortOrder === 'asc' ? 'Ascending' : 'Descending'}
                >
                  <ArrowUpDown size={12} className={sortOrder === 'desc' ? 'rotate-180 transition-transform' : 'transition-transform'} />
                </button>
              )}
            </div>

            {/* Priority filter */}
            <select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="h-9 sm:h-10 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl px-2.5 sm:px-3 text-xs font-semibold text-slate-700 dark:text-zinc-200 outline-none cursor-pointer shrink-0 shadow-2xs w-full truncate"
            >
              <option value="All">Priority: All</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        {/* ======================================================== */}
        {/* MICROSOFT TO DO QUICK-ADD BAR                           */}
        {/* ======================================================== */}
        <form
          onSubmit={handleQuickAdd}
          className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl sm:rounded-3xl p-3 sm:p-3.5 shadow-sm space-y-2 transition-colors group focus-within:border-purple-400 dark:focus-within:border-purple-500 focus-within:shadow-md"
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              className="w-5 h-5 rounded-full border-2 border-slate-300 dark:border-zinc-700 flex items-center justify-center shrink-0 text-slate-400"
            >
              <Plus size={13} />
            </button>
            <input
              ref={quickInputRef}
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder='Add a task (e.g. "Review design tomorrow #urgent @work")...'
              className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm font-medium text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-400 outline-none truncate"
            />
            {quickTitle.trim() && (
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-xs transition shrink-0"
              >
                Add
              </button>
            )}
          </div>

          {/* Natural Language Live Detection Tags */}
          {quickTitle.trim() && parseNaturalLanguageTask(quickTitle).tags.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap px-1 pt-0.5">
              <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400 flex items-center gap-1">
                <Sparkles size={11} />
                <span>Smart detected:</span>
              </span>
              {parseNaturalLanguageTask(quickTitle).tags.map((tag) => (
                <span
                  key={tag.label}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${tag.color} shadow-2xs animate-fadeIn`}
                >
                  {tag.label}
                </span>
              ))}
            </div>
          )}

          {/* Quick attribute badges - Horizontally scrollable strip on mobile phones */}
          <div className="flex items-center gap-1.5 sm:gap-2 pt-1 border-t border-slate-100 dark:border-zinc-800/80 overflow-x-auto no-scrollbar -mx-1 px-1 sm:mx-0 sm:px-0 py-0.5 text-xs select-none">
            {/* Due Date Shortcut */}
            <input
              type="date"
              value={quickDueDate}
              onChange={(e) => setQuickDueDate(e.target.value)}
              className="bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-2 py-1 text-[11px] text-slate-700 dark:text-zinc-200 outline-none cursor-pointer shrink-0"
            />

            {/* Quick My Day Button */}
            <button
              type="button"
              onClick={() => setQuickIsMyDay(!quickIsMyDay)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 transition shrink-0 ${
                quickIsMyDay
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                  : 'bg-slate-50 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-100'
              }`}
            >
              <Sun size={12} className={quickIsMyDay ? 'fill-amber-500' : ''} />
              <span>{quickIsMyDay ? 'In My Day' : 'Add to My Day'}</span>
            </button>

            {/* Quick Important Star */}
            <button
              type="button"
              onClick={() => setQuickIsImportant(!quickIsImportant)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 transition shrink-0 ${
                quickIsImportant
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                  : 'bg-slate-50 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-100'
              }`}
            >
              <Star size={12} className={quickIsImportant ? 'fill-amber-400' : ''} />
              <span>{quickIsImportant ? 'Important' : 'Mark Star'}</span>
            </button>

            {/* Quick Category */}
            <select
              value={quickCategory}
              onChange={(e) => setQuickCategory(e.target.value)}
              className="bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-2 py-1 text-[11px] text-slate-700 dark:text-zinc-200 outline-none cursor-pointer shrink-0"
            >
              {customLists.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </form>

        {/* ======================================================== */}
        {/* CONNECTED APP BRIDGE: HABITS IN MY DAY                  */}
        {/* ======================================================== */}
        {activeView === 'my_day' && habits.length > 0 && (
          <div className="p-3 sm:p-4 rounded-2xl sm:rounded-3xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <Flame size={14} className="fill-emerald-500 text-emerald-500" />
                <span>Today's Habits & Daily Rituals</span>
              </span>
              <button
                type="button"
                onClick={() => navigate('/habits')}
                className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                Manage Habits →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {habits.slice(0, 6).map((h) => {
                const todayStr = new Date().toISOString().slice(0, 10);
                const isDoneToday = (h.completedDates || []).includes(todayStr);

                return (
                  <div
                    key={h._id}
                    onClick={(e) => handleToggleHabitToday(h._id, e)}
                    className={`p-2 sm:p-2.5 rounded-xl sm:rounded-2xl border flex items-center justify-between cursor-pointer transition select-none ${
                      isDoneToday
                        ? 'bg-emerald-100/70 dark:bg-emerald-900/40 border-emerald-300 dark:border-emerald-700'
                        : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-emerald-400 shadow-2xs'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className={`w-5 h-5 sm:w-4 sm:h-4 rounded-full border-2 flex items-center justify-center shrink-0 active:scale-90 transition ${
                          isDoneToday
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-300 dark:border-zinc-600'
                        }`}
                      >
                        {isDoneToday && <Check size={10} strokeWidth={3} />}
                      </div>
                      <span
                        className={`text-xs font-semibold truncate ${
                          isDoneToday
                            ? 'line-through text-slate-500 dark:text-zinc-400'
                            : 'text-slate-800 dark:text-zinc-100'
                        }`}
                      >
                        {h.name}
                      </span>
                    </div>

                    <span className="text-[10px] font-bold text-amber-500 flex items-center gap-0.5 ml-2 shrink-0">
                      🔥 {h.streak || 0}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* MICROSOFT TO-DO CLEAN LIST VIEW                          */}
        {/* ======================================================== */}
        {filteredTodos.length === 0 ? (
          <div className="py-16 text-center bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-8 space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-purple-50 dark:bg-zinc-800 text-purple-600 dark:text-purple-400 flex items-center justify-center mx-auto text-xl shadow-xs">
              {activeView === 'my_day' ? '☀️' : activeView === 'important' ? '⭐' : '📋'}
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-800 dark:text-white">
                {activeView === 'my_day'
                  ? 'Enjoy your day! No tasks in My Day yet.'
                  : `No tasks found in "${currentViewLabel}".`}
              </h3>
              <p className="text-xs text-slate-400 dark:text-zinc-400 mt-1">
                Use the quick-add bar above to organize your thoughts and actions into your tasks.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Active Tasks List */}
            {activeTasks.length === 0 && completedTasks.length > 0 && activeView !== 'completed' ? (
              <div className="py-8 text-center bg-white/60 dark:bg-zinc-900/40 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl p-6">
                <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-2">
                  <Check size={18} strokeWidth={2.5} />
                </div>
                <h4 className="text-xs font-bold text-slate-700 dark:text-zinc-300">All active tasks completed!</h4>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">Nice job staying ahead of your work today.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {activeTasks.map((todo) => {
                  const isSelected = activeTodoId === todo._id;
                  const completedSteps = (todo.subtasks || []).filter((s) => s.completed).length;
                  const totalSteps = (todo.subtasks || []).length;

                  return (
                    <div
                      key={todo._id}
                      onClick={() => setActiveTodoId(todo._id)}
                      className={`group bg-white dark:bg-zinc-900 border rounded-2xl p-2.5 sm:p-3.5 transition-all shadow-xs cursor-pointer flex items-center gap-2.5 sm:gap-3 ${
                        isSelected
                          ? "border-purple-500 ring-2 ring-purple-500/20 shadow-md"
                          : "border-slate-200/90 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700"
                      }`}
                    >
                      {/* Circular Checkbox (Microsoft To-Do style) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleTodo(todo._id, todo.completed);
                        }}
                        className="w-6 h-6 sm:w-5 sm:h-5 rounded-full border-2 border-slate-300 dark:border-zinc-600 hover:border-purple-600 active:scale-90 flex items-center justify-center shrink-0 transition"
                        title="Mark as completed"
                      >
                        <Check size={12} className="text-transparent hover:text-purple-600" />
                      </button>

                      {/* Task Title & Micro Badges */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                            {todo.title}
                          </span>
                          {todo.priority && todo.priority !== 'medium' && (
                            <span
                              className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                                todo.priority === 'urgent'
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                                  : todo.priority === 'high'
                                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                                  : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                              }`}
                            >
                              {todo.priority}
                            </span>
                          )}
                        </div>

                        {/* Micro-badges metadata row */}
                        <div className="flex items-center gap-1.5 sm:gap-2 mt-1 text-[10px] sm:text-[11px] text-slate-500 dark:text-zinc-400 flex-wrap">
                          {/* Subtasks Interactive Button */}
                          {totalSteps > 0 ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                sounds.playClick();
                                setExpandedCardSubtasks((prev) => ({
                                  ...prev,
                                  [todo._id]: !prev[todo._id],
                                }));
                              }}
                              className="flex items-center gap-1 font-bold text-[10px] text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 dark:hover:bg-purple-900/60 px-1.5 py-0.5 rounded-md border border-purple-200 dark:border-purple-800/60 transition"
                              title="Toggle subtask checklist"
                            >
                              <CheckSquare size={11} />
                              <span>{completedSteps} of {totalSteps}</span>
                              <ChevronDown
                                size={10}
                                className={`transition-transform ${
                                  expandedCardSubtasks[todo._id] ? 'rotate-180' : ''
                                }`}
                              />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                sounds.playClick();
                                setExpandedCardSubtasks((prev) => ({
                                  ...prev,
                                  [todo._id]: true,
                                }));
                              }}
                              className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition flex items-center gap-0.5 font-bold text-[10px] text-slate-400 hover:text-purple-600 dark:hover:text-purple-400"
                              title="Add subtask step"
                            >
                              <Plus size={10} />
                              <span>step</span>
                            </button>
                          )}

                          {/* Due Date */}
                          {todo.dueDate && (
                            <span className="flex items-center gap-1">
                              {formatDueBadge(todo.dueDate)}
                            </span>
                          )}

                          {/* Category */}
                          {todo.category && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 font-medium text-[9px] sm:text-[10px] truncate max-w-[90px] sm:max-w-none">
                              {todo.category}
                            </span>
                          )}

                          {/* Linked Note */}
                          {todo.linkedNoteId && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                sounds.playClick();
                                navigate(`/notes?id=${todo.linkedNoteId}`);
                              }}
                              className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 text-amber-700 dark:text-amber-300 font-medium text-[9px] sm:text-[10px] flex items-center gap-1 transition"
                            >
                              <FileText size={10} />
                              <span>Note</span>
                            </button>
                          )}

                          {/* Focus Timer Minutes */}
                          {todo.focusMinutes > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-medium text-[9px] sm:text-[10px] flex items-center gap-1">
                              <Timer size={10} />
                              <span>{todo.focusMinutes}m</span>
                            </span>
                          )}
                        </div>

                        {/* Inline Expandable Subtasks Checklist */}
                        {expandedCardSubtasks[todo._id] && (
                          <div
                            className="mt-2.5 pt-2 border-t border-slate-100 dark:border-zinc-800/80 space-y-2 select-none"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {/* Mini progress bar if steps exist */}
                            {totalSteps > 0 && (
                              <div className="w-full bg-slate-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                                <div
                                  className="bg-purple-600 h-full rounded-full transition-all duration-300"
                                  style={{
                                    width: `${(completedSteps / totalSteps) * 100}%`,
                                  }}
                                />
                              </div>
                            )}

                            {/* Checklist steps */}
                            <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
                              {(todo.subtasks || []).map((step) => (
                                <div
                                  key={step.id}
                                  onClick={(e) => handleToggleCardSubtask(todo._id, step.id, e)}
                                  className="flex items-center justify-between p-1.5 rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition group/step cursor-pointer"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <div
                                      className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                                        step.completed
                                          ? 'bg-purple-600 border-purple-600 text-white'
                                          : 'border-slate-300 dark:border-zinc-600'
                                      }`}
                                    >
                                      {step.completed && <Check size={9} strokeWidth={3} />}
                                    </div>
                                    <span
                                      className={`text-xs truncate ${
                                        step.completed
                                          ? 'line-through text-slate-400 dark:text-zinc-500'
                                          : 'text-slate-800 dark:text-zinc-200 font-medium'
                                      }`}
                                    >
                                      {step.text}
                                    </span>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={(e) => handleDeleteCardSubtask(todo._id, step.id, e)}
                                    className="p-1 text-slate-400 hover:text-rose-500 opacity-60 sm:opacity-0 sm:group-hover/step:opacity-100 transition"
                                  >
                                    <X size={11} />
                                  </button>
                                </div>
                              ))}
                            </div>

                            {/* Inline Add Step Form */}
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                const val = inlineCardStepInputs[todo._id] || '';
                                if (val.trim()) {
                                  handleAddCardSubtask(todo._id, val.trim(), e);
                                  setInlineCardStepInputs((prev) => ({ ...prev, [todo._id]: '' }));
                                }
                              }}
                              className="flex items-center gap-1.5"
                            >
                              <input
                                type="text"
                                placeholder="+ Add next step..."
                                value={inlineCardStepInputs[todo._id] || ''}
                                onChange={(e) =>
                                  setInlineCardStepInputs((prev) => ({
                                    ...prev,
                                    [todo._id]: e.target.value,
                                  }))
                                }
                                className="flex-1 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-lg px-2.5 py-1 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none"
                              />
                              <button
                                type="submit"
                                className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-[11px] shadow-2xs"
                              >
                                Add
                              </button>
                            </form>
                          </div>
                        )}
                      </div>

                      {/* Star / Important button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleImportant(todo._id, todo.important);
                        }}
                        className={`p-1.5 rounded-lg transition shrink-0 active:scale-90 ${
                          todo.important
                            ? 'text-amber-500 hover:text-amber-600'
                            : 'text-slate-300 dark:text-zinc-600 hover:text-amber-500 opacity-60 sm:opacity-0 sm:group-hover:opacity-100'
                        }`}
                        title={todo.important ? 'Remove importance' : 'Mark as important'}
                      >
                        <Star size={17} fill={todo.important ? 'currentColor' : 'none'} />
                      </button>

                      {/* Delete button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTodo(todo._id);
                        }}
                        className="p-1.5 rounded-lg text-slate-300 dark:text-zinc-600 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 transition shrink-0 active:scale-90"
                        title="Delete task"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Collapsible Completed Section */}
            {completedTasks.length > 0 && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowCompletedSection((prev) => !prev)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition select-none"
                >
                  {showCompletedSection ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  <span>Completed</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-slate-200 dark:bg-zinc-800 text-[10px] text-slate-700 dark:text-zinc-300">
                    {completedTasks.length}
                  </span>
                </button>

                {showCompletedSection && (
                  <div className="space-y-1.5 mt-2">
                    {completedTasks.map((todo) => (
                      <div
                        key={todo._id}
                        onClick={() => setActiveTodoId(todo._id)}
                        className="group bg-slate-50/70 dark:bg-zinc-900/50 border border-slate-200/60 dark:border-zinc-800/60 rounded-2xl p-2.5 sm:p-3 transition cursor-pointer flex items-center gap-2.5 sm:gap-3 opacity-70 hover:opacity-100"
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleTodo(todo._id, todo.completed);
                          }}
                          className="w-6 h-6 sm:w-5 sm:h-5 rounded-full bg-purple-600 border-2 border-purple-600 text-white flex items-center justify-center shrink-0 active:scale-90 transition"
                          title="Mark as not completed"
                        >
                          <Check size={12} strokeWidth={3} />
                        </button>

                        <div className="flex-1 min-w-0">
                          <span className="text-xs sm:text-sm font-medium line-through text-slate-400 dark:text-zinc-500 truncate block">
                            {todo.title}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteTodo(todo._id);
                          }}
                          className="p-1.5 rounded-lg text-slate-300 dark:text-zinc-600 hover:text-rose-500 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 transition shrink-0 active:scale-90"
                          title="Delete task"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* ======================================================== */}
      {/* BOTTOM SHEET / MODAL: MICROSOFT TO DO TASK INSPECTOR    */}
      {/* ======================================================== */}
      {activeTodo && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 md:p-6 bg-black/70 backdrop-blur-xs animate-fadeIn"
          onClick={() => setActiveTodoId(null)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-zinc-900 border-t sm:border border-slate-200 dark:border-zinc-800 rounded-t-3xl sm:rounded-3xl max-h-[88vh] sm:max-h-[90vh] p-4 sm:p-6 shadow-2xl flex flex-col justify-between overflow-y-auto space-y-4 sm:space-y-5 animate-sheet-up sm:animate-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Native Mobile Drag Handle Bar */}
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-zinc-700 mx-auto -mt-1 mb-1 sm:hidden shrink-0" />

            <div className="space-y-4 sm:space-y-5">
            {/* Drawer Header with Checkbox and Title */}
            <div className="flex items-start gap-3 border-b border-slate-100 dark:border-zinc-800 pb-4">
              <button
                type="button"
                onClick={() => handleToggleTodo(activeTodo._id, activeTodo.completed)}
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition shrink-0 mt-0.5 ${
                  activeTodo.completed
                    ? 'bg-purple-600 border-purple-600 text-white shadow-xs'
                    : 'border-slate-300 dark:border-zinc-600 hover:border-purple-500'
                }`}
              >
                {activeTodo.completed && <Check size={14} strokeWidth={3} />}
              </button>

              <div className="flex-1 min-w-0">
                <input
                  type="text"
                  value={activeTodo.title}
                  onChange={(e) => updateActiveTodoField('title', e.target.value)}
                  className={`w-full bg-transparent font-black text-sm sm:text-base text-slate-900 dark:text-white outline-none ${
                    activeTodo.completed ? 'line-through opacity-60' : ''
                  }`}
                />
              </div>

              <button
                type="button"
                onClick={() => handleToggleStar(activeTodo._id)}
                className="p-1 rounded-lg text-slate-400 hover:text-amber-400 shrink-0"
              >
                <Star
                  size={18}
                  className={activeTodo.isImportant ? 'fill-amber-400 text-amber-400' : ''}
                />
              </button>

              <button
                type="button"
                onClick={() => setActiveTodoId(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* 1. Add / Remove from My Day */}
            <div>
              <button
                type="button"
                onClick={() => handleToggleMyDay(activeTodo._id)}
                className={`w-full p-3 rounded-2xl border transition flex items-center justify-between text-xs font-bold ${
                  activeTodo.isMyDay
                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                    : 'bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-700 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Sun size={16} className={activeTodo.isMyDay ? 'fill-amber-500 text-amber-500' : ''} />
                  <span>{activeTodo.isMyDay ? 'Added to My Day' : 'Add to My Day'}</span>
                </div>
                {activeTodo.isMyDay && <Check size={14} />}
              </button>
            </div>

            {/* 2. Subtasks / Checklist Steps */}
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-zinc-400 block">
                  Subtasks / Steps ({activeTodo.subtasks?.length || 0})
                </span>
                {activeTodo.subtasks && activeTodo.subtasks.length > 0 && (
                  <span className="text-xs font-bold text-purple-600 dark:text-purple-400">
                    {Math.round(
                      (((activeTodo.subtasks || []).filter((s) => s.completed).length) /
                        activeTodo.subtasks.length) *
                        100
                    )}% Completed
                  </span>
                )}
              </div>

              {/* Progress Bar */}
              {activeTodo.subtasks && activeTodo.subtasks.length > 0 && (
                <div className="w-full bg-slate-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-purple-600 h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${
                        Math.round(
                          (((activeTodo.subtasks || []).filter((s) => s.completed).length) /
                            activeTodo.subtasks.length) *
                            100
                        )
                      }%`,
                    }}
                  />
                </div>
              )}

              {/* Steps list */}
              {activeTodo.subtasks && activeTodo.subtasks.length > 0 && (
                <div className="space-y-1.5">
                  {activeTodo.subtasks.map((step, sIdx) => (
                    <div
                      key={step?.id || sIdx}
                      className="p-2 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => handleToggleStep(step?.id)}
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            step?.completed
                              ? 'bg-purple-600 border-purple-600 text-white'
                              : 'border-slate-300 dark:border-zinc-600'
                          }`}
                        >
                          {step?.completed && <Check size={10} strokeWidth={3} />}
                        </button>
                        <span
                          className={`truncate ${
                            step?.completed
                              ? 'line-through text-slate-400 dark:text-zinc-500'
                              : 'text-slate-800 dark:text-zinc-200'
                          }`}
                        >
                          {step?.text}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteStep(step?.id)}
                        className="text-slate-400 hover:text-rose-500 p-0.5"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Add step form */}
              <form onSubmit={handleAddStep} className="flex items-center gap-2">
                <input
                  type="text"
                  value={activeStepInput}
                  onChange={(e) => setActiveStepInput(e.target.value)}
                  placeholder="+ Add next step..."
                  className="flex-1 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-xs"
                >
                  Add
                </button>
              </form>
            </div>

            {/* 3. Due Date Picker */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-zinc-400 block px-1">
                Due Date
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={activeTodo.dueDate ? activeTodo.dueDate.slice(0, 10) : ''}
                  onChange={(e) =>
                    updateActiveTodoField(
                      'dueDate',
                      e.target.value ? new Date(e.target.value).toISOString() : null
                    )
                  }
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none"
                />
              </div>
            </div>

            {/* 4. Repeat Selector */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-zinc-400 block px-1">
                Repeat Task
              </span>
              <select
                value={activeTodo.repeat || 'none'}
                onChange={(e) => updateActiveTodoField('repeat', e.target.value)}
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none cursor-pointer"
              >
                <option value="none">Does not repeat</option>
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays (Mon-Fri)</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>

            {/* 5. Category & Priority */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-zinc-400 block px-1 mb-1">
                  Category
                </span>
                <select
                  value={activeTodo.category || 'Work'}
                  onChange={(e) => updateActiveTodoField('category', e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2 text-xs text-slate-900 dark:text-white outline-none"
                >
                  {customLists.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-zinc-400 block px-1 mb-1">
                  Priority
                </span>
                <select
                  value={activeTodo.priority || 'medium'}
                  onChange={(e) => updateActiveTodoField('priority', e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2 text-xs text-slate-900 dark:text-white outline-none capitalize"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>

            {/* 6. Notes Textarea */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-zinc-400 block px-1">
                Add Note
              </span>
              <textarea
                rows={4}
                value={activeTodo.notes || activeTodo.description || ''}
                onChange={(e) => updateActiveTodoField('notes', e.target.value)}
                placeholder="Add details, instructions, or meeting links..."
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-3 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none resize-none"
              />
            </div>

            {/* 7. Connected App Bridges (Focus & Notes) */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-purple-500/10 via-indigo-500/10 to-transparent border border-purple-200/80 dark:border-purple-800/60 space-y-3">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400 block px-1">
                Connected App Bridges
              </span>

              {/* Focus Timer Bridge */}
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-slate-700 dark:text-zinc-200">
                  <Timer size={14} className="text-purple-500" />
                  <span>Focus Logged:</span>
                  <span className="font-bold">{activeTodo.focusMinutes || 0} mins</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    navigate(`/focus?taskId=${activeTodo._id}&taskTitle=${encodeURIComponent(activeTodo.title)}`);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-[11px] flex items-center gap-1 shadow-2xs transition"
                >
                  <Play size={10} className="fill-white" />
                  <span>Start Focus</span>
                </button>
              </div>

              {/* Notes Bridge */}
              <div className="pt-2 border-t border-slate-200/60 dark:border-zinc-700/60">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-slate-700 dark:text-zinc-200">
                    <FileText size={14} className="text-amber-500" />
                    <span>Project Note:</span>
                  </div>
                  {activeTodo.linkedNoteId ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => navigate(`/notes?id=${activeTodo.linkedNoteId}`)}
                        className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] flex items-center gap-1 shadow-2xs transition"
                      >
                        <span>Open Note →</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateActiveTodoField('linkedNoteId', null)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-500 text-[10px]"
                        title="Unlink note"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleCreateLinkedNote(activeTodo)}
                      className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-zinc-700 hover:bg-purple-100 dark:hover:bg-purple-900/50 hover:text-purple-700 dark:hover:text-purple-300 text-slate-700 dark:text-zinc-200 font-bold text-[11px] flex items-center gap-1 transition"
                    >
                      <Plus size={11} />
                      <span>Create Note</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Drawer Footer: Delete & Info */}
          <div className="pt-4 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs text-slate-400">
            <span>
              Created {new Date(activeTodo.createdAt || Date.now()).toLocaleDateString()}
            </span>
            <button
              type="button"
              onClick={() => handleDeleteTask(activeTodo._id)}
              className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition flex items-center gap-1 font-semibold"
            >
              <Trash2 size={14} />
              <span>Delete</span>
            </button>
          </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: ADD CUSTOM LIST                                   */}
      {/* ======================================================== */}
      {showNewListModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in"
          onClick={() => setShowNewListModal(false)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-zinc-900 border-t sm:border border-slate-200 dark:border-zinc-800 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 animate-sheet-up sm:animate-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Drag Indicator */}
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-zinc-700 mx-auto -mt-1 mb-1 sm:hidden shrink-0" />

            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <FolderPlus size={16} className="text-purple-600 dark:text-purple-400" />
                <span>Create New List</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowNewListModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleAddCustomList} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  List Name
                </label>
                <input
                  type="text"
                  required
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  placeholder="e.g. Groceries, Book Club, Side Project..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-purple-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewListModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-xs"
                >
                  Create List
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: MORNING "PLAN MY DAY" KICKOFF                      */}
      {/* ======================================================== */}
      {showPlanMyDayModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in"
          onClick={() => setShowPlanMyDayModal(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-zinc-900 border-t sm:border border-slate-200 dark:border-zinc-800 rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4 max-h-[88vh] sm:max-h-[85vh] flex flex-col animate-sheet-up sm:animate-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Drag Indicator */}
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-zinc-700 mx-auto -mt-1 mb-1 sm:hidden shrink-0" />

            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold shadow-2xs">
                  <Sun size={20} className="fill-amber-500" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Plan My Day</span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs font-bold border border-amber-200 dark:border-amber-800">
                      {suggestedTasks.length} suggestions
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400 dark:text-zinc-500">
                    Hand-pick priority goals from your backlog to focus on today
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPlanMyDayModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 transition"
              >
                <X size={16} />
              </button>
            </div>

            {/* Suggestions Stream */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {suggestedTasks.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto text-xl">
                    ✨
                  </div>
                  <p className="font-bold text-sm text-slate-800 dark:text-zinc-200">You're all set!</p>
                  <p className="text-xs text-slate-400 max-w-xs mx-auto">
                    All your active tasks are already in My Day or marked complete. Have a productive day!
                  </p>
                </div>
              ) : (
                suggestedTasks.slice(0, 15).map((task) => (
                  <div
                    key={task._id}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-700/60 flex items-center justify-between gap-3 hover:border-amber-300 dark:hover:border-amber-700 transition group"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-800 dark:text-zinc-200 truncate">
                        {task.title}
                      </p>
                      <div className="flex items-center gap-2 mt-1 flex-wrap text-[11px]">
                        <span className="px-1.5 py-0.5 rounded-md bg-slate-200 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300 font-semibold">
                          {task.category || 'General'}
                        </span>
                        {task.priority && task.priority !== 'medium' && (
                          <span
                            className={`px-1.5 py-0.5 rounded-md font-bold uppercase text-[10px] ${
                              task.priority === 'urgent'
                                ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {task.priority}
                          </span>
                        )}
                        {task.dueDate && (
                          <span className="text-slate-400 dark:text-zinc-500 flex items-center gap-1">
                            <Clock size={11} />
                            {new Date(task.dueDate).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleMyDay(task._id)}
                      className="px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs flex items-center gap-1 shadow-2xs shrink-0 transition"
                      title="Add to today's focus list"
                    >
                      <Plus size={13} />
                      <span>Add</span>
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Modal Actions */}
            <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400">
                Tip: Tasks in My Day automatically reset each morning.
              </span>
              <div className="flex items-center gap-2">
                {suggestedTasks.length > 0 && (
                  <button
                    type="button"
                    onClick={handleAddAllSuggestions}
                    className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition shadow-xs flex items-center gap-1.5"
                  >
                    <Wand2 size={13} />
                    <span>Add Top 10</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowPlanMyDayModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold transition"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: EVENING REVIEW & CELEBRATION                       */}
      {/* ======================================================== */}
      {showEveningReviewModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in"
          onClick={() => setShowEveningReviewModal(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-zinc-900 border-t sm:border border-slate-200 dark:border-zinc-800 rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 max-h-[88vh] sm:max-h-[85vh] flex flex-col animate-sheet-up sm:animate-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Drag Indicator */}
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-zinc-700 mx-auto -mt-1 mb-1 sm:hidden shrink-0" />

            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold shadow-2xs">
                  <Moon size={20} className="fill-indigo-500" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Evening Review</span>
                    <PartyPopper size={16} className="text-purple-500 animate-bounce" />
                  </h3>
                  <p className="text-xs text-slate-400 dark:text-zinc-500">
                    Celebrate today's wins and set tomorrow up for calm success
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEveningReviewModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 transition"
              >
                <X size={16} />
              </button>
            </div>

            {/* Scorecard Banner */}
            <div className="p-4 rounded-2xl bg-gradient-to-tr from-indigo-500/10 via-purple-500/10 to-pink-500/10 border border-indigo-200/60 dark:border-indigo-900/40 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                    Today's Scorecard
                  </p>
                  <p className="text-xl font-black text-slate-900 dark:text-white">
                    {completedToday.length} Tasks Conquered
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-400 font-semibold">Remaining in My Day</p>
                  <p className="text-xl font-bold text-amber-600 dark:text-amber-400">
                    {pendingMyDay.length}
                  </p>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-slate-200 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-indigo-500 to-purple-600 h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${
                      completedToday.length + pendingMyDay.length > 0
                        ? Math.round(
                            (completedToday.length / (completedToday.length + pendingMyDay.length)) * 100
                          )
                        : 100
                    }%`,
                  }}
                />
              </div>
            </div>

            {/* Unfinished tasks section if any */}
            {pendingMyDay.length > 0 ? (
              <div className="space-y-2 flex-1 overflow-y-auto">
                <p className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                  {pendingMyDay.length} unfinished {pendingMyDay.length === 1 ? 'task' : 'tasks'} in My Day:
                </p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {pendingMyDay.map((t) => (
                    <div
                      key={t._id}
                      className="p-2 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-700/60 flex items-center justify-between text-xs"
                    >
                      <span className="text-slate-800 dark:text-zinc-200 truncate font-medium">
                        {t.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleComplete(t._id, false)}
                        className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold hover:underline shrink-0 ml-2"
                      >
                        Mark Done
                      </button>
                    </div>
                  ))}
                </div>

                <div className="pt-2 flex flex-col sm:flex-row items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClearMyDayPending}
                    className="w-full sm:w-auto flex-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold transition flex items-center justify-center gap-1.5"
                  >
                    <span>Move Back to Backlog</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCompleteAllMyDayPending}
                    className="w-full sm:w-auto flex-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-xs flex items-center justify-center gap-1.5"
                  >
                    <CheckCheck size={14} />
                    <span>Complete All Remaining</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/60 text-center space-y-1">
                <p className="font-bold text-sm text-emerald-700 dark:text-emerald-300">
                  🎉 Zero items pending! Inbox Zero achieved!
                </p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  You accomplished everything on your plate today. Relax and enjoy your evening.
                </p>
              </div>
            )}

            {/* Motivational Quote & Close */}
            <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between">
              <span className="text-[11px] italic text-slate-400">
                "Rest well. Consistency compounds."
              </span>
              <button
                type="button"
                onClick={() => setShowEveningReviewModal(false)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-xs"
              >
                Done for Today
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: DAILY STANDUP & SUMMARY EXPORT (Feature 8)        */}
      {/* ======================================================== */}
      {showStandupModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in"
          onClick={() => setShowStandupModal(false)}
        >
          <div
            className="w-full max-w-xl bg-white dark:bg-zinc-900 border-t sm:border border-slate-200 dark:border-zinc-800 rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4 max-h-[88vh] sm:max-h-[85vh] flex flex-col animate-sheet-up sm:animate-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Drag Indicator */}
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-zinc-700 mx-auto -mt-1 mb-1 sm:hidden shrink-0" />

            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold shadow-2xs">
                  <FileText size={18} />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Daily Standup Summary</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-200 dark:border-emerald-800">
                      Copied 📋
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400 dark:text-zinc-500">
                    Formatted markdown ready for your team sync, Slack, or daily log
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowStandupModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 transition"
              >
                <X size={16} />
              </button>
            </div>

            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/60 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Completed
                </p>
                <p className="text-lg font-black text-emerald-900 dark:text-emerald-200">
                  {todos.filter((t) => t.completed || t.status === 'done').length}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/60 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                  In Progress
                </p>
                <p className="text-lg font-black text-indigo-900 dark:text-indigo-200">
                  {
                    todos.filter(
                      (t) =>
                        !t.completed &&
                        (t.status === 'in_progress' ||
                          (!t.status && t.subtasks?.length > 0 && t.subtasks.some((s) => s.completed)))
                    ).length
                  }
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-100/70 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400">
                  Up Next / To Do
                </p>
                <p className="text-lg font-black text-slate-900 dark:text-white">
                  {
                    todos.filter(
                      (t) =>
                        !t.completed &&
                        (t.status === 'todo' ||
                          (!t.status && (!t.subtasks || t.subtasks.length === 0 || !t.subtasks.some((s) => s.completed))))
                    ).length
                  }
                </p>
              </div>
            </div>

            {/* Markdown Display Area */}
            <div className="flex-1 overflow-y-auto rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 p-4 font-mono text-xs text-slate-800 dark:text-zinc-200 leading-relaxed whitespace-pre-wrap select-all">
              {standupMarkdown}
            </div>

            {/* Modal Actions */}
            <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400">
                Already saved to your system clipboard.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadStandup}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-bold transition flex items-center gap-1.5"
                  title="Download as .md file"
                >
                  <Download size={13} />
                  <span>Download .md</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyStandup}
                  className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition shadow-xs flex items-center gap-1.5"
                >
                  <Copy size={13} />
                  <span>Copy Again</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowStandupModal(false)}
                  className="px-4 py-1.5 rounded-xl bg-slate-200 dark:bg-zinc-700 hover:bg-slate-300 dark:hover:bg-zinc-600 text-slate-800 dark:text-white text-xs font-bold transition"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
