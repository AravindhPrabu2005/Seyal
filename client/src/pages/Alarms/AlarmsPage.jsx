import React, { useState, useEffect } from 'react';
import {
  AlarmClock,
  Plus,
  Volume2,
  Trash2,
  X,
  Sun,
  Moon,
  Sunset,
  Sunrise,
} from 'lucide-react';
import { api } from '../../api';
import { useNotification } from '../../context/NotificationContext';
import { sounds } from '../../utils/audio';

// High-resolution photographic wallpapers for each time of day
const TIME_WALLPAPERS = {
  dawn: {
    label: 'Dawn & Morning Sunrise',
    icon: Sunrise,
    badgeColor: 'bg-amber-500/30 text-amber-200 border-amber-400/40',
    imageUrl: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1920&q=85',
  },
  day: {
    label: 'Daylight & Alpine Skies',
    icon: Sun,
    badgeColor: 'bg-sky-500/30 text-sky-200 border-sky-400/40',
    imageUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=85',
  },
  sunset: {
    label: 'Golden Hour Sunset',
    icon: Sunset,
    badgeColor: 'bg-rose-500/30 text-rose-200 border-rose-400/40',
    imageUrl: 'https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?auto=format&fit=crop&w=1920&q=85',
  },
  night: {
    label: 'Cosmic Night & Stars',
    icon: Moon,
    badgeColor: 'bg-indigo-500/30 text-indigo-200 border-indigo-400/40',
    imageUrl: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=1920&q=85',
  },
};

