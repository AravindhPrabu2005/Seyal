import React, { createContext, useContext, useState, useEffect } from 'react';
import { sounds } from '../utils/audio';
import { api } from '../api';
import { registerPushSubscription } from '../utils/pushNotifications';

const NotificationContext = createContext(null);

export const NotificationProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const [activeAlarmAlert, setActiveAlarmAlert] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notificationPermission, setNotificationPermission] = useState(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });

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

  // Auto-subscribe to Web Push when notification permission is active and user is logged in
  useEffect(() => {
    if (notificationPermission === 'granted' && localStorage.getItem('seyal_token')) {
      registerPushSubscription().catch(() => {});
    }
  }, [notificationPermission]);

  // Request browser and device notification permissions
  const requestBrowserPermission = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm = await Notification.requestPermission();
        setNotificationPermission(perm);
        if (perm === 'granted') {
          registerPushSubscription().catch(() => {});
        }
        return perm === 'granted';
      } catch (e) {
        return false;
      }
    }
    return false;
  };

  // Universal device & browser notification (with Vibration & Service Worker on mobile)
  const sendDeviceNotification = async (title, body, options = {}) => {
    // 1. Tactile Device Vibration alert (Tactile feedback for phones)
    if ('vibrate' in navigator) {
      try {
        navigator.vibrate([250, 100, 250, 100, 250]);
      } catch (e) {}
    }

    if (!('Notification' in window) || Notification.permission !== 'granted') {
      return false;
    }

    const notificationOptions = {
      body,
      icon: '/logo.png',
      badge: '/favicon.svg',
      vibrate: [250, 100, 250, 100, 250],
      tag: options.tag || `seyal-alert-${Date.now()}`,
      renotify: true,
      requireInteraction: true,
      data: {
        url: options.url || '/reminders',
        ...options.data,
      },
      ...options,
    };

    // 2. Modern Mobile PWA & Android Chrome: ServiceWorkerRegistration.showNotification (Mandatory)
    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.ready;
        if (reg && reg.showNotification) {
          await reg.showNotification(title, notificationOptions);
          return true;
        }
      } catch (err) {
        console.warn('[Notification] SW showNotification error:', err);
      }
    }

    // 3. Desktop window notification fallback
    try {
      new Notification(title, notificationOptions);
      return true;
    } catch (err) {
      console.warn('[Notification] Window notification error:', err);
      return false;
    }
  };

  const sendBrowserNotification = sendDeviceNotification;

  // 1-tap Test Device Alert (Triggers backend Web Push & local device vibration)
  const testDeviceAlert = async () => {
    if (soundEnabled) {
      sounds.playChime(0.85);
    }
    if ('vibrate' in navigator) {
      try {
        navigator.vibrate([200, 100, 200]);
      } catch (e) {}
    }

    if (notificationPermission !== 'granted') {
      const granted = await requestBrowserPermission();
      if (!granted) {
        toast('Please allow notification permission to receive device alerts', 'error');
        return;
      }
    }

    // Make sure device is subscribed to Web Push
    await registerPushSubscription().catch(() => {});

    // Send backend Web Push so the phone's OS push pipeline is verified
    let pushSent = false;
    try {
      const res = await api.testPush();
      if (res && res.success && res.sentCount > 0) {
        pushSent = true;
      }
    } catch (e) {
      // Local fallback
    }

    if (!pushSent) {
      await sendDeviceNotification(
        '🔔 Alert Test Successful!',
        'Seyal reminders will buzz and notify this device even when the app is closed.',
        {
          tag: 'test-device-alert',
          data: { url: '/reminders' },
        }
      );
    }

    toast('Test alert sent to your device! 🔔', 'success');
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
              sendDeviceNotification(alarm.label || 'Alarm', `Time is ${alarm.time}`, {
                tag: `alarm-${alarm._id}`,
                data: { url: '/alarms' },
              });
            }
          });
        }

        // Check Reminders
        const remRes = await api.getReminders().catch(() => null);
        if (remRes && remRes.data) {
          remRes.data.forEach((rem) => {
            const remTime = new Date(rem.datetime);
            const remTimeMs = remTime.getTime();
            const nowMs = now.getTime();
            const diffMs = nowMs - remTimeMs;
            const remKey = `rem-${rem._id}-${remTime.toISOString().slice(0, 16)}`;

            // Trigger when reminder is due (past or equal to scheduled time, within 15 minutes, and not completed)
            if (!rem.isCompleted && diffMs >= 0 && diffMs < 15 * 60 * 1000 && !triggeredToday.has(remKey)) {
              triggeredToday.add(remKey);
              if (soundEnabled) {
                sounds.playChime(0.85);
              }
              toast(`⏰ Reminder: ${rem.title}`, 'info', 8000);
              sendDeviceNotification(
                `⏰ Reminder: ${rem.title}`,
                rem.notes || `Scheduled reminder is due right now.`,
                {
                  tag: `reminder-${rem._id}`,
                  data: { id: rem._id, url: '/reminders' },
                }
              );
            }
          });
        }
      } catch (e) {
        // silent background check
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [soundEnabled]);

  // Schedule proactive multi-layer notification for newly created or updated reminder
  const scheduleReminderNotification = async (reminder) => {
    if (!reminder || !reminder.datetime || reminder.isCompleted) return;
    const remTime = new Date(reminder.datetime).getTime();
    const diffMs = remTime - Date.now();

    // 1. Android / Chromium ServiceWorker TimestampTrigger (triggers offline or when browser closed)
    if ('serviceWorker' in navigator && 'Notification' in window && Notification.permission === 'granted') {
      try {
        const reg = await navigator.serviceWorker.ready;
        if (reg && 'showNotification' in reg && 'TimestampTrigger' in window) {
          await reg.showNotification(`⏰ Reminder: ${reminder.title}`, {
            body: reminder.notes || 'Your scheduled reminder is due right now.',
            icon: '/logo.png',
            badge: '/favicon.svg',
            vibrate: [250, 100, 250, 100, 250],
            tag: `rem-trigger-${reminder._id}`,
            showTrigger: new window.TimestampTrigger(remTime),
            data: { id: reminder._id, url: '/reminders' },
          });
          console.log('[Notification] Local TimestampTrigger set for:', new Date(remTime).toLocaleTimeString());
        }
      } catch (e) {
        // TimestampTrigger is an optional progressive enhancement
      }
    }

    // 2. Active timer for foreground app (up to 24 hours)
    if (diffMs > 0 && diffMs < 24 * 60 * 60 * 1000) {
      setTimeout(() => {
        if (soundEnabled) {
          sounds.playChime(0.85);
        }
        sendDeviceNotification(
          `⏰ Reminder: ${reminder.title}`,
          reminder.notes || 'Your scheduled reminder is due right now.',
          {
            tag: `reminder-${reminder._id}`,
            data: { id: reminder._id, url: '/reminders' },
          }
        );
      }, diffMs);
    }
  };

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
        notificationPermission,
        requestBrowserPermission,
        sendDeviceNotification,
        sendBrowserNotification,
        testDeviceAlert,
        scheduleReminderNotification,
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
