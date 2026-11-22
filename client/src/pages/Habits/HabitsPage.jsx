import React, { useState, useEffect } from 'react';
import {
  Flame,
  Plus,
  Trophy,
  Trash2,
  Pencil,
  X,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { api } from '../../api';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

export const HabitsPage = () => {
  const { toast } = useNotification();
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);

  // Form State
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [targetDaysPerWeek, setTargetDaysPerWeek] = useState(7);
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

  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    last7Days.push({
      dateStr: d.toISOString().slice(0, 10),
      dayName: d.toLocaleDateString('en-US', { weekday: 'narrow' }),
      isToday: i === 0,
    });
  }

  const handleToggleHabitDate = async (habitId, dateStr) => {
    sounds.playClick();
    const habit = habits.find((h) => h._id === habitId);
    const wasCompleted = (habit?.completedDates || []).includes(dateStr);

    if (!wasCompleted) {
      confetti({
        particleCount: 40,
        spread: 50,
        origin: { y: 0.7 },
      });
    }

    try {
      const res = await api.toggleHabitDate(habitId, dateStr);
      setHabits((prev) => prev.map((h) => (h._id === habitId ? res.data : h)));
      toast(!wasCompleted ? 'Habit marked done! 🔥' : 'Habit unmarked', 'success');
    } catch (err) {
      toast('Failed to update habit', 'error');
    }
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
    setTargetDaysPerWeek(habit.targetDaysPerWeek || 7);
    setCategory(habit.category || 'Health');
    setColor(habit.color || '#10b981');
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingHabit(null);
    resetForm();
  };

  const handleSubmitHabit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast('Habit name is required', 'error');
      return;
    }

    const payload = {
      name: name.trim(),
      description: description.trim(),
      targetDaysPerWeek: Number(targetDaysPerWeek),
      category,
      color,
    };

    try {
      if (editingHabit) {
        const res = await api.updateHabit(editingHabit._id, payload);
        setHabits((prev) => prev.map((h) => (h._id === editingHabit._id ? res.data : h)));
        sounds.playSuccess();
        toast('Habit routine updated! ✨', 'success');
      } else {
        const res = await api.createHabit(payload);
        setHabits((prev) => [...prev, res.data]);
        sounds.playSuccess();
        toast('Habit routine added! 🚀', 'success');
      }
      handleCloseModal();
    } catch (err) {
      toast(err.message || 'Failed to save habit', 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteHabit(id);
      setHabits((prev) => prev.filter((h) => h._id !== id));
      toast('Habit deleted', 'success');
    } catch (err) {
      toast('Failed to delete habit', 'error');
    }
  };

  const resetForm = () => {
    setName('');
    setDescription('');
    setTargetDaysPerWeek(7);
    setCategory('Health');
    setColor('#10b981');
  };

  const bestEverStreak = habits.reduce((max, h) => Math.max(max, h.bestStreak || 0), 0);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm transition-colors">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-500">
            <Flame size={20} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Habit Tracker</h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Build daily consistency with interactive streaks
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-100 dark:bg-zinc-800 px-3 py-1.5 rounded-xl text-xs font-semibold">
            <Trophy size={14} className="text-amber-500" />
            <span className="text-slate-600 dark:text-zinc-300">Record:</span>
            <span className="text-amber-600 dark:text-amber-400 font-bold">{bestEverStreak} days</span>
          </div>

          <button
            onClick={handleOpenCreateModal}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition flex-shrink-0"
          >
            <Plus size={15} />
            <span>New Habit</span>
          </button>
        </div>
      </div>

      {/* Habits List */}
      {habits.length === 0 ? (
        <div className="p-12 text-center text-slate-400 bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 shadow-sm space-y-2">
          <Flame size={24} className="mx-auto text-amber-500" />
          <p className="text-sm font-semibold text-slate-600 dark:text-zinc-400">No habits added yet</p>
          <button
            onClick={handleOpenCreateModal}
            className="mt-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
          >
            Create First Habit
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {habits.map((habit) => {
            const completedDates = habit.completedDates || [];

            return (
              <div
                key={habit._id}
                className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm transition flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                {/* Info */}
                <div className="flex items-start gap-3 min-w-0 md:w-1/3">
                  <div
                    className="w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-white shadow-xs flex-shrink-0"
                    style={{ backgroundColor: habit.color || '#10b981' }}
                  >
                    <Flame size={18} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900 dark:text-white text-base truncate">{habit.name}</h3>
                    {habit.description && (
                      <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">{habit.description}</p>
                    )}
                    <div className="flex items-center gap-2 mt-1 text-[11px]">
                      <span className="text-amber-600 dark:text-amber-400 font-bold flex items-center gap-1">
                        🔥 {habit.streak || 0} streak
                      </span>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-500">Best: {habit.bestStreak || 0}d</span>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-500">{habit.category}</span>
                    </div>
                  </div>
                </div>

                {/* 7-Day Completion Bubbles */}
                <div className="flex items-center justify-between md:justify-center gap-2 flex-1">
                  {last7Days.map((d, idx) => {
                    const isDone = completedDates.includes(d.dateStr);

                    return (
                      <div key={idx} className="flex flex-col items-center gap-1.5">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">
                          {d.dayName}
                        </span>
                        <button
                          onClick={() => handleToggleHabitDate(habit._id, d.dateStr)}
                          className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs transition ${
                            isDone
                              ? 'text-white shadow-xs scale-105'
                              : 'bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-400'
                          }`}
                          style={isDone ? { backgroundColor: habit.color || '#10b981' } : {}}
                          title={`${d.dateStr} - Click to toggle`}
                        >
                          {isDone ? '✓' : ''}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-1 md:w-20">
                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(habit)}
                    className="p-2 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                    title="Edit habit routine"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(habit._id)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                    title="Delete habit"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-md w-full p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  {editingHabit ? 'Edit Habit Routine' : 'New Habit Routine'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  {editingHabit ? 'Update details, goal days or category' : 'Track daily actions to build lasting consistency'}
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
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Habit Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Read 20 mins"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-zinc-100 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Goal / Context
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. For mental focus"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
                  >
                    <option value="Health">Health</option>
                    <option value="Fitness">Fitness</option>
                    <option value="Growth">Growth</option>
                    <option value="Mindfulness">Mindfulness</option>
                    <option value="Productivity">Productivity</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Goal Days / Week
                  </label>
                  <select
                    value={targetDaysPerWeek}
                    onChange={(e) => setTargetDaysPerWeek(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
                  >
                    <option value={7}>7 days (Daily)</option>
                    <option value={5}>5 days (Weekdays)</option>
                    <option value={4}>4 days</option>
                    <option value={3}>3 days</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Color Tag</label>
                <div className="flex items-center gap-2.5 mt-1">
                  {['#10b981', '#06b6d4', '#6366f1', '#f59e0b', '#ec4899'].map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-7 h-7 rounded-full transition ${
                        color === c ? 'ring-2 ring-slate-800 dark:ring-white scale-110' : 'opacity-70'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-zinc-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition"
                >
                  {editingHabit ? 'Save Changes' : 'Save Habit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
