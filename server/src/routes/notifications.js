import express from 'express';
import { notificationStore, pushSubscriptionStore } from '../services/storeService.js';
import { requireAuth } from '../middleware/auth.js';
import { VAPID_PUBLIC_KEY, sendPushToUser } from '../services/pushService.js';

const router = express.Router();

// @route   GET /api/notifications/vapid-public-key
// @desc    Get VAPID public key for web push subscription
router.get('/vapid-public-key', (req, res) => {
  return res.json({
    success: true,
    publicKey: VAPID_PUBLIC_KEY,
  });
});

router.use(requireAuth);

// @route   POST /api/notifications/subscribe
// @desc    Register a Web Push subscription for the current user
router.post('/subscribe', async (req, res) => {
  try {
    const { subscription } = req.body;
    if (!subscription || !subscription.endpoint || !subscription.keys) {
      return res.status(400).json({
        success: false,
        message: 'Valid push subscription object with endpoint and keys is required.',
      });
    }

    const userId = req.userId;
    const endpoint = subscription.endpoint;
    const userAgent = req.headers['user-agent'] || '';

    // Check if subscription already exists for this endpoint
    const existing = await pushSubscriptionStore.find({ endpoint });
    if (existing && existing.length > 0) {
      await pushSubscriptionStore.findByIdAndUpdate(existing[0]._id, {
        userId,
        keys: subscription.keys,
        userAgent,
      });
    } else {
      await pushSubscriptionStore.create({
        userId,
        endpoint,
        keys: subscription.keys,
        userAgent,
      });
    }

    console.log(`[PushService] Registered device push subscription for user: ${userId}`);
    return res.json({
      success: true,
      message: 'Push subscription registered successfully.',
    });
  } catch (err) {
    console.error('Push subscribe error:', err);
    return res.status(500).json({
      success: false,
      message: err.message || 'Failed to register push subscription.',
    });
  }
});

// @route   POST /api/notifications/unsubscribe
// @desc    Unregister a Web Push subscription
router.post('/unsubscribe', async (req, res) => {
  try {
    const { endpoint } = req.body;
    if (endpoint) {
      await pushSubscriptionStore.deleteMany({ endpoint });
    }
    return res.json({ success: true, message: 'Unsubscribed from push notifications.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to unsubscribe.' });
  }
});

// @route   POST /api/notifications/test-push
// @desc    Send an immediate test push alert to current user's devices
router.post('/test-push', async (req, res) => {
  try {
    const userId = req.userId;
    const result = await sendPushToUser(userId, {
      title: '🔔 Seyal Device Alert Test',
      body: 'Your device is successfully linked for background reminder alerts! Works even when the app is closed.',
      icon: '/logo.png',
      badge: '/favicon.svg',
      tag: 'test-push-' + Date.now(),
      url: '/reminders',
      data: { url: '/reminders' },
    });

    return res.json({
      success: true,
      message: `Test push sent to ${result.sent} active device(s).`,
      sentCount: result.sent,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to send test push.' });
  }
});

// @route   GET /api/notifications
// @desc    Get current user's notifications & unread count
router.get('/', async (req, res) => {
  try {
    const userId = req.userId;
    const notifications = await notificationStore.find(
      { recipient: userId },
      null,
      { sort: { createdAt: -1 }, limit: 50 }
    );

    const unreadCount = notifications.filter((n) => !n.read).length;

    return res.json({
      success: true,
      unreadCount,
      data: notifications,
    });
  } catch (err) {
    console.error('Fetch notifications error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch notifications.' });
  }
});

// @route   PUT /api/notifications/:id/read
// @desc    Mark a notification as read
router.put('/:id/read', async (req, res) => {
  try {
    const updated = await notificationStore.findByIdAndUpdate(req.params.id, { read: true });
    return res.json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update notification.' });
  }
});

// @route   PUT /api/notifications/read-all
// @desc    Mark all notifications for current user as read
router.put('/read-all', async (req, res) => {
  try {
    const userId = req.userId;
    const all = await notificationStore.find({ recipient: userId });
    await Promise.allSettled(
      all.filter((n) => !n.read).map((n) => notificationStore.findByIdAndUpdate(n._id, { read: true }))
    );
    return res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to mark all as read.' });
  }
});

// @route   DELETE /api/notifications/:id
// @desc    Delete a notification
router.delete('/:id', async (req, res) => {
  try {
    await notificationStore.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: 'Notification deleted.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to delete notification.' });
  }
});

// @route   DELETE /api/notifications/clear-all
// @desc    Clear all notifications for user
router.delete('/clear-all', async (req, res) => {
  try {
    const userId = req.userId;
    await notificationStore.deleteMany({ recipient: userId });
    return res.json({ success: true, message: 'All notifications cleared.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to clear notifications.' });
  }
});

export default router;