export const AlarmsPage = () => {
  const { toast } = useNotification();
  const [alarms, setAlarms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [showModal, setShowModal] = useState(false);

  // Close modal on Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && showModal) {
        setShowModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showModal]);

  // Form
  const [label, setLabel] = useState('Focus Call');
  const [time, setTime] = useState('07:30');
  const [days, setDays] = useState([1, 2, 3, 4, 5]);
  const [sound, setSound] = useState('bell');

  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchAlarms = async () => {
    try {
      const res = await api.getAlarms();
      setAlarms(res.data || []);
    } catch (err) {
      toast('Failed to load alarms', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlarms();
  }, []);

  const handleToggleAlarm = async (id) => {
    sounds.playClick();
    try {
      const res = await api.toggleAlarm(id);
      setAlarms((prev) => prev.map((a) => (a._id === id ? res.data : a)));
      toast('Alarm updated', 'success');
    } catch (err) {
      toast('Failed to update alarm', 'error');
    }
  };

  const handleCreateAlarm = async (e) => {
    e.preventDefault();
    if (!time) {
      toast('Please set alarm time', 'error');
      return;
    }

    try {
      const res = await api.createAlarm({
        label,
        time,
        days,
        sound,
        isEnabled: true,
      });
      setAlarms((prev) => [res.data, ...prev]);
      toast('Alarm set successfully!', 'success');
      setShowModal(false);
    } catch (err) {
      toast(err.message || 'Failed to create alarm', 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteAlarm(id);
      setAlarms((prev) => prev.filter((a) => a._id !== id));
      toast('Alarm deleted', 'success');
    } catch (err) {
      toast('Failed to delete alarm', 'error');
    }
  };

  const toggleDay = (dayIndex) => {
    if (days.includes(dayIndex)) {
      setDays(days.filter((d) => d !== dayIndex));
    } else {
      setDays([...days, dayIndex]);
    }
  };

  const testAlarmTone = (tone) => {
    sounds.playAlarmTone(tone || sound, 0.8);
    toast(`Testing ${tone || sound} chime`, 'info');
  };

  // Purely automatic time-of-day calculation (zero manual buttons for user)
  const getAutomaticPeriod = () => {
    const hour = currentTime.getHours();
    if (hour >= 5 && hour < 9) return 'dawn';
    if (hour >= 9 && hour < 17) return 'day';
    if (hour >= 17 && hour < 20) return 'sunset';
    return 'night';
  };

  const period = getAutomaticPeriod();
  const currentAtmosphere = TIME_WALLPAPERS[period];
  const PeriodIcon = currentAtmosphere.icon;

  return (
    <div className="space-y-6">
      {/* AUTOMATIC DYNAMIC PHOTOGRAPHIC SCENIC TIME SECTION */}
      <div
        className="rounded-3xl border border-slate-200/50 dark:border-zinc-800/80 p-8 md:p-12 text-center shadow-lg relative overflow-hidden transition-all duration-1000 bg-cover bg-center"
        style={{
          backgroundImage: `url('${currentAtmosphere.imageUrl}')`,
        }}
      >
        {/* Scrim Overlay for crystal clarity and readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/55 to-black/45 backdrop-blur-[1px]" />

        {/* Top period header */}
        <div className="relative z-10 flex items-center justify-between mb-4">
          <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border backdrop-blur-md shadow-sm ${currentAtmosphere.badgeColor}`}>
            <PeriodIcon size={14} />
            <span>{currentAtmosphere.label}</span>
          </div>

          <span className="text-[11px] font-semibold text-white/70 backdrop-blur-md bg-black/30 px-2.5 py-1 rounded-lg">
            Auto-syncing with local time
          </span>
        </div>

        {/* Live Running Time Clock */}
        <div className="relative z-10 my-4">
          <div className="text-6xl sm:text-7xl md:text-8xl font-mono font-black tracking-widest text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)]">
            {String(currentTime.getHours()).padStart(2, '0')}
            <span className="animate-pulse text-indigo-400">:</span>
            {String(currentTime.getMinutes()).padStart(2, '0')}
            <span className="text-3xl md:text-5xl text-white/70 ml-2 font-light">
              :{String(currentTime.getSeconds()).padStart(2, '0')}
            </span>
          </div>

          <p className="text-sm font-semibold text-white/90 drop-shadow mt-2">
            {currentTime.toLocaleDateString('en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="relative z-10 mt-6 flex justify-center gap-3">
          <button
            onClick={() => setShowModal(true)}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-2 shadow-lg transition"
          >
            <Plus size={16} />
            <span>Set New Alarm</span>
          </button>
          <button
            onClick={() => testAlarmTone('bell')}
            className="px-4 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-semibold border border-white/20 backdrop-blur-md flex items-center gap-2 transition"
          >
            <Volume2 size={16} className="text-white" />
            <span>Test Sound</span>
          </button>
        </div>
      </div>

      {/* Alarms List */}
      <div className="rounded-3xl p-6 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4 transition-colors">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
          <h3 className="font-bold text-slate-900 dark:text-white text-base">Configured Alarms</h3>
          <span className="text-xs text-slate-500 dark:text-zinc-400 font-semibold">
            {alarms.filter((a) => a.isEnabled).length} active
          </span>
        </div>

        {alarms.length === 0 ? (
          <div className="text-center py-10 text-slate-400 text-xs">
            No alarms set yet. Click "Set New Alarm" above!
          </div>
        ) : (
          <div className="space-y-3">
            {alarms.map((alarm) => (
              <div
                key={alarm._id}
                className={`p-4 md:p-5 rounded-2xl border transition flex items-center justify-between gap-4 ${
                  alarm.isEnabled
                    ? 'bg-slate-50/60 dark:bg-zinc-800/40 border-slate-200 dark:border-zinc-800'
                    : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 opacity-50'
                }`}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="font-mono text-3xl font-extrabold text-slate-900 dark:text-white">
                    {alarm.time}
                  </div>

                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-slate-800 dark:text-zinc-200 truncate">
                      {alarm.label}
                    </h4>

                    {/* Day pills */}
                    <div className="flex items-center gap-1 mt-1.5">
                      {DAYS.map((dayName, idx) => {
                        const active = (alarm.days || []).includes(idx);
                        return (
                          <span
                            key={idx}
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                              active
                                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 font-semibold'
                                : 'text-slate-400 dark:text-zinc-600'
                            }`}
                          >
                            {dayName[0]}
                          </span>
                        );
                      })}
                      <span className="ml-2 text-[10px] text-slate-400 capitalize font-medium">
                        • {alarm.sound || 'bell'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right controls */}
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => testAlarmTone(alarm.sound)}
                    title="Preview Sound"
                    className="p-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-slate-900 transition"
                  >
                    <Volume2 size={16} />
                  </button>

                  {/* Toggle Switch */}
                  <button
                    onClick={() => handleToggleAlarm(alarm._id)}
                    className={`w-12 h-6 rounded-full transition-colors relative p-0.5 ${
                      alarm.isEnabled ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-zinc-700'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        alarm.isEnabled ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>

                  <button
                    onClick={() => handleDelete(alarm._id)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-500 transition"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Alarm Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={() => setShowModal(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl max-w-md w-full p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">Set New Alarm</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateAlarm} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Time *</label>
                <input
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-4 py-3 text-2xl font-mono text-center text-indigo-600 dark:text-indigo-400 font-bold outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Label</label>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Morning Wakeup"
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-2">
                  Repeat on Days
                </label>
                <div className="flex items-center justify-between">
                  {DAYS.map((day, idx) => (
                    <button
                      type="button"
                      key={day}
                      onClick={() => toggleDay(idx)}
                      className={`w-9 h-9 rounded-xl text-xs font-bold transition ${
                        days.includes(idx)
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-500'
                      }`}
                    >
                      {day[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3">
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
                  Save Alarm
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
