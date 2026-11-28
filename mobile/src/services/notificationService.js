import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const NOTIF_MAP_KEY = 'seyal_reminder_notif_map';

// Configure how notifications appear when the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/**
 * Initialize notifications and Android notification channel
 */
export async function initNotifications() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('seyal-reminders', {
      name: 'Seyal Reminders & Alarms',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 100, 250, 100, 250],
      lightColor: '#6366f1',
      sound: 'default',
      enableVibrate: true,
      enableLights: true,
      showBadge: true,
    });
  }
}

/**
 * Check and request notification permissions
 */
export async function requestNotificationPermissions() {
  if (!Device.isDevice && Platform.OS !== 'android') {
    // Simulators sometimes have restrictions
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  return finalStatus === 'granted';
}

/**
 * Get current notification permission status
 */
export async function getNotificationPermissionStatus() {
  const { status } = await Notifications.getPermissionsAsync();
  return status;
}

/**
 * Trigger an immediate test alert to verify sound and vibration on this phone
 */
export async function triggerTestAlert() {
  try {
    // Tactile haptic feedback
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch (e) {}

  await initNotifications();

  return await Notifications.scheduleNotificationAsync({
    content: {
      title: '🔔 Seyal Device Alert Test',
      body: 'Your phone is fully configured for reminders and alarms! Ringing & vibration are active.',
      sound: 'default',
      priority: Notifications.AndroidNotificationPriority.MAX,
      vibrate: [0, 250, 100, 250, 100, 250],
      channelId: 'seyal-reminders',
      data: { url: 'Reminders' },
    },
    trigger: null, // null means trigger immediately
  });
}

/**
 * Schedule a local device notification for a reminder
 * Rings even when the phone is offline or app is closed!
 */
export async function scheduleReminderNotification(reminder) {
  if (!reminder || !reminder.datetime || reminder.isCompleted) return null;

  const remTime = new Date(reminder.datetime).getTime();
  const diffMs = remTime - Date.now();

  // If time has already passed, don't schedule
  if (diffMs <= 0) return null;

  try {
    await initNotifications();

    // Cancel existing scheduled notification for this reminder if any
    await cancelReminderNotification(reminder._id);

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: `⏰ Reminder: ${reminder.title}`,
        body: reminder.notes ? reminder.notes : 'Your scheduled reminder is due right now.',
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
        vibrate: [0, 250, 100, 250, 100, 250],
        channelId: 'seyal-reminders',
        data: { reminderId: reminder._id, url: 'Reminders' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(remTime),
        channelId: 'seyal-reminders',
      },
    });

    // Save mapping to AsyncStorage
    const map = await getNotificationMap();
    map[reminder._id] = notificationId;
    await saveNotificationMap(map);

    console.log(`[NotificationService] Scheduled notification ${notificationId} for reminder "${reminder.title}" at ${new Date(remTime).toLocaleTimeString()}`);
    return notificationId;
  } catch (err) {
    console.warn('[NotificationService] scheduleReminderNotification error:', err);
    return null;
  }
}

/**
 * Cancel a previously scheduled reminder notification
 */
export async function cancelReminderNotification(reminderId) {
  if (!reminderId) return;

  try {
    const map = await getNotificationMap();
    const notificationId = map[reminderId];
    if (notificationId) {
      await Notifications.cancelScheduledNotificationAsync(notificationId);
      delete map[reminderId];
      await saveNotificationMap(map);
      console.log(`[NotificationService] Canceled notification ${notificationId} for reminder ${reminderId}`);
    }
  } catch (err) {
    console.warn('[NotificationService] cancelReminderNotification error:', err);
  }
}

/**
 * Sync all active reminders with local OS notifications
 */
export async function syncActiveReminders(reminders = []) {
  if (!Array.isArray(reminders)) return;
  const now = Date.now();

  for (const rem of reminders) {
    if (!rem.isCompleted && new Date(rem.datetime).getTime() > now) {
      await scheduleReminderNotification(rem);
    } else {
      await cancelReminderNotification(rem._id);
    }
  }
}

// Helpers for AsyncStorage mapping
async function getNotificationMap() {
  try {
    const raw = await AsyncStorage.getItem(NOTIF_MAP_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function saveNotificationMap(map) {
  try {
    await AsyncStorage.setItem(NOTIF_MAP_KEY, JSON.stringify(map));
  } catch {}
}
