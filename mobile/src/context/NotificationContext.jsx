import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Alert, AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  initNotifications,
  requestNotificationPermissions,
  getNotificationPermissionDetails,
  triggerTestAlert,
  scheduleReminderNotification,
  cancelReminderNotification,
  scheduleAlarmNotification,
  cancelAlarmNotification,
  syncActiveReminders,
  openAppNotificationSettings,
  getScheduledNotificationsCount,
} from '../services/notificationService';

const PROMPTED_KEY = 'seyal_notif_prompted_v2';
const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState('undetermined');
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [exactAlarmGranted, setExactAlarmGranted] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [scheduledCount, setScheduledCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const refreshPermissionState = useCallback(async () => {
    try {
      const details = await getNotificationPermissionDetails();
      setPermissionGranted(details.granted);
      setPermissionStatus(details.status);
      setCanAskAgain(details.canAskAgain);
      setExactAlarmGranted(details.exactAlarmGranted);
      const count = await getScheduledNotificationsCount();
      setScheduledCount(count);
      return details;
    } catch {
      return { granted: false, status: 'undetermined', canAskAgain: true };
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function setup() {
      try {
        await initNotifications();
        const details = await refreshPermissionState();

        // Automatically prompt user to grant notification permissions on first launch if not granted
        if (!details.granted && mounted) {
          const alreadyPrompted = await AsyncStorage.getItem(PROMPTED_KEY).catch(() => null);
          if (!alreadyPrompted || details.status === 'undetermined') {
            await AsyncStorage.setItem(PROMPTED_KEY, '1').catch(() => {});
            if (details.canAskAgain) {
              // Trigger OS native notification permission prompt directly
              const res = await requestNotificationPermissions();
              if (mounted) {
                setPermissionGranted(res.granted);
                setPermissionStatus(res.status);
                setCanAskAgain(res.canAskAgain);
              }
            }
          }
        }
      } catch (e) {
        console.warn('Notification setup error', e);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    setup();

    // Refresh permissions whenever user returns from Android Settings
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        refreshPermissionState();
      }
    });

    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, [refreshPermissionState]);

  const requestPermissions = async ({ interactiveAlert = true } = {}) => {
    const res = await requestNotificationPermissions();
    await refreshPermissionState();

    if (!res.granted && interactiveAlert) {
      if (!res.canAskAgain) {
        Alert.alert(
          'Notification Permission Required',
          'Notifications are currently blocked in your Android settings. Open App Settings to enable Notifications so Seyal reminders and alarms can alert you.',
          [
            { text: 'Not Now', style: 'cancel' },
            { text: 'Open Settings', onPress: () => openAppNotificationSettings() },
          ]
        );
      } else {
        Alert.alert(
          'Notifications Not Enabled',
          'Without notification permission, scheduled reminders and alarms cannot ring on this phone.'
        );
      }
    }
    return res.granted;
  };

  const handleTestAlert = async (delaySeconds = 0) => {
    if (!permissionGranted) {
      const granted = await requestPermissions({ interactiveAlert: true });
      if (!granted) return false;
    }

    const result = await triggerTestAlert(delaySeconds);
    await refreshPermissionState();

    if (result?.ok) {
      if (delaySeconds > 0) {
        Alert.alert(
          '5-Second Test Scheduled 🔔',
          `Minimize or close the app now — your test alert will ring in ${delaySeconds} seconds.`
        );
      } else {
        Alert.alert(
          'Test Notification Sent ✓',
          'If you saw the notification banner & felt the vibration, device notifications are working properly!'
        );
      }
      return true;
    } else if (result?.permissionDenied) {
      Alert.alert(
        'Permission Blocked',
        'Please enable Notifications for Seyal in your device Settings.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => openAppNotificationSettings() },
        ]
      );
      return false;
    } else {
      Alert.alert(
        'Notification Test Failed',
        result?.error || 'Could not dispatch local notification on this device.'
      );
      return false;
    }
  };

  const scheduleAndTrackReminder = async (rem) => {
    const id = await scheduleReminderNotification(rem);
    await refreshPermissionState();
    return id;
  };

  const cancelAndTrackReminder = async (id) => {
    await cancelReminderNotification(id);
    await refreshPermissionState();
  };

  const scheduleAndTrackAlarm = async (alarm) => {
    const id = await scheduleAlarmNotification(alarm);
    await refreshPermissionState();
    return id;
  };

  const cancelAndTrackAlarm = async (id) => {
    await cancelAlarmNotification(id);
    await refreshPermissionState();
  };

  return (
    <NotificationContext.Provider
      value={{
        permissionGranted,
        permissionStatus,
        canAskAgain,
        exactAlarmGranted,
        scheduledCount,
        soundEnabled,
        setSoundEnabled,
        loading,
        requestPermissions,
        refreshPermissionState,
        openSettings: openAppNotificationSettings,
        triggerTestAlert: handleTestAlert,
        scheduleReminderNotification: scheduleAndTrackReminder,
        cancelReminderNotification: cancelAndTrackReminder,
        scheduleAlarmNotification: scheduleAndTrackAlarm,
        cancelAlarmNotification: cancelAndTrackAlarm,
        syncActiveReminders,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return ctx;
}
