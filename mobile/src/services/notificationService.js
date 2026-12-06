import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import * as Haptics from 'expo-haptics';
import { Platform, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const NOTIF_MAP_KEY = 'seyal_reminder_notif_map';
const ALARM_MAP_KEY = 'seyal_alarm_notif_map';
const REMINDER_CHANNEL_ID = 'seyal-reminders';

// Configure how notifications appear when the app is in the foreground (Expo SDK 58+ API)
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/**
 * Initialize Android high-importance notification channels BEFORE requesting permissions.
 */
export async function initNotifications() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
      name: 'Seyal Reminders & Alarms',
      description: 'Urgent reminders, scheduled alarms, and task alerts',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 300, 150, 300, 150, 300],
      lightColor: '#6366f1',
      sound: 'default',
      enableVibrate: true,
      enableLights: true,
      showBadge: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      bypassDnd: true,
    });
  }
}

/**
 * Safely parse local datetime string "YYYY-MM-DDTHH:mm" without Hermes UTC quirks
 */
export function parseLocalDatetime(str) {
  if (!str) return null;
  if (str instanceof Date) return isNaN(str.getTime()) ? null : str;
  const match = String(str).match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (match) {
    const [, y, m, d, hh, mm, ss] = match;
    const parsed = new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      Number(hh),
      Number(mm),
      Number(ss || 0),
      0
    );
    return isNaN(parsed.getTime()) ? null : parsed;
  }
  const fallback = new Date(str);
  return isNaN(fallback.getTime()) ? null : fallback;
}

/**
 * Check current permission details (granted, status, canAskAgain, exactAlarm)
 */
export async function getNotificationPermissionDetails() {
  try {
    await initNotifications();
    const perm = await Notifications.getPermissionsAsync();
    let exactAlarmGranted = true;

    if (Platform.OS === 'android') {
      try {
        const exact = await Notifications.getExactAlarmPermissionsAsync();
        exactAlarmGranted = exact?.granted ?? true;
      } catch {
        exactAlarmGranted = true;
      }
    }

    return {
      granted: perm.granted || perm.status === 'granted',
      status: perm.status || (perm.granted ? 'granted' : 'undetermined'),
      canAskAgain: perm.canAskAgain !== false,
      exactAlarmGranted,
    };
  } catch (err) {
    return {
      granted: false,
      status: 'error',
      canAskAgain: true,
      exactAlarmGranted: false,
      error: err?.message,
    };
  }
}

/**
 * Request notification permissions from OS (prompts user with native Android 13+ / iOS dialog)
 */
export async function requestNotificationPermissions() {
  try {
    await initNotifications();
    const existing = await Notifications.getPermissionsAsync();
    let finalPerm = existing;

    if (!existing.granted && existing.status !== 'granted') {
      finalPerm = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
        },
      });
    }

    const granted = finalPerm.granted || finalPerm.status === 'granted';
    return {
      granted,
      status: finalPerm.status || (granted ? 'granted' : 'denied'),
      canAskAgain: finalPerm.canAskAgain !== false,
      isDevice: Device.isDevice,
    };
  } catch (err) {
    console.warn('[NotificationService] requestPermissions error:', err);
    return {
      granted: false,
      status: 'error',
      canAskAgain: false,
      error: err?.message,
    };
  }
}

export async function getNotificationPermissionStatus() {
  const details = await getNotificationPermissionDetails();
  return details.status;
}

export async function openAppNotificationSettings() {
  try {
    await Linking.openSettings();
  } catch (e) {
    console.warn('Could not open settings:', e);
  }
}

/**
 * Trigger an immediate or delayed test alert with full diagnostics.
 */
export async function triggerTestAlert(delaySeconds = 0) {
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch (e) {}

  await initNotifications();

  const permDetails = await getNotificationPermissionDetails();
  if (!permDetails.granted) {
    const req = await requestNotificationPermissions();
    if (!req.granted) {
      return {
        ok: false,
        permissionDenied: true,
        canAskAgain: req.canAskAgain,
        error: 'Notification permission is denied by the device OS.',
      };
    }
  }

  try {
    const trigger =
      delaySeconds > 0
        ? {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: delaySeconds,
            channelId: REMINDER_CHANNEL_ID,
          }
        : Platform.OS === 'android'
        ? { channelId: REMINDER_CHANNEL_ID }
        : null;

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: delaySeconds > 0 ? '🔔 Seyal Background Test Passed!' : '🔔 Seyal Device Alert Test',
        body:
          delaySeconds > 0
            ? `Scheduled ${delaySeconds}s test notification arrived cleanly while app was in background/closed!`
            : 'Notifications, sound & vibration are working properly on your device.',
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
        vibrate: [0, 300, 150, 300, 150, 300],
        color: '#6366f1',
        data: { url: 'Reminders', test: true },
      },
      trigger,
    });

    return { ok: true, id, delaySeconds };
  } catch (err) {
    console.warn('[NotificationService] triggerTestAlert failed:', err);
    return {
      ok: false,
      error: err?.message || 'Failed to schedule test notification.',
    };
  }
}

