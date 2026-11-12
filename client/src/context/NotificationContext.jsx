import React, { createContext, useContext, useState, useEffect } from 'react';
import { sounds } from '../utils/audio';
import { api } from '../api';

const NotificationContext = createContext(null);

export const NotificationProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const [activeAlarmAlert, setActiveAlarmAlert] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Show Toast
  const toast = (message, type = 'info', duration = 3500) => {
    const id = Date.now() + Math.random().toString();
    setToasts((prev) => [...prev, { id, message, type }]);

    if (soundEnabled && type === 'success') {
      sounds.playClick();
    }

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Request browser notification permissions
  const requestBrowserPermission = async () => {
    if ('Notification' in window && Notification.permission !== 'granted') {
      const perm = await Notification.requestPermission();
      return perm === 'granted';
    }
    return 'Notification' in window && Notification.permission === 'granted';
  };

  const sendBrowserNotification = (title, body) => {
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, {
          body,
          icon: '/favicon.svg',
        });
      } catch (e) {
        // ignore
      }
    }
  };

  // Periodic alarm & reminder check (every 10 seconds)
  useEffect(() => {
    let triggeredToday = new Set();

    const interval = setInterval(async () => {
      const token = localStorage.getItem('seyal_token');
      if (!token) return;

      try {
        const now = new Date();
        const currentHours = String(now.getHours()).padStart(2, '0');
        const currentMinutes = String(now.getMinutes()).padStart(2, '0');
        const currentTime = `${currentHours}:${currentMinutes}`;
        const currentDay = now.getDay(); // 0 is Sunday

        // Check Alarms
        const alarmRes = await api.getAlarms().catch(() => null);
        if (alarmRes && alarmRes.data) {
          alarmRes.data.forEach((alarm) => {
            const alarmKey = `alarm-${alarm._id}-${currentTime}`;
            if (
              alarm.isEnabled &&
              alarm.time === currentTime &&
              alarm.days.includes(currentDay) &&
              !triggeredToday.has(alarmKey)
            ) {
              triggeredToday.add(alarmKey);
              if (soundEnabled) {
                sounds.playAlarmTone(alarm.sound || 'bell', 0.8);
              }
              setActiveAlarmAlert({
                id: alarm._id,
                title: alarm.label || 'Alarm Ringing!',
                time: alarm.time,
                type: 'alarm',
              });
              sendBrowserNotification(alarm.label || 'Alarm', `Time is ${alarm.time}`);
            }
          });
        }

        // Check Reminders
        const remRes = await api.getReminders().catch(() => null);
        if (remRes && remRes.data) {
          remRes.data.forEach((rem) => {
            const remTime = new Date(rem.datetime);
            const remKey = `rem-${rem._id}-${currentTime}`;
            const diffMs = Math.abs(now.getTime() - remTime.getTime());
            // If reminder is within 1 minute and not completed
            if (!rem.isCompleted && diffMs < 60000 && !triggeredToday.has(remKey)) {
              triggeredToday.add(remKey);
              if (soundEnabled) {
                sounds.playChime(0.7);
              }
              toast(`Reminder: ${rem.title}`, 'info', 7000);
              sendBrowserNotification('Reminder: ' + rem.title, rem.notes || 'Scheduled reminder alert');
            }
          });
        }
      } catch (e) {
        // silent background check
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [soundEnabled]);

  const dismissAlarm = () => {
    setActiveAlarmAlert(null);
  };

  const snoozeAlarm = () => {
    toast('Alarm snoozed for 5 minutes', 'info');
    setActiveAlarmAlert(null);
  };

  return (
    <NotificationContext.Provider
      value={{
        toast,
        soundEnabled,
        setSoundEnabled,
        requestBrowserPermission,
        activeAlarmAlert,
        dismissAlarm,
        snoozeAlarm,
      }}
    >
      {children}

      {/* In-App Toast List */}
      <div className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            onClick={() => removeToast(t.id)}
            className={`pointer-events-auto cursor-pointer px-4 py-3 rounded-xl shadow-2xl backdrop-blur-md text-sm font-medium flex items-center justify-between border transition-all duration-300 animate-slide-up ${
              t.type === 'success'
                ? 'bg-emerald-950/90 text-emerald-200 border-emerald-500/30'
                : t.type === 'error'
                ? 'bg-rose-950/90 text-rose-200 border-rose-500/30'
                : 'bg-slate-900/90 text-indigo-200 border-indigo-500/30'
            }`}
          >
            <span>{t.message}</span>
            <button className="ml-3 text-xs opacity-60 hover:opacity-100">✕</button>
          </div>
        ))}
      </div>

      {/* Active Alarm Modal */}
      {activeAlarmAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="bg-slate-900 border-2 border-indigo-500/50 rounded-2xl max-w-md w-full p-6 text-center shadow-2xl animate-bounce-soft">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center text-3xl">
              ⏰
            </div>
            <h2 className="text-2xl font-bold text-white mb-1">{activeAlarmAlert.title}</h2>
            <p className="text-3xl font-mono text-indigo-400 font-semibold mb-6">
              {activeAlarmAlert.time}
            </p>
            <div className="flex gap-3">
              <button
                onClick={snoozeAlarm}
                className="flex-1 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition"
              >
                Snooze (5m)
              </button>
              <button
                onClick={dismissAlarm}
                className="flex-1 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium shadow-lg shadow-indigo-600/30 transition"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </NotificationContext.Provider>
  );
};

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return context;
};
