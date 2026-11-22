import express from 'express';
import { habitStore } from '../services/storeService.js';
import { requireAuth } from '../middleware/auth.js';
import { invalidateUserCache } from '../services/cacheService.js';

const router = express.Router();
router.use(requireAuth);

// Helper to calculate streaks from completedDates array
const calculateStreaks = (completedDates = []) => {
  if (!Array.isArray(completedDates) || !completedDates.length) return { streak: 0, bestStreak: 0 };

  const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
  const validDates = completedDates.filter((d) => typeof d === 'string' && DATE_REGEX.test(d));
  if (!validDates.length) return { streak: 0, bestStreak: 0 };

  const sorted = Array.from(new Set(validDates)).sort();
  let currentStreak = 0;
  let bestStreak = 0;
  let running = 0;

  // Compute best streak
  for (let i = 0; i < sorted.length; i++) {
    if (i === 0) {
      running = 1;
    } else {
      const prev = new Date(sorted[i - 1]);
      const curr = new Date(sorted[i]);
      const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        running += 1;
      } else if (diffDays > 1) {
        running = 1;
      }
    }
    if (running > bestStreak) bestStreak = running;
  }

  // Compute current streak ending either today or yesterday
  const todayStr = new Date().toISOString().slice(0, 10);
  const yesterdayStr = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const hasToday = sorted.includes(todayStr);
  const hasYesterday = sorted.includes(yesterdayStr);

  if (!hasToday && !hasYesterday) {
    currentStreak = 0;
  } else {
    // Count backwards
    let checkDate = new Date(hasToday ? todayStr : yesterdayStr);
    while (true) {
      const dateStr = checkDate.toISOString().slice(0, 10);
      if (sorted.includes(dateStr)) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
  }

  return { streak: currentStreak, bestStreak: Math.max(bestStreak, currentStreak) };
};

// GET /api/habits
router.get('/', async (req, res) => {
  try {
    const habits = await habitStore.find({ userId: req.userId });
    return res.json({ success: true, count: habits.length, data: habits });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/habits
router.post('/', async (req, res) => {
  try {
    const { name, description, frequency, targetDaysPerWeek, color, icon, category } = req.body;
    if (!name) {
      return res.status(400).json({ success: false, message: 'Habit name is required' });
    }

    const habit = await habitStore.create({
      userId: req.userId,
      name: name.trim(),
      description: description || '',
      frequency: frequency || 'daily',
      targetDaysPerWeek: Number(targetDaysPerWeek) || 7,
      color: color || '#10b981',
      icon: icon || 'check-circle',
      completedDates: [],
      streak: 0,
      bestStreak: 0,
      category: category || 'Personal',
    });

    await invalidateUserCache(req.userId);
    return res.status(201).json({ success: true, data: habit });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/habits/:id/toggle-date - toggle completed date
router.patch('/:id/toggle-date', async (req, res) => {
  try {
    const { date } = req.body;
    const targetDate = date || new Date().toISOString().slice(0, 10);

    const habit = await habitStore.findById(req.params.id);
    if (!habit || habit.userId.toString() !== req.userId) {
      return res.status(404).json({ success: false, message: 'Habit not found' });
    }

    let dates = habit.completedDates || [];
    if (dates.includes(targetDate)) {
      dates = dates.filter((d) => d !== targetDate);
    } else {
      dates = [...dates, targetDate];
    }

    const { streak, bestStreak } = calculateStreaks(dates);
    const updated = await habitStore.findByIdAndUpdate(
      req.params.id,
      {
        completedDates: dates,
        streak,
        bestStreak: Math.max(habit.bestStreak || 0, bestStreak),
      },
      { new: true }
    );

    await invalidateUserCache(req.userId);
    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/habits/:id - update habit properties
router.put('/:id', async (req, res) => {
  try {
    const habit = await habitStore.findById(req.params.id);
    if (!habit || habit.userId.toString() !== req.userId) {
      return res.status(404).json({ success: false, message: 'Habit not found' });
    }

    const { name, description, frequency, targetDaysPerWeek, color, icon, category } = req.body;
    const updates = {};
    if (name) updates.name = name.trim();
    if (description !== undefined) updates.description = description.trim();
    if (frequency) updates.frequency = frequency;
    if (targetDaysPerWeek !== undefined) updates.targetDaysPerWeek = Number(targetDaysPerWeek);
    if (color) updates.color = color;
    if (icon) updates.icon = icon;
    if (category) updates.category = category;

    const updated = await habitStore.findByIdAndUpdate(req.params.id, updates, { new: true });
    await invalidateUserCache(req.userId);
    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/habits/:id
router.delete('/:id', async (req, res) => {
  try {
    const habit = await habitStore.findById(req.params.id);
    if (!habit || habit.userId.toString() !== req.userId) {
      return res.status(404).json({ success: false, message: 'Habit not found' });
    }

    await habitStore.findByIdAndDelete(req.params.id);
    await invalidateUserCache(req.userId);
    return res.json({ success: true, message: 'Habit deleted' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