/**
 * Schedule a local device notification for a reminder.
 * Works offline and when app is closed!
 */
export async function scheduleReminderNotification(reminder) {
  if (!reminder || !reminder.datetime || reminder.isCompleted) return null;

  const remDate = parseLocalDatetime(reminder.datetime);
  if (!remDate) return null;

  const remTime = remDate.getTime();
  const diffMs = remTime - Date.now();
  if (diffMs <= 0) return null;

  try {
    await initNotifications();
    const perm = await getNotificationPermissionDetails();
    if (!perm.granted) {
      return null;
    }

    await cancelReminderNotification(reminder._id);

    const content = {
      title: `⏰ Reminder: ${reminder.title}`,
      body: reminder.notes ? reminder.notes : 'Your scheduled reminder is due right now.',
      sound: 'default',
      priority: Notifications.AndroidNotificationPriority.MAX,
      vibrate: [0, 300, 150, 300, 150, 300],
      color: '#6366f1',
      data: { reminderId: reminder._id, url: 'Reminders' },
    };

    let notificationId;
    try {
      notificationId = await Notifications.scheduleNotificationAsync({
        content,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: remDate,
          channelId: REMINDER_CHANNEL_ID,
          ...(Platform.OS === 'android' && perm.exactAlarmGranted ? { delivery: 'alarmClock' } : {}),
        },
      });
    } catch {
      // Safe fallback without delivery option
      notificationId = await Notifications.scheduleNotificationAsync({
        content,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: remDate,
          channelId: REMINDER_CHANNEL_ID,
        },
      });
    }

    const map = await getMap(NOTIF_MAP_KEY);
    map[reminder._id] = notificationId;
    await saveMap(NOTIF_MAP_KEY, map);

    return notificationId;
  } catch (err) {
    console.warn('[NotificationService] scheduleReminderNotification error:', err);
    return null;
  }
}

export async function cancelReminderNotification(reminderId) {
  if (!reminderId) return;
  try {
    const map = await getMap(NOTIF_MAP_KEY);
    const notificationId = map[reminderId];
    if (notificationId) {
      await Notifications.cancelScheduledNotificationAsync(notificationId);
      delete map[reminderId];
      await saveMap(NOTIF_MAP_KEY, map);
    }
  } catch (err) {
    console.warn('[NotificationService] cancelReminderNotification error:', err);
  }
}

/**
 * Schedule recurring daily notification for an Alarm
 */
export async function scheduleAlarmNotification(alarm) {
  if (!alarm || !alarm.time) return null;
  try {
    await initNotifications();
    await cancelAlarmNotification(alarm._id);

    if (!alarm.isEnabled) return null;

    const perm = await getNotificationPermissionDetails();
    if (!perm.granted) return null;

    const [hhStr, mmStr] = String(alarm.time).split(':');
    const hour = Number(hhStr);
    const minute = Number(mmStr);
    if (isNaN(hour) || isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      return null;
    }

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: `⏰ Alarm: ${alarm.label || alarm.title || 'Seyal Alarm'}`,
        body: `Scheduled for ${alarm.time}`,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
        vibrate: [0, 500, 200, 500, 200, 500],
        color: '#6366f1',
        data: { alarmId: alarm._id, url: 'Alarms' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: REMINDER_CHANNEL_ID,
        ...(Platform.OS === 'android' && perm.exactAlarmGranted ? { delivery: 'alarmClock' } : {}),
      },
    });

    const map = await getMap(ALARM_MAP_KEY);
    map[alarm._id] = notificationId;
    await saveMap(ALARM_MAP_KEY, map);
    return notificationId;
  } catch (err) {
    console.warn('[NotificationService] scheduleAlarmNotification error:', err);
    return null;
  }
}

export async function cancelAlarmNotification(alarmId) {
  if (!alarmId) return;
  try {
    const map = await getMap(ALARM_MAP_KEY);
    const notificationId = map[alarmId];
    if (notificationId) {
      await Notifications.cancelScheduledNotificationAsync(notificationId);
      delete map[alarmId];
      await saveMap(ALARM_MAP_KEY, map);
    }
  } catch (err) {
    console.warn('[NotificationService] cancelAlarmNotification error:', err);
  }
}

/**
 * Sync all active reminders with local OS notifications
 */
export async function syncActiveReminders(reminders = []) {
  if (!Array.isArray(reminders)) return;
  const now = Date.now();
  for (const rem of reminders) {
    const d = parseLocalDatetime(rem.datetime);
    if (!rem.isCompleted && d && d.getTime() > now) {
      await scheduleReminderNotification(rem);
    } else {
      await cancelReminderNotification(rem._id);
    }
  }
}

export async function getScheduledNotificationsCount() {
  try {
    const list = await Notifications.getAllScheduledNotificationsAsync();
    return Array.isArray(list) ? list.length : 0;
  } catch {
    return 0;
  }
}

async function getMap(key) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function saveMap(key, map) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(map));
  } catch {}
}
