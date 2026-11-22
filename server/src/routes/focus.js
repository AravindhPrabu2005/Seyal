import express from 'express';
import { focusStore } from '../services/storeService.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

// GET /api/focus - get session history
router.get('/', async (req, res) => {
  try {
    const sessions = await focusStore.find({ userId: req.userId });
    return res.json({ success: true, count: sessions.length, data: sessions });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/focus - log a completed session
router.post('/', async (req, res) => {
  try {
    const { type, tag, notes, taskId, taskTitle } = req.body;
    const duration = req.body.durationMinutes || req.body.duration;
    if (!duration) {
      return res.status(400).json({ success: false, message: 'Duration in minutes is required' });
    }

    const session = await focusStore.create({
      userId: req.userId,
      type: type || 'work',
      durationMinutes: Number(duration),
      completed: true,
      tag: tag || 'General',
      notes: notes || '',
      taskId: taskId || null,
      taskTitle: taskTitle || null,
    });

    return res.status(201).json({ success: true, data: session });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
