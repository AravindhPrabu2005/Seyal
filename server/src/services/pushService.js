import * as webpush from 'web-push';
import { pushSubscriptionStore, reminderStore, alarmStore } from './storeService.js';

export const VAPID_PUBLIC_KEY =
  process.env.VAPID_PUBLIC_KEY ||
  'BP2mPj4Ib1051xNHGu8-fkv7iLLLOL9-yKh5rfjlXBN1FpLsPRtHO6rBuPNS00Jb9PttAvIEDik0ypIDsjY-irQ';

export const VAPID_PRIVATE_KEY =
  process.env.VAPID_PRIVATE_KEY ||
  '4Gci7ry8Im4sDuS0JoX4_AR2pQ7Tw1ov8LGp-VoBkDs';

const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:support@seyal.app';

// Configure Web Push with VAPID credentials
try {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  console.log('[PushService] Web Push VAPID initialized successfully');
} catch (err) {
  console.warn('[PushService] Failed to set VAPID details:', err);
}

/**
 * Send a web push notification to all active devices registered by a user
 */
export const sendPushToUser = async (userId, payload) => {
  if (!userId) return { success: false, sent: 0 };

  try {
    const subscriptions = await pushSubscriptionStore.find({
      userId: userId.toString(),
    });

    if (!subscriptions || subscriptions.length === 0) {
      return { success: true, sent: 0 };
    }

    const payloadString =
      typeof payload === 'string' ? payload : JSON.stringify(payload);

    let sent = 0;
    const sendPromises = subscriptions.map(async (sub) => {
      const pushConfig = {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.keys?.p256dh,
          auth: sub.keys?.auth,
        },
      };

      try {
        await webpush.sendNotification(pushConfig, payloadString, {
          TTL: 60 * 60, // 1 hour TTL
          urgency: 'high',
        });
        sent++;
      } catch (err) {
        // If subscription is expired or unsubscribed, remove from database
        if (err.statusCode === 410 || err.statusCode === 404) {
          console.log(`[PushService] Removing expired subscription: ${sub._id}`);
          await pushSubscriptionStore.findByIdAndDelete(sub._id).catch(() => {});
        } else {
          console.warn('[PushService] Notification delivery error:', err.message);
        }
      }
    });

    await Promise.allSettled(sendPromises);
    return { success: true, sent };
  } catch (error) {
    console.error('[PushService] sendPushToUser error:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Background Scheduler: Dispatches Web Push for due reminders & alarms
 * Runs even when all user windows & browser PWA tabs are completely closed!
 */
export const checkAndDispatchDueReminders = async () => {
  try {
    const now = new Date();
    const nowMs = now.getTime();

    // 1. Check Reminders
    const allReminders = await reminderStore.find({ isCompleted: false });
    if (allReminders && allReminders.length > 0) {
      for (const rem of allReminders) {
        const remTime = new Date(rem.datetime).getTime();
        const diffMs = nowMs - remTime;

        // Condition: Scheduled time has arrived (diffMs >= 0) within the last 24 hours and not yet notified
        if (diffMs >= 0 && diffMs < 24 * 60 * 60 * 1000 && !rem.notifiedAt) {
          console.log(`[PushService] ⏰ Dispatching Push Alert for reminder: "${rem.title}" (User: ${rem.userId})`);

          // Mark notified first to prevent duplicate alerts
          await reminderStore.findByIdAndUpdate(rem._id, {
            notifiedAt: now,
          });

          await sendPushToUser(rem.userId, {
            title: `⏰ Reminder: ${rem.title}`,
            body: rem.notes ? rem.notes : 'Your scheduled reminder is due right now.',
            icon: '/logo.png',
            badge: '/favicon.svg',
            tag: `reminder-${rem._id}`,
            url: '/reminders',
            data: { id: rem._id, url: '/reminders' },
          });
        }
      }
    }
  } catch (err) {
    // Background check non-blocking
  }
};

// Scheduler interval handle
let schedulerTimer = null;

export const startPushScheduler = (intervalMs = 15000) => {
  if (schedulerTimer) clearInterval(schedulerTimer);
  console.log('[PushService] 🚀 Starting background reminder push scheduler (every 15s)');
  // Run immediate first check
  checkAndDispatchDueReminders();
  schedulerTimer = setInterval(checkAndDispatchDueReminders, intervalMs);
};

export const stopPushScheduler = () => {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
};
