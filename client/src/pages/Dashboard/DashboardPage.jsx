import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  CheckCircle2,
  Circle,
  Flame,
  Timer,
  CheckSquare,
  Bell,
  ArrowRight,
  TrendingUp,
  Plus,
  Play,
  Calendar as CalendarIcon,
  AlarmClock,
  FileText,
  SlidersHorizontal,
  X,
  RotateCcw,
  Eye,
  Check,
  GripVertical,
  Maximize2,
  Minimize2,
  LayoutGrid,
  CheckCheck,
  Trophy,
  Video,
} from 'lucide-react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';
import { WeeklyWrapModal } from '../../components/Dashboard/WeeklyWrapModal';

const AWS_DEFAULT_WIDGETS = [
  { id: 'metrics', title: 'Productivity Summary', width: 'full', visible: true },
  { id: 'today_tasks', title: 'Actionable Tasks', width: 'half', visible: true },
  { id: 'habits', title: 'Habit Consistency', width: 'half', visible: true },
  { id: 'reminders', title: 'Urgent Reminders', width: 'half', visible: true },
  { id: 'focus_launcher', title: 'Active Focus Session', width: 'half', visible: true },
  { id: 'alarms', title: 'Next Scheduled Alarms', width: 'half', visible: true },
  { id: 'scratchpad', title: 'Quick Notes & Ideas', width: 'half', visible: true },
];

