import express from 'express';
import { notificationStore } from '../services/storeService.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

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
