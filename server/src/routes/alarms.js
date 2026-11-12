import express from 'express';
import { alarmStore } from '../services/storeService.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

// GET /api/alarms
router.get('/', async (req, res) => {
  try {
    const alarms = await alarmStore.find({ userId: req.userId });
    return res.json({ success: true, count: alarms.length, data: alarms });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/alarms
router.post('/', async (req, res) => {
  try {
    const { label, time, days, isEnabled, sound } = req.body;
    if (!time) {
      return res.status(400).json({ success: false, message: 'Time is required' });
    }

    const alarm = await alarmStore.create({
      userId: req.userId,
      label: label || 'Alarm',
      time,
      days: days || [0, 1, 2, 3, 4, 5, 6],
      isEnabled: isEnabled !== undefined ? isEnabled : true,
      sound: sound || 'bell',
      snoozeCount: 0,
    });

    return res.status(201).json({ success: true, data: alarm });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/alarms/:id
router.put('/:id', async (req, res) => {
  try {
    const alarm = await alarmStore.findById(req.params.id);
    if (!alarm || alarm.userId.toString() !== req.userId) {
      return res.status(404).json({ success: false, message: 'Alarm not found' });
    }

    const updated = await alarmStore.findByIdAndUpdate(req.params.id, req.body, { new: true });
    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/alarms/:id/toggle - enable/disable alarm
router.patch('/:id/toggle', async (req, res) => {
  try {
    const alarm = await alarmStore.findById(req.params.id);
    if (!alarm || alarm.userId.toString() !== req.userId) {
      return res.status(404).json({ success: false, message: 'Alarm not found' });
    }

    const updated = await alarmStore.findByIdAndUpdate(
      req.params.id,
      { isEnabled: !alarm.isEnabled },
      { new: true }
    );
    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/alarms/:id
router.delete('/:id', async (req, res) => {
  try {
    const alarm = await alarmStore.findById(req.params.id);
    if (!alarm || alarm.userId.toString() !== req.userId) {
      return res.status(404).json({ success: false, message: 'Alarm not found' });
    }

    await alarmStore.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: 'Alarm deleted' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