export const DashboardPage = () => {
  const { user, updateProfile } = useAuth();
  const { toast } = useNotification();
  const navigate = useNavigate();

  // Instant SWR Cache for 0ms Perceived Dashboard Load
  const [cachedSnapshot] = useState(() => {
    try {
      const saved = localStorage.getItem('seyal_dashboard_snapshot');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  });

  const [loading, setLoading] = useState(() => !cachedSnapshot);
  const [todos, setTodos] = useState(() => cachedSnapshot?.todos || []);
  const [habits, setHabits] = useState(() => cachedSnapshot?.habits || []);
  const [reminders, setReminders] = useState(() => cachedSnapshot?.reminders || []);
  const [alarms, setAlarms] = useState(() => cachedSnapshot?.alarms || []);
  const [events, setEvents] = useState(() => cachedSnapshot?.events || []);
  const [analytics, setAnalytics] = useState(() => cachedSnapshot?.analytics || null);

  // AWS Dashboard Layout & Drag-and-Drop state
  const [isEditingLayout, setIsEditingLayout] = useState(false);
  const [showAddWidgetModal, setShowAddWidgetModal] = useState(false);
  const [showWeeklyWrap, setShowWeeklyWrap] = useState(false);
  const [draggedWidgetId, setDraggedWidgetId] = useState(null);
  const [dragOverWidgetId, setDragOverWidgetId] = useState(null);

  // Close modal on Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showAddWidgetModal) setShowAddWidgetModal(false);
        if (showWeeklyWrap) setShowWeeklyWrap(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showAddWidgetModal, showWeeklyWrap]);

  const [widgets, setWidgets] = useState(() => {
    try {
      const saved = localStorage.getItem('seyal_aws_dashboard_widgets');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return AWS_DEFAULT_WIDGETS;
  });

  const saveWidgetsLayout = (newWidgets) => {
    setWidgets(newWidgets);
    localStorage.setItem('seyal_aws_dashboard_widgets', JSON.stringify(newWidgets));
    updateProfile({ preferences: { dashboardWidgets: newWidgets } }).catch(() => {});
  };

  const fetchDashboardData = async () => {
    try {
      const [todosRes, habitsRes, remindersRes, alarmsRes, analyticsRes, eventsRes] = await Promise.all([
        api.getTodos().catch(() => ({ data: [] })),
        api.getHabits().catch(() => ({ data: [] })),
        api.getReminders().catch(() => ({ data: [] })),
        api.getAlarms().catch(() => ({ data: [] })),
        api.getAnalytics().catch(() => ({ data: null })),
        api.getEvents().catch(() => ({ data: [] })),
      ]);

      const snap = {
        todos: todosRes?.data || [],
        habits: habitsRes?.data || [],
        reminders: remindersRes?.data || [],
        alarms: alarmsRes?.data || [],
        analytics: analyticsRes?.data || null,
        events: eventsRes?.data || [],
      };
      setTodos(snap.todos);
      setHabits(snap.habits);
      setReminders(snap.reminders);
      setAlarms(snap.alarms);
      setAnalytics(snap.analytics);
      setEvents(snap.events);
      try {
        localStorage.setItem('seyal_dashboard_snapshot', JSON.stringify(snap));
      } catch (e) {}
    } catch (err) {
      console.error('Failed to load dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    const handleUpdate = () => fetchDashboardData();
    const handleWeeklyWrap = () => setShowWeeklyWrap(true);

    window.addEventListener('seyal_dashboard_updated', handleUpdate);
    window.addEventListener('seyal_todos_updated', handleUpdate);
    window.addEventListener('seyal_notes_updated', handleUpdate);
    window.addEventListener('seyal_open_weekly_wrap', handleWeeklyWrap);
    return () => {
      window.removeEventListener('seyal_dashboard_updated', handleUpdate);
      window.removeEventListener('seyal_todos_updated', handleUpdate);
      window.removeEventListener('seyal_notes_updated', handleUpdate);
      window.removeEventListener('seyal_open_weekly_wrap', handleWeeklyWrap);
    };
  }, []);

  const handleToggleTodo = async (id) => {
    sounds.playClick();
    try {
      const res = await api.toggleTodo(id);
      setTodos((prev) => prev.map((t) => (t._id === id ? res.data : t)));
      if (res.data.completed) sounds.playComplete();
    } catch (err) {
      toast('Failed to update task', 'error');
    }
  };

  const handleToggleHabit = (id) => {
    sounds.playClick();
    const today = new Date().toISOString().slice(0, 10);
    const habit = habits.find((h) => h._id === id);
    if (!habit) return;

    const completed = habit.completedDates || [];
    const wasCompleted = completed.includes(today);
    const updatedDates = wasCompleted
      ? completed.filter((d) => d !== today)
      : [...completed, today];

    // Instant optimistic update
    setHabits((prev) =>
      prev.map((h) => (h._id === id ? { ...h, completedDates: updatedDates } : h))
    );
    if (!wasCompleted) sounds.playComplete();

    api
      .toggleHabitDate(id, today)
      .then((res) => {
        if (res?.data) {
          setHabits((prev) => prev.map((h) => (h._id === id ? res.data : h)));
        }
      })
      .catch(() => {
        setHabits((prev) => prev.map((h) => (h._id === id ? habit : h)));
        toast('Failed to update habit', 'error');
      });
  };

  // Drag and drop handlers (AWS Dashboard Tile reordering)
  const handleDragStart = (e, widgetId) => {
    setDraggedWidgetId(widgetId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', widgetId);
  };

  const handleDragOver = (e, widgetId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (widgetId !== dragOverWidgetId) {
      setDragOverWidgetId(widgetId);
    }
  };

  const handleDragLeave = () => {
    setDragOverWidgetId(null);
  };

  const handleDrop = (e, targetWidgetId) => {
    e.preventDefault();
    if (!draggedWidgetId || draggedWidgetId === targetWidgetId) {
      setDraggedWidgetId(null);
      setDragOverWidgetId(null);
      return;
    }

    const currentIndex = widgets.findIndex((w) => w.id === draggedWidgetId);
    const targetIndex = widgets.findIndex((w) => w.id === targetWidgetId);

    if (currentIndex === -1 || targetIndex === -1) return;

    const updated = [...widgets];
    const [moved] = updated.splice(currentIndex, 1);
    updated.splice(targetIndex, 0, moved);

    saveWidgetsLayout(updated);
    setDraggedWidgetId(null);
    setDragOverWidgetId(null);
    sounds.playClick();
    toast('Dashboard layout updated!', 'info');
  };

  const handleDragEnd = () => {
    setDraggedWidgetId(null);
    setDragOverWidgetId(null);
  };

  const toggleWidgetWidth = (widgetId) => {
    const updated = widgets.map((w) =>
      w.id === widgetId ? { ...w, width: w.width === 'full' ? 'half' : 'full' } : w
    );
    saveWidgetsLayout(updated);
    sounds.playClick();
  };

  const toggleWidgetVisibility = (widgetId) => {
    const updated = widgets.map((w) =>
      w.id === widgetId ? { ...w, visible: !w.visible } : w
    );
    saveWidgetsLayout(updated);
    sounds.playClick();
  };

  const resetToAWSDefault = () => {
    saveWidgetsLayout(AWS_DEFAULT_WIDGETS);
    toast('Dashboard restored to default AWS layout', 'success');
    sounds.playClick();
  };

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  // RENDER WIDGET CONTENT
  const renderWidgetContent = (widgetId) => {
    switch (widgetId) {
      case 'metrics':
        return (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-zinc-800/80 border border-indigo-100 dark:border-zinc-700/60">
              <div className="flex items-center justify-between text-indigo-600 dark:text-indigo-400 mb-2">
                <span className="text-xs font-semibold">Productivity Score</span>
                <TrendingUp size={16} />
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white">
                {analytics?.productivityScore ?? 88}
                <span className="text-xs font-semibold text-slate-400 dark:text-zinc-500 ml-1">/100</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">Calculated from completed tasks & habits</p>
            </div>

            <div className="p-4 rounded-2xl bg-cyan-50/70 dark:bg-zinc-800/80 border border-cyan-100 dark:border-zinc-700/60">
              <div className="flex items-center justify-between text-cyan-600 dark:text-cyan-400 mb-2">
                <span className="text-xs font-semibold">Deep Focus</span>
                <Timer size={16} />
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white">
                {analytics?.totalFocusMinutes ?? 0}
                <span className="text-xs font-semibold text-slate-400 dark:text-zinc-500 ml-1">mins</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">Logged pomodoro sessions</p>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-zinc-800/80 border border-emerald-100 dark:border-zinc-700/60">
              <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 mb-2">
                <span className="text-xs font-semibold">Completed Tasks</span>
                <CheckSquare size={16} />
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white">
                {todos.filter((t) => t.completed).length}
                <span className="text-xs font-semibold text-slate-400 dark:text-zinc-500 ml-1">/ {todos.length}</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">Tasks resolved today</p>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-zinc-800/80 border border-amber-100 dark:border-zinc-700/60">
              <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 mb-2">
                <span className="text-xs font-semibold">Active Habits</span>
                <Flame size={16} />
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white">
                {habits.length}
                <span className="text-xs font-semibold text-slate-400 dark:text-zinc-500 ml-1">tracked</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">Consistency trackers active</p>
            </div>
          </div>
        );

      case 'today_tasks':
        return (
          <div className="space-y-2.5">
            {todos.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-xs text-slate-500 dark:text-zinc-400">No tasks created yet</p>
                <button
                  onClick={() => navigate('/todos')}
                  className="mt-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                >
                  <Plus size={12} /> Add your first task
                </button>
              </div>
            ) : (
              todos.slice(0, 5).map((todo) => (
                <div
                  key={todo._id}
                  onClick={() => handleToggleTodo(todo._id)}
                  className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition cursor-pointer group border border-transparent hover:border-slate-200 dark:hover:border-zinc-700"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button className="text-slate-400 group-hover:text-indigo-600 transition">
                      {todo.completed ? (
                        <CheckCircle2 size={16} className="text-emerald-500" />
                      ) : (
                        <Circle size={16} />
                      )}
                    </button>
                    <span
                      className={`text-xs truncate ${
                        todo.completed
                          ? 'line-through text-slate-400 dark:text-zinc-500'
                          : 'text-slate-800 dark:text-zinc-200 font-medium'
                      }`}
                    >
                      {todo.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        sounds.playClick();
                        navigate(`/focus?taskId=${todo._id}&taskTitle=${encodeURIComponent(todo.title)}`);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-md bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-300 transition text-[10px] font-bold flex items-center gap-1"
                      title="Start Focus Timer for this task"
                    >
                      <Play size={9} className="fill-purple-600" />
                      <span className="hidden sm:inline">Focus</span>
                    </button>
                    {todo.priority && (
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                          todo.priority === 'high'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                            : todo.priority === 'medium'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                            : 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {todo.priority}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
            <div className="pt-2 text-right">
              <button
                onClick={() => navigate('/todos')}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
              >
                <span>View all tasks</span>
                <ArrowRight size={12} />
              </button>
            </div>
          </div>
        );

      case 'habits':
        return (
          <div className="space-y-2.5">
            {habits.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-xs text-slate-500 dark:text-zinc-400">No habit routines set up</p>
                <button
                  onClick={() => navigate('/habits')}
                  className="mt-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                >
                  <Plus size={12} /> Start a habit
                </button>
              </div>
            ) : (
              habits.slice(0, 5).map((habit) => {
                const todayStr = new Date().toISOString().slice(0, 10);
                const isDoneToday = (habit.completedDates || []).includes(todayStr);

                return (
                  <div
                    key={habit._id}
                    onClick={() => handleToggleHabit(habit._id)}
                    className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition cursor-pointer border border-transparent hover:border-slate-200 dark:hover:border-zinc-700"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="text-base">{habit.icon || '🔥'}</div>
                      <div>
                        <p className="text-xs font-semibold text-slate-800 dark:text-zinc-200">{habit.title}</p>
                        <p className="text-[10px] text-slate-400 dark:text-zinc-500">
                          Streak: {habit.streak || 0} days
                        </p>
                      </div>
                    </div>
                    <button
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                        isDoneToday
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                          : 'bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300'
                      }`}
                    >
                      {isDoneToday ? <Check size={12} /> : null}
                      <span>{isDoneToday ? 'Done' : 'Check'}</span>
                    </button>
                  </div>
                );
              })
            )}
            <div className="pt-2 text-right">
              <button
                onClick={() => navigate('/habits')}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
              >
                <span>Track habit streaks</span>
                <ArrowRight size={12} />
              </button>
            </div>
          </div>
        );

      case 'reminders':
        return (
          <div className="space-y-2.5">
            {reminders.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-xs text-slate-500 dark:text-zinc-400">No pending reminders</p>
                <button
                  onClick={() => navigate('/reminders')}
                  className="mt-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                >
                  <Plus size={12} /> Create reminder
                </button>
              </div>
            ) : (
              reminders.slice(0, 4).map((rem) => (
                <div
                  key={rem._id}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/60 dark:border-zinc-700/60 flex items-center justify-between"
                >
                  <div className="flex items-center gap-2">
                    <Bell size={14} className="text-amber-500 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-slate-800 dark:text-zinc-200">{rem.title}</p>
                      <p className="text-[10px] text-slate-500 dark:text-zinc-400">
                        {rem.date ? new Date(rem.date).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'No due date'}
                      </p>
                    </div>
                  </div>
                  {rem.priority && (
                    <span className="text-[10px] uppercase font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 px-2 py-0.5 rounded-full">
                      {rem.priority}
                    </span>
                  )}
                </div>
              ))
            )}
            <div className="pt-2 text-right">
              <button
                onClick={() => navigate('/reminders')}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
              >
                <span>Manage reminders</span>
                <ArrowRight size={12} />
              </button>
            </div>
          </div>
        );

      case 'focus_launcher':
        return (
          <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-50/70 to-purple-50/70 dark:from-zinc-800/80 dark:to-zinc-800/60 border border-indigo-100 dark:border-zinc-700/60 flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                  Deep Work Engine
                </span>
                <Timer size={18} className="text-indigo-600 dark:text-indigo-400" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">25-Minute Pomodoro Focus</h4>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                Trigger synchronized soundscapes, full-screen zen mode, and ambient focus.
              </p>
            </div>
            <div className="pt-4 flex items-center gap-2">
              <button
                onClick={() => navigate('/focus')}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm flex items-center gap-2 transition"
              >
                <Play size={13} fill="white" />
                <span>Launch Focus Timer</span>
              </button>
              <button
                onClick={() => navigate('/calendar')}
                className="px-3 py-2 rounded-xl bg-white dark:bg-zinc-700 hover:bg-slate-50 text-slate-700 dark:text-zinc-200 text-xs font-semibold border border-slate-200 dark:border-zinc-600 transition flex items-center gap-1.5"
              >
                <CalendarIcon size={13} />
                <span>Calendar</span>
              </button>
            </div>
          </div>
        );

      case 'alarms':
        return (
          <div className="space-y-2.5">
            {alarms.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-xs text-slate-500 dark:text-zinc-400">No active alarms set</p>
                <button
                  onClick={() => navigate('/alarms')}
                  className="mt-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                >
                  <Plus size={12} /> Set an alarm
                </button>
              </div>
            ) : (
              alarms.slice(0, 3).map((alarm) => (
                <div
                  key={alarm._id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/60 dark:border-zinc-700/60 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400">
                      <AlarmClock size={16} />
                    </div>
                    <div>
                      <p className="text-base font-bold text-slate-900 dark:text-white">{alarm.time}</p>
                      <p className="text-[10px] text-slate-500 dark:text-zinc-400">{alarm.title || 'Alarm'}</p>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      alarm.active
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                        : 'bg-slate-200 text-slate-600 dark:bg-zinc-700 dark:text-zinc-400'
                    }`}
                  >
                    {alarm.active ? 'Active' : 'Off'}
                  </span>
                </div>
              ))
            )}
            <div className="pt-2 text-right">
              <button
                onClick={() => navigate('/alarms')}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
              >
                <span>Alarm Clock & Wallpapers</span>
                <ArrowRight size={12} />
              </button>
            </div>
          </div>
        );

      case 'scratchpad':
        return (
          <div className="space-y-3">
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Quickly capture your next spark, ideas, or meeting notes right away.
            </p>
            <div className="p-3 rounded-2xl bg-amber-50/50 dark:bg-zinc-800/50 border border-amber-200/60 dark:border-zinc-700/60">
              <p className="text-xs italic text-slate-700 dark:text-zinc-300">
                "Small daily disciplines repeated consistently lead to exponential achievement."
              </p>
            </div>
            <div className="pt-1 flex items-center gap-2">
              <button
                onClick={() => navigate('/notes')}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 transition"
              >
                <FileText size={13} />
                <span>Open Notes Workspace</span>
              </button>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  const visibleWidgets = widgets.filter((w) => w.visible);
  const gridWidgets = visibleWidgets.filter((w) => w.id !== 'metrics');

  return (
    <div className="space-y-6">
      {/* Top Welcome & AWS Layout Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm transition-colors">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider mb-1">
            <Sparkles size={14} />
            <span>Seyal Productivity Suite</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {greeting}, {user?.name || 'Explorer'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            Today is {today} — your workspace is ready.
          </p>
        </div>

        {/* AWS-style Customize Button */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {isEditingLayout ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowAddWidgetModal(true)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <Plus size={14} />
                <span>Add / Manage Widgets</span>
              </button>

              <button
                onClick={resetToAWSDefault}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 transition"
                title="Reset to default AWS layout"
              >
                <RotateCcw size={15} />
              </button>

              <button
                onClick={() => setIsEditingLayout(false)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition"
              >
                <CheckCheck size={14} />
                <span>Done Editing</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setShowWeeklyWrap(true);
                  sounds.playClick();
                }}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-pink-500/10 hover:from-indigo-500/20 hover:to-pink-500/20 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 text-xs font-bold flex items-center gap-1.5 transition shadow-2xs group"
                title="View your Spotify-style Weekly Productivity Wrap & Heatmap"
              >
                <Trophy size={14} className="text-purple-600 dark:text-purple-400 group-hover:scale-110 transition" />
                <span>Weekly Wrap</span>
              </button>

              <button
                onClick={() => {
                  setIsEditingLayout(true);
                  sounds.playClick();
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 text-xs font-semibold border border-slate-200 dark:border-zinc-700 flex items-center gap-2 transition"
              >
                <LayoutGrid size={14} />
                <span>Customize</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Editing Mode Banner (Like AWS Console) */}
      {isEditingLayout && (
        <div className="p-4 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-600 text-white">
              <GripVertical size={16} />
            </div>
            <div>
              <p className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                AWS Dashboard Layout Mode
              </p>
              <p className="text-[11px] text-indigo-700 dark:text-indigo-300">
                Drag tiles by their grip handle <span className="font-mono">⠿</span> to reorder. Toggle widget size between 1-column and full-width.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddWidgetModal(true)}
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-800 text-indigo-700 dark:text-indigo-300 text-xs font-bold shadow-xs border border-indigo-200 dark:border-zinc-700"
            >
              Widget Gallery ({visibleWidgets.length}/{widgets.length})
            </button>
            <button
              onClick={() => setIsEditingLayout(false)}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold"
            >
              Save & Exit
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 1. PRODUCTIVITY SUMMARY (FIRST)                          */}
      {/* ======================================================== */}
      <div className="rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-6 shadow-sm space-y-4 transition-colors">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
              <TrendingUp size={16} />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                Productivity Summary
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Daily performance overview across tasks, deep focus, and habits
              </p>
            </div>
          </div>
          <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
            Live Metrics
          </span>
        </div>

        {renderWidgetContent('metrics')}
      </div>

      {/* ======================================================== */}
      {/* 2. TODAY'S CONNECTED COCKPIT (SECOND)                   */}
      {/* ======================================================== */}
      <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-tr from-purple-500/5 via-indigo-500/5 to-transparent border border-purple-200/60 dark:border-zinc-800 space-y-4 shadow-sm bg-white dark:bg-zinc-900 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center font-bold shadow-xs">
              <Sparkles size={16} />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <span>Today's Connected Cockpit</span>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
                  Live Unified Sync
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Calendar events, Kanban tasks, and Daily habits connected in one flow
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={() => navigate('/todos')}
              className="text-purple-600 dark:text-purple-400 font-bold hover:underline"
            >
              To-Do Board →
            </button>
            <span className="text-slate-300 dark:text-zinc-700">•</span>
            <button
              onClick={() => navigate('/calendar')}
              className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
            >
              Calendar →
            </button>
          </div>
        </div>

        {/* 3 Quick-Action Connected Lanes */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* 1. Calendar Lane */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-700/60 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              <span className="flex items-center gap-1.5">
                <CalendarIcon size={13} />
                <span>Schedule & Meetings</span>
              </span>
              <span>{events.length}</span>
            </div>
            {events.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-2">No meetings scheduled today.</p>
            ) : (
              <div className="space-y-1.5">
                {events.slice(0, 3).map((ev) => (
                  <div
                    key={ev._id}
                    className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800 flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="font-bold text-slate-800 dark:text-zinc-200 truncate">{ev.title}</p>
                        {ev.meetingType === 'online' && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300 font-extrabold shrink-0">
                            Online
                          </span>
                        )}
                        {ev.meetingType === 'offline' && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 font-extrabold shrink-0">
                            Room
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400">
                        {new Date(ev.startDate).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                        {ev.roomLocation ? ` • ${ev.roomLocation.split('(')[0].trim()}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 ml-1.5">
                      {ev.meetingUrl && (
                        <a
                          href={ev.meetingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2 py-0.5 rounded text-[10px] bg-cyan-600 hover:bg-cyan-500 text-white font-bold flex items-center gap-1 shadow-2xs"
                          title="Join video call"
                        >
                          <Video size={10} />
                          <span>Join</span>
                        </a>
                      )}
                      {ev.noteId ? (
                        <button
                          onClick={() => navigate(`/notes?id=${ev.noteId}`)}
                          className="px-2 py-0.5 rounded text-[10px] bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 font-bold hover:bg-amber-100"
                          title="Open attached meeting note"
                        >
                          📄 Note
                        </button>
                      ) : (
                        <button
                          onClick={() => navigate('/calendar')}
                          className="px-2 py-0.5 rounded text-[10px] bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 font-bold hover:bg-indigo-100"
                        >
                          View
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. My Day Task Lane with Focus Timer */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-700/60 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-purple-600 dark:text-purple-400">
              <span className="flex items-center gap-1.5">
                <CheckSquare size={13} />
                <span>Today's Focus Tasks</span>
              </span>
              <span>{todos.filter((t) => t.isMyDay && !t.completed).length}</span>
            </div>
            {todos.filter((t) => t.isMyDay && !t.completed).length === 0 ? (
              <p className="text-xs text-slate-400 italic py-2">No pending tasks in My Day.</p>
            ) : (
              <div className="space-y-1.5">
                {todos
                  .filter((t) => t.isMyDay && !t.completed)
                  .slice(0, 3)
                  .map((t) => (
                    <div
                      key={t._id}
                      className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800 flex items-center justify-between text-xs"
                    >
                      <span className="font-bold text-slate-800 dark:text-zinc-200 truncate flex-1">
                        {t.title}
                      </span>
                      <button
                        onClick={() => navigate(`/focus?taskId=${t._id}&taskTitle=${encodeURIComponent(t.title)}`)}
                        className="px-2 py-0.5 rounded bg-purple-50 hover:bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 font-bold text-[10px] flex items-center gap-1 shrink-0 ml-1"
                        title="Start focus timer on this task"
                      >
                        <Play size={8} className="fill-purple-600" />
                        <span>Focus</span>
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* 3. Daily Habits Lane */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-700/60 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <span className="flex items-center gap-1.5">
                <Flame size={13} />
                <span>Daily Habits</span>
              </span>
              <span>{habits.length}</span>
            </div>
            {habits.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-2">No habits configured.</p>
            ) : (
              <div className="space-y-1.5">
                {habits.slice(0, 3).map((h) => {
                  const todayStr = new Date().toISOString().slice(0, 10);
                  const isDone = (h.completedDates || []).includes(todayStr);
                  return (
                    <div
                      key={h._id}
                      onClick={() => handleToggleHabit(h._id)}
                      className={`p-2 rounded-xl border flex items-center justify-between text-xs cursor-pointer select-none transition ${
                        isDone
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                          : 'bg-white dark:bg-zinc-900 border-slate-200/70 dark:border-zinc-800 hover:border-emerald-400'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate flex-1">
                        <div
                          className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                            isDone ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 dark:border-zinc-600'
                          }`}
                        >
                          {isDone && <Check size={8} strokeWidth={3} />}
                        </div>
                        <span className={`truncate font-semibold ${isDone ? 'line-through text-slate-400' : 'text-slate-800 dark:text-zinc-200'}`}>
                          {h.name}
                        </span>
                      </div>
                      <span className="text-[10px] text-amber-500 font-bold ml-1">🔥 {h.streak || 0}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* DRAGGABLE AWS WIDGET GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {gridWidgets.map((widget) => {
          const isFull = widget.width === 'full';
          const isBeingDragged = draggedWidgetId === widget.id;
          const isDragOver = dragOverWidgetId === widget.id;

          return (
            <div
              key={widget.id}
              draggable={isEditingLayout}
              onDragStart={(e) => handleDragStart(e, widget.id)}
              onDragOver={(e) => handleDragOver(e, widget.id)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, widget.id)}
              onDragEnd={handleDragEnd}
              className={`rounded-3xl bg-white dark:bg-zinc-900 border transition-all duration-200 shadow-sm overflow-hidden flex flex-col ${
                isFull ? 'md:col-span-2' : 'col-span-1'
              } ${
                isBeingDragged ? 'opacity-40 scale-95 border-dashed border-indigo-400' : ''
              } ${
                isDragOver ? 'ring-2 ring-indigo-500 scale-[1.01] border-indigo-500' : 'border-slate-200 dark:border-zinc-800'
              }`}
            >
              {/* AWS-style Widget Header */}
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-zinc-800/80 flex items-center justify-between bg-slate-50/50 dark:bg-zinc-900/60 select-none">
                <div className="flex items-center gap-2">
                  {/* Grip Handle */}
                  <div
                    className={`cursor-grab active:cursor-grabbing p-1 rounded-md text-slate-400 hover:text-indigo-600 transition ${
                      isEditingLayout ? 'text-indigo-600' : ''
                    }`}
                    title={isEditingLayout ? 'Drag to reorder tile' : 'Customize to drag'}
                  >
                    <GripVertical size={16} />
                  </div>
                  <h3 className="font-bold text-xs uppercase tracking-wider text-slate-800 dark:text-zinc-200">
                    {widget.title}
                  </h3>
                </div>

                {/* AWS Tile Action Controls */}
                <div className="flex items-center gap-1">
                  {isEditingLayout ? (
                    <>
                      <button
                        onClick={() => toggleWidgetWidth(widget.id)}
                        className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-500 dark:text-zinc-400 transition"
                        title={isFull ? 'Collapse to half width' : 'Expand to full width'}
                      >
                        {isFull ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                      </button>
                      <button
                        onClick={() => toggleWidgetVisibility(widget.id)}
                        className="p-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/40 text-slate-500 hover:text-rose-600 transition"
                        title="Hide widget from dashboard"
                      >
                        <X size={13} />
                      </button>
                    </>
                  ) : null}
                </div>
              </div>

              {/* Widget Body */}
              <div className="p-5 flex-1">{renderWidgetContent(widget.id)}</div>
            </div>
          );
        })}
      </div>

      {/* AWS Widget Gallery Modal */}
      {showAddWidgetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={() => setShowAddWidgetModal(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <LayoutGrid size={18} className="text-indigo-600 dark:text-indigo-400" />
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  AWS Widget Gallery
                </h3>
              </div>
              <button
                onClick={() => setShowAddWidgetModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Enable or disable tiles for your dashboard view:
            </p>

            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {widgets.map((w) => (
                <div
                  key={w.id}
                  onClick={() => toggleWidgetVisibility(w.id)}
                  className="flex items-center justify-between p-3 rounded-2xl border border-slate-200 dark:border-zinc-800 hover:border-indigo-400 transition cursor-pointer bg-slate-50/50 dark:bg-zinc-800/40"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center text-white text-xs font-bold ${
                        w.visible ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-zinc-700'
                      }`}
                    >
                      {w.visible ? <Check size={13} /> : null}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{w.title}</p>
                      <p className="text-[10px] text-slate-500 dark:text-zinc-400">
                        Size: {w.width === 'full' ? 'Full Width (2 Columns)' : 'Regular (1 Column)'}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-semibold px-2.5 py-1 rounded-full ${
                      w.visible
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                        : 'bg-slate-200 text-slate-600 dark:bg-zinc-700 dark:text-zinc-400'
                    }`}
                  >
                    {w.visible ? 'Visible' : 'Hidden'}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-zinc-800">
              <button
                onClick={resetToAWSDefault}
                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
              >
                Reset to Default
              </button>
              <button
                onClick={() => setShowAddWidgetModal(false)}
                className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold shadow-sm"
              >
                Save & Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Weekly Productivity Wrap Modal */}
      <WeeklyWrapModal
        isOpen={showWeeklyWrap}
        onClose={() => setShowWeeklyWrap(false)}
        todos={todos}
        habits={habits}
        analytics={analytics}
        user={user}
      />
    </div>
  );
};
