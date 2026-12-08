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

// POST /api/focus/start - start an active focus session
router.post('/start', async (req, res) => {
  try {
    const { type, tag, notes, taskId, taskTitle } = req.body;
    const planned = Number(req.body.plannedDurationMinutes || req.body.durationMinutes || req.body.duration || 25);
    if (!Number.isFinite(planned) || planned <= 0 || planned > 480) {
      return res.status(400).json({ success: false, message: 'Planned duration must be between 1 and 480 minutes.' });
    }

    const session = await focusStore.create({
      userId: req.userId,
      type: ['work', 'shortBreak', 'longBreak'].includes(type) ? type : 'work',
      durationMinutes: 0,
      plannedDurationMinutes: planned,
      startedAt: new Date(),
      endedAt: null,
      completed: false,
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

const endFocusSessionHandler = async (req, res) => {
  try {
    const session = await focusStore.findById(req.params.id);
    if (!session || session.userId.toString() !== req.userId) {
      return res.status(404).json({ success: false, message: 'Focus session not found' });
    }

    if (session.completed) {
      return res.json({ success: true, data: session, message: 'Focus session was already completed.' });
    }

    const now = new Date();
    const started = new Date(session.startedAt || session.createdAt || now);
    const elapsedMinutes = Math.max(1, Math.round((now.getTime() - started.getTime()) / 60000));
    const explicitDuration = req.body?.durationMinutes ?? req.body?.duration;
    const finalMinutes =
      explicitDuration !== undefined && explicitDuration !== null
        ? Number(explicitDuration)
        : elapsedMinutes;

    if (!Number.isFinite(finalMinutes) || finalMinutes < 1 || finalMinutes > 480) {
      return res.status(400).json({ success: false, message: 'Duration must be between 1 and 480 minutes.' });
    }

    const updates = {
      completed: true,
      endedAt: now,
      durationMinutes: finalMinutes,
    };
    if (req.body?.notes !== undefined) {
      updates.notes = String(req.body.notes);
    }

    const updated = await focusStore.findByIdAndUpdate(req.params.id, updates, { new: true });
    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST / PATCH /api/focus/:id/end - complete an active focus session
router.post('/:id/end', endFocusSessionHandler);
router.patch('/:id/end', endFocusSessionHandler);

export default router;
