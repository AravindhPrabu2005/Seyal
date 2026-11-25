import React, { useState, useEffect, useMemo } from 'react';
import {
  Flame,
  Plus,
  Trophy,
  Trash2,
  Pencil,
  X,
  Check,
  Calendar,
  CalendarDays,
  CalendarRange,
  Sparkles,
  Filter,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { api } from '../../api';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

const DAY_OPTIONS = [
  { day: 1, label: 'Mon', short: 'M' },
  { day: 2, label: 'Tue', short: 'T' },
  { day: 3, label: 'Wed', short: 'W' },
  { day: 4, label: 'Thu', short: 'T' },
  { day: 5, label: 'Fri', short: 'F' },
  { day: 6, label: 'Sat', short: 'S' },
  { day: 0, label: 'Sun', short: 'S' },
];

const PRESETS = [
  { label: 'Weekdays', days: [1, 2, 3, 4, 5] },
  { label: 'Weekends', days: [6, 0] },
  { label: 'Every Day', days: [1, 2, 3, 4, 5, 6, 0] },
];

// Helper to format ISO week string (e.g. "2026-W47")
const getISOWeekKey = (date) => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
};

export const HabitsPage = () => {
  const { toast } = useNotification();
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [activeCadenceFilter, setActiveCadenceFilter] = useState('all'); // 'all' | 'daily' | 'custom' | 'weekly' | 'monthly'

  // Form State
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState('daily'); // 'daily' | 'custom' | 'weekly' | 'monthly'
  const [customDays, setCustomDays] = useState([1, 2, 3, 4, 5, 6, 0]);
  const [category, setCategory] = useState('Health');
  const [color, setColor] = useState('#10b981');

  const fetchHabits = async () => {
    try {
      const res = await api.getHabits();
      setHabits(res.data || []);
    } catch (err) {
      toast('Failed to load habits', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHabits();
  }, []);

  // Close modal on Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && showModal) {
        handleCloseModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showModal]);

  // Compute tracking slots based strictly on habit cadence and selected days
  const getTrackingSlotsForHabit = (habit) => {
    const freq = habit.frequency || 'daily';

    // 1. Monthly Once Habit: Show past 5 months up to current month
    if (freq === 'monthly') {
      const slots = [];
      const now = new Date();
      for (let i = 4; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const isCurrent = i === 0;
        slots.push({
          key,
          label: d.toLocaleDateString('en-US', { month: 'short' }),
          subLabel: isCurrent ? 'This Mo' : String(d.getFullYear()).slice(2),
          isCurrent,
        });
      }
      return slots;
    }

    // 2. Weekly Habit: Show past 5 weeks up to current week
    if (freq === 'weekly') {
      const slots = [];
      const now = new Date();
      for (let i = 4; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
        const key = getISOWeekKey(d);
        const isCurrent = i === 0;
        const weekNum = key.split('-W')[1];
        slots.push({
          key,
          label: `W${weekNum}`,
          subLabel: isCurrent ? 'This Wk' : `${i}w ago`,
          isCurrent,
        });
      }
      return slots;
    }

    // 3. Custom Days Habit: ONLY the selected days of the week appear!
    if (freq === 'custom') {
      const scheduledDays = Array.isArray(habit.customDays) && habit.customDays.length
        ? habit.customDays
        : [1, 2, 3, 4, 5]; // fallback weekdays

      const slots = [];
      const now = new Date();
      let cursor = new Date(now);

      // Collect the most recent 7 scheduled instances of the selected days
      while (slots.length < Math.min(7, Math.max(scheduledDays.length * 2, 4))) {
        const dayOfWeek = cursor.getDay();
        if (scheduledDays.includes(dayOfWeek)) {
          const dateStr = cursor.toISOString().slice(0, 10);
          const isToday = dateStr === now.toISOString().slice(0, 10);
          slots.unshift({
            key: dateStr,
            label: cursor.toLocaleDateString('en-US', { weekday: 'short' }),
            subLabel: String(cursor.getDate()),
            isCurrent: isToday,
          });
        }
        cursor.setDate(cursor.getDate() - 1);
      }
      return slots;
    }

    // 4. Daily Habit: Show the last 7 calendar days
    const slots = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const dateStr = d.toISOString().slice(0, 10);
      const isToday = i === 0;
      slots.push({
        key: dateStr,
        label: d.toLocaleDateString('en-US', { weekday: 'narrow' }),
        subLabel: String(d.getDate()),
        isCurrent: isToday,
      });
    }
    return slots;
  };

  // Instant 0ms Optimistic Tick Animation Handler
  const handleToggleSlot = (habitId, slotKey) => {
    sounds.playClick();
    const habit = habits.find((h) => h._id === habitId);
    if (!habit) return;

    const completed = habit.completedDates || [];
    const wasCompleted = completed.includes(slotKey);
    const updatedDates = wasCompleted
      ? completed.filter((k) => k !== slotKey)
      : [...completed, slotKey];

    // 1. INSTANT OPTIMISTIC STATE UPDATE (0ms delay)
    setHabits((prev) =>
      prev.map((h) => {
        if (h._id !== habitId) return h;
        const newStreak = wasCompleted
          ? Math.max(0, (h.streak || 0) - 1)
          : (h.streak || 0) + 1;
        return {
          ...h,
          completedDates: updatedDates,
          streak: newStreak,
          bestStreak: Math.max(h.bestStreak || 0, newStreak),
        };
      })
    );

    // 2. Instant Feedback (sound + confetti on check)
    if (!wasCompleted) {
      sounds.playSuccess();
      confetti({
        particleCount: 35,
        spread: 50,
        origin: { y: 0.7 },
      });
      toast('Habit accomplished! 🔥', 'success');
    } else {
      toast('Habit check-in removed', 'info');
    }

    // 3. Background API Synchronization
    api
      .toggleHabitDate(habitId, slotKey)
      .then((res) => {
        if (res?.data) {
          setHabits((prev) =>
            prev.map((h) => (h._id === habitId ? res.data : h))
          );
        }
      })
      .catch(() => {
        // Rollback state if server fails
        setHabits((prev) =>
          prev.map((h) => (h._id === habitId ? habit : h))
        );
        toast('Network sync failed, reverted habit state', 'error');
      });
  };

  const handleOpenCreateModal = () => {
    resetForm();
    setEditingHabit(null);
    setShowModal(true);
  };

  const handleOpenEditModal = (habit) => {
    setEditingHabit(habit);
    setName(habit.name || '');
    setDescription(habit.description || '');
    setFrequency(habit.frequency || 'daily');
    setCustomDays(
      Array.isArray(habit.customDays) && habit.customDays.length
        ? habit.customDays
        : [1, 2, 3, 4, 5]
    );
    setCategory(habit.category || 'Health');
    setColor(habit.color || '#10b981');
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    resetForm();
  };

  const resetForm = () => {
    setName('');
    setDescription('');
    setFrequency('daily');
    setCustomDays([1, 2, 3, 4, 5, 6, 0]);
    setCategory('Health');
    setColor('#10b981');
    setEditingHabit(null);
  };

  const toggleDay = (dayNum) => {
    if (customDays.includes(dayNum)) {
      if (customDays.length === 1) {
        toast('At least one day must be selected', 'warning');
        return;
      }
      setCustomDays(customDays.filter((d) => d !== dayNum));
    } else {
      setCustomDays([...customDays, dayNum]);
    }
  };

  const applyPreset = (presetDays) => {
    setCustomDays([...presetDays]);
  };

  const handleSubmitHabit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (frequency === 'custom' && (!customDays || customDays.length === 0)) {
      toast('Please select at least one day of the week', 'warning');
      return;
    }

    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        frequency,
        customDays: frequency === 'custom' ? customDays : [0, 1, 2, 3, 4, 5, 6],
        targetDaysPerWeek:
          frequency === 'custom'
            ? customDays.length
            : frequency === 'weekly'
            ? 1
            : frequency === 'monthly'
            ? 1
            : 7,
        category,
        color,
      };

      if (editingHabit) {
        const res = await api.updateHabit(editingHabit._id, payload);
        setHabits((prev) =>
          prev.map((h) => (h._id === editingHabit._id ? res.data : h))
        );
        toast('Habit updated successfully!', 'success');
      } else {
        const res = await api.createHabit(payload);
        setHabits((prev) => [res.data, ...prev]);
        toast('Habit created! Consistency is key 🔥', 'success');
      }

      handleCloseModal();
    } catch (err) {
      toast(err.message || 'Failed to save habit', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this habit routine?')) return;
    try {
      await api.deleteHabit(id);
      setHabits((prev) => prev.filter((h) => h._id !== id));
      toast('Habit removed', 'info');
    } catch (err) {
      toast('Failed to delete habit', 'error');
    }
  };

  // Filter habits by cadence
  const filteredHabits = useMemo(() => {
    if (activeCadenceFilter === 'all') return habits;
    return habits.filter((h) => (h.frequency || 'daily') === activeCadenceFilter);
  }, [habits, activeCadenceFilter]);

  // Overall statistics
  const totalStreakDays = habits.reduce((acc, h) => acc + (h.streak || 0), 0);
  const bestStreakEver = habits.reduce((acc, h) => Math.max(acc, h.bestStreak || 0), 0);

  const getCadenceLabel = (habit) => {
    const freq = habit.frequency || 'daily';
    if (freq === 'weekly') return 'Weekly Once';
    if (freq === 'monthly') return 'Monthly Once';
    if (freq === 'custom') {
      const cDays = habit.customDays || [];
      if (cDays.length === 5 && !cDays.includes(0) && !cDays.includes(6)) return 'Weekdays (Mon-Fri)';
      if (cDays.length === 2 && cDays.includes(0) && cDays.includes(6)) return 'Weekends (Sat-Sun)';
      const names = DAY_OPTIONS.filter((o) => cDays.includes(o.day)).map((o) => o.label);
      return names.join(', ');
    }
    return 'Daily (7 days)';
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Flame className="text-amber-500 fill-amber-500" size={26} />
            Habit Routines & Streaks
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Build unshakeable momentum with daily, custom days, weekly, and monthly tracking.
          </p>
        </div>

        <button
          onClick={handleOpenCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold shadow-sm transition active:scale-95 self-start sm:self-auto"
        >
          <Plus size={16} />
          New Habit Routine
        </button>
      </div>

      {/* KPI Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center font-bold">
            <Flame size={20} />
          </div>
          <div>
            <div className="text-lg font-bold text-slate-900 dark:text-white leading-none">
              {totalStreakDays}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">Active Streaks</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center font-bold">
            <Trophy size={20} />
          </div>
          <div>
            <div className="text-lg font-bold text-slate-900 dark:text-white leading-none">
              {bestStreakEver}d
            </div>
            <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">All-Time Best</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center font-bold">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <div className="text-lg font-bold text-slate-900 dark:text-white leading-none">
              {habits.length}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">Total Habits</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center font-bold">
            <CalendarRange size={20} />
          </div>
          <div>
            <div className="text-lg font-bold text-slate-900 dark:text-white leading-none">
              {habits.filter((h) => (h.frequency || 'daily') !== 'daily').length}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">Custom & Periodic</div>
          </div>
        </div>
      </div>

      {/* Cadence Filters */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
        <span className="text-[11px] font-semibold text-slate-400 dark:text-zinc-500 uppercase tracking-wider mr-1 flex items-center gap-1">
          <Filter size={12} /> Filter:
        </span>
        {[
          { id: 'all', label: `All (${habits.length})` },
          { id: 'daily', label: `Daily (${habits.filter((h) => (h.frequency || 'daily') === 'daily').length})` },
          { id: 'custom', label: `Custom Days (${habits.filter((h) => h.frequency === 'custom').length})` },
          { id: 'weekly', label: `Weekly (${habits.filter((h) => h.frequency === 'weekly').length})` },
          { id: 'monthly', label: `Monthly (${habits.filter((h) => h.frequency === 'monthly').length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveCadenceFilter(tab.id)}
            className={`px-3 py-1.5 rounded-xl font-medium transition whitespace-nowrap ${
              activeCadenceFilter === tab.id
                ? 'bg-slate-900 dark:bg-white text-white dark:text-zinc-900 shadow-xs'
                : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200/70 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Habits List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 rounded-2xl bg-white/50 dark:bg-zinc-900/50 border border-slate-200 dark:border-zinc-800 animate-pulse"
            />
          ))}
        </div>
      ) : filteredHabits.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto mb-3">
            <Flame size={24} />
          </div>
          <h3 className="font-bold text-slate-900 dark:text-white text-base">
            No habits found in this view
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto">
            {activeCadenceFilter === 'all'
              ? 'Start tracking your daily routines, custom weekly days, or monthly goals!'
              : `You have no ${activeCadenceFilter} habits yet. Tap below to create one.`}
          </p>
          <button
            onClick={handleOpenCreateModal}
            className="mt-4 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs transition"
          >
            Create New Habit
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredHabits.map((habit) => {
            const completedDates = habit.completedDates || [];
            const slots = getTrackingSlotsForHabit(habit);
            const cadenceLabel = getCadenceLabel(habit);

            return (
              <div
                key={habit._id}
                className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-xs transition hover:border-slate-300 dark:hover:border-zinc-700 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                {/* Info Section */}
                <div className="flex items-start gap-3.5 min-w-0 lg:w-5/12">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-white shadow-xs flex-shrink-0"
                    style={{ backgroundColor: habit.color || '#10b981' }}
                  >
                    <Flame size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-900 dark:text-white text-base truncate">
                        {habit.name}
                      </h3>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 flex-shrink-0">
                        {habit.frequency === 'custom'
                          ? 'Custom Days'
                          : habit.frequency === 'weekly'
                          ? 'Weekly'
                          : habit.frequency === 'monthly'
                          ? 'Monthly'
                          : 'Daily'}
                      </span>
                    </div>

                    {habit.description && (
                      <p className="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                        {habit.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px]">
                      <span className="text-amber-600 dark:text-amber-400 font-bold flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded-md">
                        🔥 {habit.streak || 0} streak
                      </span>
                      <span className="text-slate-400 dark:text-zinc-600">•</span>
                      <span className="text-slate-500 dark:text-zinc-400">
                        Best: {habit.bestStreak || 0}d
                      </span>
                      <span className="text-slate-400 dark:text-zinc-600">•</span>
                      <span className="text-slate-500 dark:text-zinc-400 font-medium">
                        🗓️ {cadenceLabel}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Scheduled Cadence Bubbles (ONLY Scheduled Days Appear!) */}
                <div className="flex items-center justify-between sm:justify-center gap-2 sm:gap-3 flex-1 overflow-x-auto py-1">
                  {slots.map((slot, idx) => {
                    const isDone = completedDates.includes(slot.key);

                    return (
                      <div
                        key={slot.key || idx}
                        className="flex flex-col items-center gap-1.5 flex-shrink-0"
                      >
                        <div className="flex flex-col items-center leading-none">
                          <span
                            className={`text-[10px] uppercase font-bold tracking-tight ${
                              slot.isCurrent
                                ? 'text-indigo-600 dark:text-indigo-400'
                                : 'text-slate-400 dark:text-zinc-500'
                            }`}
                          >
                            {slot.label}
                          </span>
                          <span className="text-[9px] text-slate-400 dark:text-zinc-500 mt-0.5">
                            {slot.subLabel}
                          </span>
                        </div>

                        {/* Instant 0ms Tick Action Button */}
                        <button
                          type="button"
                          onClick={() => handleToggleSlot(habit._id, slot.key)}
                          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center font-bold text-xs transition-all duration-150 select-none active:scale-90 ${
                            isDone
                              ? 'text-white shadow-md scale-105 ring-2 ring-offset-2 ring-offset-white dark:ring-offset-zinc-900 ring-emerald-500/30'
                              : 'bg-slate-100/80 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700/80 text-slate-300 dark:text-zinc-600 hover:border-slate-300 dark:hover:border-zinc-600 hover:text-slate-400'
                          } ${slot.isCurrent && !isDone ? 'ring-2 ring-indigo-500/30 border-indigo-300 dark:border-indigo-700' : ''}`}
                          style={isDone ? { backgroundColor: habit.color || '#10b981' } : {}}
                          title={`${slot.key} - Click to instantly mark complete`}
                        >
                          {isDone ? (
                            <Check
                              size={18}
                              strokeWidth={3}
                              className="animate-check-pop text-white"
                            />
                          ) : (
                            <span className="text-xs font-semibold opacity-0 hover:opacity-40 transition-opacity">
                              ✓
                            </span>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Card Action Controls */}
                <div className="flex items-center justify-end gap-1.5 lg:w-20 self-end lg:self-center border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100 dark:border-zinc-800 w-full lg:w-auto">
                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(habit)}
                    className="p-2 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                    title="Edit habit routine & schedule"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(habit._id)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                    title="Delete habit routine"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Habit Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl overflow-y-auto max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 dark:border-zinc-800">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  {editingHabit ? 'Edit Habit Routine' : 'New Habit Routine'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                  Configure custom days of week, weekly cadence, or monthly check-ins.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-zinc-300 p-1 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitHabit} className="space-y-4 mt-4">
              {/* Habit Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Habit Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Gym Workout, Read Book, Deep Work"
                  className="w-full bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-zinc-100 outline-none"
                />
              </div>

              {/* Goal Description */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Goal / Context (Optional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Build upper body strength, complete 20 pages"
                  className="w-full bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
                />
              </div>

              {/* Tracking Frequency & Cadence Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Tracking Cadence *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'daily', label: 'Daily', desc: 'All 7 days', icon: Calendar },
                    { id: 'custom', label: 'Custom Days', desc: 'Specific weekdays', icon: CalendarDays },
                    { id: 'weekly', label: 'Weekly', desc: 'Once a week', icon: CalendarRange },
                    { id: 'monthly', label: 'Monthly', desc: 'Once a month', icon: Clock },
                  ].map((cad) => {
                    const Icon = cad.icon;
                    const isSelected = frequency === cad.id;
                    return (
                      <button
                        type="button"
                        key={cad.id}
                        onClick={() => setFrequency(cad.id)}
                        className={`p-2.5 rounded-2xl border text-left flex flex-col justify-between transition ${
                          isSelected
                            ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-500'
                            : 'bg-slate-50 dark:bg-zinc-800/60 border-slate-200 dark:border-zinc-700/80 text-slate-600 dark:text-zinc-400 hover:border-slate-300 dark:hover:border-zinc-600'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <Icon size={16} className={isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'} />
                          {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />}
                        </div>
                        <div className="font-semibold text-xs text-slate-900 dark:text-white">{cad.label}</div>
                        <div className="text-[10px] text-slate-500 dark:text-zinc-400">{cad.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Days Selector (Displayed when Custom Days is selected) */}
              {frequency === 'custom' && (
                <div className="p-3.5 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/50 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Select Days of Week ({customDays.length} selected):
                    </span>
                    <div className="flex items-center gap-1 text-[10px]">
                      {PRESETS.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => applyPreset(p.days)}
                          className="px-2 py-0.5 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 transition"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-1.5">
                    {DAY_OPTIONS.map((d) => {
                      const isSelected = customDays.includes(d.day);
                      return (
                        <button
                          key={d.day}
                          type="button"
                          onClick={() => toggleDay(d.day)}
                          className={`py-2 rounded-xl text-center font-bold text-xs transition active:scale-95 flex flex-col items-center gap-0.5 ${
                            isSelected
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-500 dark:text-zinc-400 hover:border-slate-300'
                          }`}
                        >
                          <span>{d.label}</span>
                          <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-transparent'}`} />
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-indigo-700 dark:text-indigo-300">
                    💡 Only these {customDays.length} selected days will appear in this habit's tracking view.
                  </p>
                </div>
              )}

              {/* Category & Color */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
                  >
                    <option value="Health">Health</option>
                    <option value="Fitness">Fitness</option>
                    <option value="Growth">Growth</option>
                    <option value="Mindfulness">Mindfulness</option>
                    <option value="Productivity">Productivity</option>
                    <option value="Finance">Finance</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Color Accent
                  </label>
                  <div className="flex items-center gap-2 mt-1.5">
                    {['#10b981', '#06b6d4', '#6366f1', '#f59e0b', '#ec4899', '#8b5cf6'].map((c) => (
                      <button
                        type="button"
                        key={c}
                        onClick={() => setColor(c)}
                        style={{ backgroundColor: c }}
                        className={`w-6 h-6 rounded-full transition-transform ${
                          color === c ? 'ring-2 ring-slate-900 dark:ring-white scale-125' : 'opacity-70 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Modal Buttons */}
              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-zinc-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition active:scale-95"
                >
                  {editingHabit ? 'Save Changes' : 'Create Routine'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
