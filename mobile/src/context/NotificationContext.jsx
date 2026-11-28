import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  initNotifications,
  requestNotificationPermissions,
  getNotificationPermissionStatus,
  triggerTestAlert,
  scheduleReminderNotification,
  cancelReminderNotification,
  syncActiveReminders,
} from '../services/notificationService';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function setup() {
      try {
        await initNotifications();
        const status = await getNotificationPermissionStatus();
        setPermissionGranted(status === 'granted');
      } catch (e) {
        console.warn('Notification setup error', e);
      } finally {
        setLoading(false);
      }
    }
    setup();
  }, []);

  const requestPermissions = async () => {
    const granted = await requestNotificationPermissions();
    setPermissionGranted(granted);
    return granted;
  };

  const handleTestAlert = async () => {
    if (!permissionGranted) {
      const granted = await requestPermissions();
      if (!granted) return false;
    }
    await triggerTestAlert();
    return true;
  };

  return (
    <NotificationContext.Provider
      value={{
        permissionGranted,
        loading,
        requestPermissions,
        triggerTestAlert: handleTestAlert,
        scheduleReminderNotification,
        cancelReminderNotification,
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
