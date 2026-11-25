import express from 'express';
import { reminderStore } from '../services/storeService.js';
import { requireAuth } from '../middleware/auth.js';
import { checkAndDispatchDueReminders } from '../services/pushService.js';

const router = express.Router();
router.use(requireAuth);

// GET /api/reminders
router.get('/', async (req, res) => {
  try {
    const reminders = await reminderStore.find({ userId: req.userId });
    checkAndDispatchDueReminders().catch(() => {});
    return res.json({ success: true, count: reminders.length, data: reminders });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/reminders
router.post('/', async (req, res) => {
  try {
    const { title, notes, datetime, priority, category, recurring } = req.body;
    if (!title || !datetime) {
      return res.status(400).json({ success: false, message: 'Title and datetime are required' });
    }

    const reminder = await reminderStore.create({
      userId: req.userId,
      title: title.trim(),
      notes: notes || '',
      datetime: new Date(datetime),
      priority: priority || 'medium',
      category: category || 'General',
      recurring: recurring || 'none',
      isCompleted: false,
      notifiedAt: null,
    });

    checkAndDispatchDueReminders().catch(() => {});

    return res.status(201).json({ success: true, data: reminder });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/reminders/:id
router.put('/:id', async (req, res) => {
  try {
    const reminder = await reminderStore.findById(req.params.id);
    if (!reminder || reminder.userId.toString() !== req.userId) {
      return res.status(404).json({ success: false, message: 'Reminder not found' });
    }

    const updateData = { ...req.body };
    if (updateData.datetime) {
      updateData.datetime = new Date(updateData.datetime);
      updateData.notifiedAt = null; // Reset notifiedAt when scheduled time is changed
    }

    const updated = await reminderStore.findByIdAndUpdate(req.params.id, updateData, { new: true });
    checkAndDispatchDueReminders().catch(() => {});
    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/reminders/:id/toggle - mark complete / incomplete
router.patch('/:id/toggle', async (req, res) => {
  try {
    const reminder = await reminderStore.findById(req.params.id);
    if (!reminder || reminder.userId.toString() !== req.userId) {
      return res.status(404).json({ success: false, message: 'Reminder not found' });
    }

    const updated = await reminderStore.findByIdAndUpdate(
      req.params.id,
      { isCompleted: !reminder.isCompleted },
      { new: true }
    );
    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/reminders/:id
router.delete('/:id', async (req, res) => {
  try {
    const reminder = await reminderStore.findById(req.params.id);
    if (!reminder || reminder.userId.toString() !== req.userId) {
      return res.status(404).json({ success: false, message: 'Reminder not found' });
    }

    await reminderStore.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: 'Reminder deleted' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
