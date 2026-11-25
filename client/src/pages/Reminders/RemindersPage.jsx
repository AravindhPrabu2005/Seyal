import React, { useState, useEffect, useMemo } from 'react';
import {
  Bell,
  Plus,
  CheckCircle2,
  Circle,
  Clock,
  Repeat,
  Trash2,
  X,
  Search,
  Smartphone,
  Volume2,
  Sparkles,
  AlertTriangle,
  RotateCcw,
  Edit3,
  Calendar,
  Check,
} from 'lucide-react';
import { api } from '../../api';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

// Local date helpers ensuring phone timezone matches without UTC shift
export const toLocalDateString = (date = new Date()) => {
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const toLocalDatetimeString = (date = new Date()) => {
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

export const RemindersPage = () => {
  const {
    toast,
    notificationPermission,
    requestBrowserPermission,
    testDeviceAlert,
    scheduleReminderNotification,
    soundEnabled,
  } = useNotification();

  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingReminder, setEditingReminder] = useState(null);

  // Form state
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [datetime, setDatetime] = useState('');
  const [priority, setPriority] = useState('medium');
  const [recurring, setRecurring] = useState('none');
  const [category, setCategory] = useState('General');

  // Live ticking current time for the modal
  const [currentModalTime, setCurrentModalTime] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    if (!showModal) return;
    const updateTime = () => {
      setCurrentModalTime(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [showModal]);

  const fetchReminders = async () => {
    try {
      const res = await api.getReminders();
      setReminders(res.data || []);
    } catch (err) {
      toast('Failed to load reminders', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReminders();
  }, []);

  const openCreateModal = () => {
    sounds.playClick();
    setEditingReminder(null);
    resetForm();
    // Default scheduled time to exact current local time
    setDatetime(toLocalDatetimeString(new Date()));
    setShowModal(true);
  };

  const openEditModal = (rem) => {
    sounds.playClick();
    setEditingReminder(rem);
    setTitle(rem.title || '');
    setNotes(rem.notes || '');
    setDatetime(toLocalDatetimeString(new Date(rem.datetime)));
    setPriority(rem.priority || 'medium');
    setRecurring(rem.recurring || 'none');
    setCategory(rem.category || 'General');
    setShowModal(true);
  };

  const resetForm = () => {
    setTitle('');
    setNotes('');
    setDatetime('');
    setPriority('medium');
    setRecurring('none');
    setCategory('General');
    setEditingReminder(null);
  };

  const handleSaveReminder = async (e) => {
    e.preventDefault();
    if (!title.trim() || !datetime) {
      toast('Title and scheduled time are required', 'error');
      return;
    }

    try {
      if (editingReminder) {
        const res = await api.updateReminder(editingReminder._id, {
          title: title.trim(),
          notes: notes.trim(),
          datetime: new Date(datetime).toISOString(),
          priority,
          recurring,
          category,
        });
        setReminders((prev) =>
          prev.map((r) => (r._id === editingReminder._id ? res.data : r))
        );
        toast('Reminder updated successfully! ⏰', 'success');
        if (scheduleReminderNotification) {
          scheduleReminderNotification(res.data);
        }
      } else {
        const res = await api.createReminder({
          title: title.trim(),
          notes: notes.trim(),
          datetime: new Date(datetime).toISOString(),
          priority,
          recurring,
          category,
        });
        setReminders((prev) => [res.data, ...prev]);
        toast('Reminder scheduled! Device alert set ⏰', 'success');
        if (scheduleReminderNotification) {
          scheduleReminderNotification(res.data);
        }

        // If notification permission not yet granted, prompt user to enable it
        if (notificationPermission !== 'granted') {
          setTimeout(() => {
            requestBrowserPermission();
          }, 600);
        }
      }

      setShowModal(false);
      resetForm();
    } catch (err) {
      toast(err.message || 'Failed to save reminder', 'error');
    }
  };

  const handleToggle = async (id) => {
    sounds.playClick();
    try {
      const res = await api.toggleReminder(id);
      setReminders((prev) => prev.map((r) => (r._id === id ? res.data : r)));
      toast('Reminder status updated', 'success');
    } catch (err) {
      toast('Failed to update reminder', 'error');
    }
  };

  const handleDelete = async (id) => {
    sounds.playClick();
    try {
      await api.deleteReminder(id);
      setReminders((prev) => prev.filter((r) => r._id !== id));
      toast('Reminder deleted', 'success');
    } catch (err) {
      toast('Failed to delete reminder', 'error');
    }
  };

  // 1-Tap Quick Snooze (+15m or +1h)
  const handleQuickSnooze = async (rem, extraMinutes) => {
    sounds.playClick();
    try {
      const baseTime = Math.max(Date.now(), new Date(rem.datetime).getTime());
      const newTime = new Date(baseTime + extraMinutes * 60 * 1000).toISOString();
      const res = await api.updateReminder(rem._id, {
        datetime: newTime,
        isCompleted: false,
      });
      setReminders((prev) => prev.map((r) => (r._id === rem._id ? res.data : r)));
      toast(`Snoozed for ${extraMinutes} minutes! ⏰`, 'info');
      if (scheduleReminderNotification) {
        scheduleReminderNotification(res.data);
      }
    } catch (err) {
      toast('Failed to snooze reminder', 'error');
    }
  };

  // Quick Preset setter for Modal (Calculates using user's exact local clock)
  const applyTimePreset = (type) => {
    sounds.playClick();
    const d = new Date();
    if (type === 'now') {
      // Current exact minute
    } else if (type === '2m') {
      d.setMinutes(d.getMinutes() + 2);
    } else if (type === '5m') {
      d.setMinutes(d.getMinutes() + 5);
    } else if (type === '15m') {
      d.setMinutes(d.getMinutes() + 15);
    } else if (type === '30m') {
      d.setMinutes(d.getMinutes() + 30);
    } else if (type === '1h') {
      d.setHours(d.getHours() + 1);
    } else if (type === 'tonight') {
      d.setHours(20, 0, 0, 0);
      if (d.getTime() < Date.now()) {
        d.setDate(d.getDate() + 1);
      }
    } else if (type === 'tomorrow_morning') {
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
    }
    setDatetime(toLocalDatetimeString(d));
  };

  // Real-time relative countdown calculation badge for the datetime picker
  const renderTimeFeedback = () => {
    if (!datetime) return null;
    const target = new Date(datetime).getTime();
    if (isNaN(target)) return null;

    const diffMs = target - Date.now();
    const targetDate = new Date(datetime);
    const formattedTime = targetDate.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    const isToday = toLocalDateString(targetDate) === toLocalDateString(new Date());

    if (diffMs <= 0) {
      return (
        <div className="mt-2 flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-xs">
          <AlertTriangle size={15} className="shrink-0 text-amber-600 mt-0.5" />
          <div className="min-w-0">
            <span className="font-bold">Notice:</span> Selected time is right now or in the past ({formattedTime}). Tap <button type="button" onClick={() => applyTimePreset('2m')} className="underline font-bold text-amber-900 dark:text-amber-200 hover:opacity-80">+2 min</button> or adjust forward to ring an alert.
          </div>
        </div>
      );
    }

    const totalMinutes = Math.round(diffMs / 60000);
    let timeLabel = `${totalMinutes} min`;
    if (totalMinutes >= 60) {
      const h = Math.floor(totalMinutes / 60);
      const m = totalMinutes % 60;
      timeLabel = m > 0 ? `${h}h ${m}m` : `${h}h`;
    }

    return (
      <div className="mt-2 flex items-center gap-2 p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold">
        <Clock size={15} className="shrink-0 text-indigo-600 dark:text-indigo-400" />
        <span>
          ⏱️ Alert rings in <strong>{timeLabel}</strong> ({isToday ? 'Today' : targetDate.toLocaleDateString()} at {formattedTime})
        </span>
      </div>
    );
  };

  // Filtering & Stats
  const now = new Date();
  const todayStr = toLocalDateString(now);

  const stats = useMemo(() => {
    const total = reminders.length;
    const completed = reminders.filter((r) => r.isCompleted).length;
    const pending = reminders.filter((r) => !r.isCompleted);
    const today = pending.filter(
      (r) => toLocalDateString(new Date(r.datetime)) === todayStr
    ).length;
    const overdue = pending.filter((r) => new Date(r.datetime) < now).length;
    return { total, completed, pending: pending.length, today, overdue };
  }, [reminders, todayStr, now]);

  const filteredReminders = useMemo(() => {
    return reminders.filter((r) => {
      // Search query
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchesTitle = r.title?.toLowerCase().includes(q);
        const matchesNotes = r.notes?.toLowerCase().includes(q);
        const matchesCat = r.category?.toLowerCase().includes(q);
        if (!matchesTitle && !matchesNotes && !matchesCat) return false;
      }

      // Filter tabs
      if (filter === 'completed') return r.isCompleted;
      if (filter === 'all') return true;

      const rDate = new Date(r.datetime);
      const rDateStr = toLocalDateString(rDate);

      if (filter === 'today') return !r.isCompleted && rDateStr === todayStr;
      if (filter === 'upcoming') return !r.isCompleted && rDate >= now;
      if (filter === 'overdue') return !r.isCompleted && rDate < now;
      return true;
    });
  }, [reminders, filter, search, todayStr, now]);

  // Format date readable for phones
  const formatReminderTime = (dateObj, isOverdue) => {
    const d = new Date(dateObj);
    const isToday = toLocalDateString(d) === todayStr;
    const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (isOverdue) {
      const diffMins = Math.round((Date.now() - d.getTime()) / (60 * 1000));
      const overdueText =
        diffMins < 60 ? `${diffMins}m ago` : `${Math.round(diffMins / 60)}h ago`;
      return `Overdue by ${overdueText} (${isToday ? 'Today' : d.toLocaleDateString()} at ${timeStr})`;
    }

    if (isToday) return `Today at ${timeStr}`;

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (toLocalDateString(d) === toLocalDateString(tomorrow)) {
      return `Tomorrow at ${timeStr}`;
    }

    return `${d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    })} at ${timeStr}`;
  };

  return (
    <div className="space-y-3.5 sm:space-y-5 pb-16 sm:pb-8">
      {/* ======================================================== */}
      {/* 1. DEVICE NOTIFICATIONS ALERT STATUS BANNER              */}
      {/* ======================================================== */}
      {notificationPermission === 'granted' ? (
        <div className="flex items-center justify-between gap-2 p-2.5 sm:p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 shadow-2xs transition-all">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200 truncate">
                Device Alerts Active
              </p>
              <p className="text-[10px] text-emerald-700 dark:text-emerald-400 truncate hidden xs:block">
                Sound, vibration, and background alerts active (even when app is closed).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={testDeviceAlert}
            className="px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shadow-2xs active:scale-95 transition shrink-0 flex items-center gap-1"
            title="Test alert tone and vibration on this phone"
          >
            <Volume2 size={12} />
            <span>Test Alert</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-amber-500/10 border border-indigo-200/90 dark:border-indigo-800/70 shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Smartphone size={16} className="animate-bounce-soft" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span>Enable Device Notifications</span>
                <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                  Recommended
                </span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Receive vibration, sound, and background alerts on this phone even when the PWA is closed.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              sounds.playClick();
              const granted = await requestBrowserPermission();
              if (granted) {
                toast('Device notifications enabled successfully! 🔔', 'success');
              } else {
                toast('Please grant notification permissions in your browser settings.', 'error');
              }
            }}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-xs active:scale-95 transition shrink-0 self-start sm:self-auto flex items-center gap-1.5"
          >
            <Bell size={13} />
            <span>Enable Device Alerts</span>
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. HEADER BANNER & ADD BUTTON                            */}
      {/* ======================================================== */}
      <div className="p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="p-2 sm:p-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 shadow-2xs shrink-0">
            <Bell size={20} />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight truncate">
              Reminders & Alerts
            </h1>
            <p className="text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-zinc-400 truncate">
              {stats.pending} pending • {stats.today} due today • {stats.overdue} overdue
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="w-full sm:w-auto px-4 py-2.5 rounded-xl sm:rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-xs transition shrink-0"
        >
          <Plus size={16} />
          <span>New Reminder</span>
        </button>
      </div>

      {/* ======================================================== */}
      {/* 3. MOBILE KPI SUMMARY STRIP (Interactive filter triggers) */}
      {/* ======================================================== */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            setFilter('all');
          }}
          className={`p-2.5 sm:p-3 rounded-2xl border text-left transition select-none ${
            filter === 'all'
              ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-400 dark:border-indigo-600 shadow-xs'
              : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-slate-300'
          }`}
        >
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            Total Active
          </p>
          <p className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
            {stats.pending}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            setFilter('today');
          }}
          className={`p-2.5 sm:p-3 rounded-2xl border text-left transition select-none ${
            filter === 'today'
              ? 'bg-amber-50/70 dark:bg-amber-950/40 border-amber-400 dark:border-amber-600 shadow-xs'
              : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-slate-300'
          }`}
        >
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            Due Today
          </p>
          <p className="text-lg sm:text-xl font-black text-amber-700 dark:text-amber-300 mt-0.5">
            {stats.today}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            setFilter('overdue');
          }}
          className={`p-2.5 sm:p-3 rounded-2xl border text-left transition select-none ${
            filter === 'overdue'
              ? 'bg-rose-50/70 dark:bg-rose-950/40 border-rose-400 dark:border-rose-600 shadow-xs'
              : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-slate-300'
          }`}
        >
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
            Overdue
          </p>
          <p className="text-lg sm:text-xl font-black text-rose-700 dark:text-rose-300 mt-0.5">
            {stats.overdue}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            setFilter('completed');
          }}
          className={`p-2.5 sm:p-3 rounded-2xl border text-left transition select-none ${
            filter === 'completed'
              ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-600 shadow-xs'
              : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-slate-300'
          }`}
        >
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Completed
          </p>
          <p className="text-lg sm:text-xl font-black text-emerald-700 dark:text-emerald-300 mt-0.5">
            {stats.completed}
          </p>
        </button>
      </div>

      {/* ======================================================== */}
      {/* 4. SEARCH & FILTER TABS STRIP                            */}
      {/* ======================================================== */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 p-1.5 sm:p-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xs">
        {/* Search Input */}
        <div className="relative flex-1 group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-600 transition" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reminders by title, note, or category..."
            className="w-full h-9 sm:h-10 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 rounded-xl pl-9 pr-8 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 transition"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Swipeable Filter Pill Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 sm:mx-0 sm:px-0 pb-0.5 sm:pb-0 shrink-0 select-none">
          {[
            { id: 'all', label: 'All', count: stats.total },
            { id: 'today', label: 'Today', count: stats.today },
            { id: 'upcoming', label: 'Upcoming', count: stats.pending },
            { id: 'overdue', label: 'Overdue', count: stats.overdue },
            { id: 'completed', label: 'Done', count: stats.completed },
          ].map((tab) => {
            const isCurrent = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setFilter(tab.id);
                }}
                className={`flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition shrink-0 ${
                  isCurrent
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-50 dark:bg-zinc-800/80 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-700/80'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      isCurrent
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 dark:bg-zinc-700 text-slate-500 dark:text-zinc-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ======================================================== */}
      {/* 5. REMINDER CARDS LIST                                    */}
      {/* ======================================================== */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 shadow-sm">
          <div className="w-8 h-8 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin mx-auto mb-2" />
          <p className="text-xs font-semibold">Loading reminders...</p>
        </div>
      ) : filteredReminders.length === 0 ? (
        <div className="p-10 text-center text-slate-400 bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 shadow-sm space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto text-xl shadow-2xs">
            ⏰
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-800 dark:text-white">
              {search
                ? `No reminders match "${search}"`
                : filter === 'overdue'
                ? 'No overdue reminders. Great job!'
                : filter === 'today'
                ? 'No reminders scheduled for today'
                : 'No reminders found'}
            </h3>
            <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1 max-w-xs mx-auto">
              Schedule alerts for your tasks, meetings, calls, and habits so your device notifies you on time.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-xs transition inline-flex items-center gap-1.5"
          >
            <Plus size={14} />
            <span>Create a Reminder</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3.5">
          {filteredReminders.map((rem) => {
            const remDate = new Date(rem.datetime);
            const isOverdue = !rem.isCompleted && remDate < now;

            return (
              <div
                key={rem._id}
                className={`p-3.5 sm:p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 shadow-2xs ${
                  rem.isCompleted
                    ? 'bg-slate-50/70 dark:bg-zinc-900/40 border-slate-200/60 dark:border-zinc-800/60 opacity-60'
                    : isOverdue
                    ? 'border-rose-300 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20'
                    : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                }`}
              >
                {/* Top Section: Checkbox + Title + Priority */}
                <div className="flex items-start gap-2.5 min-w-0">
                  {/* Tactile Circular Completion Button */}
                  <button
                    type="button"
                    onClick={() => handleToggle(rem._id)}
                    className="w-6 h-6 sm:w-5 sm:h-5 rounded-full border-2 flex items-center justify-center shrink-0 active:scale-90 transition mt-0.5"
                    title={rem.isCompleted ? 'Mark as incomplete' : 'Mark as done'}
                  >
                    {rem.isCompleted ? (
                      <CheckCircle2 size={20} className="text-emerald-500" />
                    ) : (
                      <Circle size={18} className="text-slate-400 hover:text-indigo-600" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3
                        className={`text-xs sm:text-sm font-bold truncate ${
                          rem.isCompleted
                            ? 'line-through text-slate-400 dark:text-zinc-500'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {rem.title}
                      </h3>

                      {/* Priority Tag */}
                      {rem.priority && rem.priority !== 'medium' && (
                        <span
                          className={`text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded shrink-0 ${
                            rem.priority === 'high' || rem.priority === 'urgent'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                          }`}
                        >
                          {rem.priority}
                        </span>
                      )}

                      {/* Recurrence Tag */}
                      {rem.recurring && rem.recurring !== 'none' && (
                        <span className="flex items-center gap-1 px-1.5 py-0.2 rounded text-[9px] bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-bold shrink-0">
                          <Repeat size={9} />
                          <span className="capitalize">{rem.recurring}</span>
                        </span>
                      )}

                      {/* Category Tag */}
                      {rem.category && rem.category !== 'General' && (
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 shrink-0">
                          {rem.category}
                        </span>
                      )}
                    </div>

                    {/* Notes Excerpt */}
                    {rem.notes && (
                      <p className="text-xs text-slate-500 dark:text-zinc-400 line-clamp-2 mt-1">
                        {rem.notes}
                      </p>
                    )}

                    {/* Time Badge */}
                    <div className="flex items-center gap-1.5 mt-2 text-[11px]">
                      <span
                        className={`flex items-center gap-1 font-mono text-[11px] font-semibold ${
                          isOverdue
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-600 dark:text-zinc-300'
                        }`}
                      >
                        <Clock size={12} className={isOverdue ? 'text-rose-500' : 'text-indigo-500'} />
                        <span>{formatReminderTime(rem.datetime, isOverdue)}</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bottom Action Strip: Quick Snooze, Edit, Delete */}
                <div className="pt-2 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between gap-1 select-none">
                  <div className="flex items-center gap-1">
                    {!rem.isCompleted && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleQuickSnooze(rem, 15)}
                          className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-600 dark:text-zinc-300 hover:text-indigo-600 text-[10px] font-bold active:scale-95 transition flex items-center gap-0.5"
                          title="Snooze reminder by 15 minutes"
                        >
                          <RotateCcw size={10} />
                          <span>+15m</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickSnooze(rem, 60)}
                          className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-600 dark:text-zinc-300 hover:text-indigo-600 text-[10px] font-bold active:scale-95 transition flex items-center gap-0.5"
                          title="Snooze reminder by 1 hour"
                        >
                          <RotateCcw size={10} />
                          <span>+1h</span>
                        </button>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(rem)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 active:scale-90 transition"
                      title="Edit reminder"
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(rem._id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 active:scale-90 transition"
                      title="Delete reminder"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ======================================================== */}
      {/* 6. BOTTOM SHEET / MODAL: CREATE & EDIT REMINDER          */}
      {/* ======================================================== */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-zinc-900 border-t sm:border border-slate-200 dark:border-zinc-800 rounded-t-3xl sm:rounded-3xl max-h-[90vh] overflow-y-auto p-4 sm:p-6 shadow-2xl space-y-4 animate-sheet-up sm:animate-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Native Mobile Drag Handle Bar */}
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-zinc-700 mx-auto -mt-1 mb-1 sm:hidden shrink-0" />

            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
                  <Bell size={16} />
                </div>
                <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                  {editingReminder ? 'Edit Reminder Alert' : 'Create Reminder Alert'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSaveReminder} className="space-y-3.5">
              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Reminder Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Call client, Take vitamins, Submit report"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-zinc-100 outline-none"
                />
              </div>

              {/* Scheduled Time & Quick Presets */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
                    Scheduled Time *
                  </label>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Current: <strong className="text-slate-800 dark:text-zinc-200">{currentModalTime}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => applyTimePreset('now')}
                      className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold transition active:scale-95 border border-indigo-200 dark:border-indigo-800"
                    >
                      Set to Now
                    </button>
                  </div>
                </div>

                {/* Quick Presets for fast mobile scheduling */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 mb-2 select-none">
                  {[
                    { id: '2m', label: '+2 min (Test)' },
                    { id: '5m', label: '+5 min' },
                    { id: '15m', label: '+15 min' },
                    { id: '30m', label: '+30 min' },
                    { id: '1h', label: '+1 hour' },
                    { id: 'tonight', label: 'Tonight (8 PM)' },
                    { id: 'tomorrow_morning', label: 'Tomorrow (9 AM)' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyTimePreset(p.id)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 text-slate-700 dark:text-zinc-300 text-[11px] font-semibold transition shrink-0 active:scale-95 border border-slate-200/60 dark:border-zinc-700"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <input
                  type="datetime-local"
                  required
                  value={datetime}
                  onChange={(e) => setDatetime(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-zinc-100 outline-none font-medium"
                />

                {renderTimeFeedback()}
              </div>

              {/* Priority & Repeat Options */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-2.5 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none cursor-pointer"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Repeat
                  </label>
                  <select
                    value={recurring}
                    onChange={(e) => setRecurring(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-2.5 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none cursor-pointer"
                  >
                    <option value="none">Does not repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-2.5 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none cursor-pointer"
                >
                  <option value="General">General</option>
                  <option value="Work">Work</option>
                  <option value="Personal">Personal</option>
                  <option value="Health">Health</option>
                  <option value="Finance">Finance</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Additional context or details for this reminder..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl p-2.5 text-xs text-slate-900 dark:text-zinc-100 outline-none resize-none"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-xs active:scale-95 transition"
                >
                  {editingReminder ? 'Save Changes' : 'Schedule Reminder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
