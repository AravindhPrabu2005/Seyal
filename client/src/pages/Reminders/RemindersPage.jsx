import React, { useState, useEffect } from 'react';
import {
  Bell,
  Plus,
  CheckCircle2,
  Circle,
  Clock,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../../api';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

export const RemindersPage = () => {
  const { toast } = useNotification();
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [showModal, setShowModal] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [datetime, setDatetime] = useState('');
  const [priority, setPriority] = useState('medium');
  const [recurring, setRecurring] = useState('none');
  const [category, setCategory] = useState('General');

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

  const handleCreateReminder = async (e) => {
    e.preventDefault();
    if (!title || !datetime) {
      toast('Title and datetime are required', 'error');
      return;
    }

    try {
      const res = await api.createReminder({
        title,
        notes,
        datetime: new Date(datetime).toISOString(),
        priority,
        recurring,
        category,
      });
      setReminders((prev) => [res.data, ...prev]);
      toast('Reminder created! ⏰', 'success');
      setShowModal(false);
      resetForm();
    } catch (err) {
      toast(err.message || 'Failed to create reminder', 'error');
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
    try {
      await api.deleteReminder(id);
      setReminders((prev) => prev.filter((r) => r._id !== id));
      toast('Reminder deleted', 'success');
    } catch (err) {
      toast('Failed to delete reminder', 'error');
    }
  };

  const resetForm = () => {
    setTitle('');
    setNotes('');
    setDatetime('');
    setPriority('medium');
    setRecurring('none');
    setCategory('General');
  };

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);

  const filteredReminders = reminders.filter((r) => {
    if (filter === 'completed') return r.isCompleted;
    if (filter === 'all') return true;

    const rDateStr = new Date(r.datetime).toISOString().slice(0, 10);
    if (filter === 'today') return !r.isCompleted && rDateStr === todayStr;
    if (filter === 'upcoming') return !r.isCompleted && new Date(r.datetime) >= now;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm transition-colors">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
            <Bell size={20} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Reminders</h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {reminders.filter((r) => !r.isCompleted).length} pending alerts
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Filter Pills */}
          <div className="flex items-center bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl p-1">
            {[
              { id: 'all', label: 'All' },
              { id: 'today', label: 'Today' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'completed', label: 'Done' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  filter === tab.id
                    ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              const inOneHour = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16);
              setDatetime(inOneHour);
              setShowModal(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition flex-shrink-0"
          >
            <Plus size={15} />
            <span>Add Reminder</span>
          </button>
        </div>
      </div>

      {/* Reminder Cards */}
      {filteredReminders.length === 0 ? (
        <div className="p-12 text-center text-slate-400 bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 shadow-sm space-y-2">
          <Bell size={24} className="mx-auto text-slate-300 dark:text-zinc-700" />
          <p className="text-sm font-semibold text-slate-600 dark:text-zinc-400">No reminders in this view</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {filteredReminders.map((rem) => {
            const remDate = new Date(rem.datetime);
            const isOverdue = !rem.isCompleted && remDate < now;

            return (
              <div
                key={rem._id}
                className={`p-4 md:p-5 rounded-2xl border transition flex items-start justify-between gap-3 shadow-xs ${
                  rem.isCompleted
                    ? 'bg-slate-50 dark:bg-zinc-900/40 border-slate-200 dark:border-zinc-800 opacity-60'
                    : isOverdue
                    ? 'border-rose-300 bg-rose-50/50 dark:bg-rose-950/20 dark:border-rose-900/40'
                    : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    onClick={() => handleToggle(rem._id)}
                    className="mt-0.5 text-slate-400 hover:text-indigo-600 transition"
                  >
                    {rem.isCompleted ? (
                      <CheckCircle2 size={20} className="text-emerald-500" />
                    ) : (
                      <Circle size={20} />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h3
                        className={`text-sm font-semibold truncate ${
                          rem.isCompleted ? 'line-through text-slate-400 dark:text-zinc-500' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {rem.title}
                      </h3>
                      {rem.recurring !== 'none' && (
                        <span className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 font-semibold">
                          <Repeat size={10} />
                          <span>{rem.recurring}</span>
                        </span>
                      )}
                    </div>

                    {rem.notes && (
                      <p className="text-xs text-slate-500 dark:text-zinc-400 line-clamp-2 mb-2">{rem.notes}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                      <span className="flex items-center gap-1 font-mono">
                        <Clock size={12} className="text-indigo-600 dark:text-indigo-400" />
                        {remDate.toLocaleDateString()} at{' '}
                        {remDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {isOverdue && (
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                          OVERDUE
                        </span>
                      )}
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] font-bold uppercase ${
                          rem.priority === 'high'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {rem.priority}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handleDelete(rem._id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 transition"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Reminder Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">Create Reminder</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateReminder} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Follow up on proposal"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-zinc-100 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Date & Time *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={datetime}
                  onChange={(e) => setDatetime(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Repeat</label>
                  <select
                    value={recurring}
                    onChange={(e) => setRecurring(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 outline-none"
                  >
                    <option value="none">Does not repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Extra instructions..."
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl p-3 text-xs text-slate-900 dark:text-zinc-100 outline-none resize-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm"
                >
                  Save Reminder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
