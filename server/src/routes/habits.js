import express from 'express';
import { habitStore } from '../services/storeService.js';
import { requireAuth } from '../middleware/auth.js';
import { invalidateUserCache } from '../services/cacheService.js';

const router = express.Router();
router.use(requireAuth);

// Helper to calculate streaks from completedDates array
const calculateStreaks = (completedDates = [], frequency = 'daily', customDays = [0, 1, 2, 3, 4, 5, 6]) => {
  if (!Array.isArray(completedDates) || !completedDates.length) return { streak: 0, bestStreak: 0 };

  if (frequency === 'monthly') {
    const months = Array.from(new Set(completedDates.map((d) => d.slice(0, 7)).filter((m) => /^\d{4}-\d{2}$/.test(m)))).sort();
    if (!months.length) return { streak: 0, bestStreak: 0 };

    let currentStreak = 0;
    let bestStreak = 1;
    let running = 1;

    for (let i = 1; i < months.length; i++) {
      const [py, pm] = months[i - 1].split('-').map(Number);
      const [cy, cm] = months[i].split('-').map(Number);
      const diffMonths = (cy - py) * 12 + (cm - pm);
      if (diffMonths === 1) {
        running += 1;
      } else {
        running = 1;
      }
      if (running > bestStreak) bestStreak = running;
    }

    const now = new Date();
    const thisMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthStr = `${prevMonth.getFullYear()}-${String(prevMonth.getMonth() + 1).padStart(2, '0')}`;

    if (months.includes(thisMonthStr) || months.includes(prevMonthStr)) {
      let check = new Date(now.getFullYear(), now.getMonth() - (months.includes(thisMonthStr) ? 0 : 1), 1);
      while (true) {
        const mStr = `${check.getFullYear()}-${String(check.getMonth() + 1).padStart(2, '0')}`;
        if (months.includes(mStr)) {
          currentStreak++;
          check.setMonth(check.getMonth() - 1);
        } else {
          break;
        }
      }
    }
    return { streak: currentStreak, bestStreak: Math.max(bestStreak, currentStreak) };
  }

  // Daily & Custom Days
  const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
  const validDates = completedDates.filter((d) => typeof d === 'string' && DATE_REGEX.test(d));
  if (!validDates.length) {
    // If weekly keys like YYYY-Www:
    const weekKeys = completedDates.filter((d) => typeof d === 'string' && /^\d{4}-W\d{2}$/.test(d));
    if (weekKeys.length) {
      const sortedWeeks = Array.from(new Set(weekKeys)).sort();
      return { streak: sortedWeeks.length, bestStreak: sortedWeeks.length };
    }
    return { streak: 0, bestStreak: 0 };
  }

  const sorted = Array.from(new Set(validDates)).sort();
  let currentStreak = 0;
  let bestStreak = 0;
  let running = 0;

  const scheduledDays = Array.isArray(customDays) && customDays.length ? customDays : [0, 1, 2, 3, 4, 5, 6];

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
        let onlyNonScheduled = true;
        const temp = new Date(prev);
        temp.setDate(temp.getDate() + 1);
        while (temp < curr) {
          if (scheduledDays.includes(temp.getDay())) {
            onlyNonScheduled = false;
            break;
          }
          temp.setDate(temp.getDate() + 1);
        }
        if (onlyNonScheduled) {
          running += 1;
        } else {
          running = 1;
        }
      }
    }
    if (running > bestStreak) bestStreak = running;
  }

  const today = new Date();
  let lastScheduled = new Date(today);
  while (!scheduledDays.includes(lastScheduled.getDay())) {
    lastScheduled.setDate(lastScheduled.getDate() - 1);
  }

  const todayStr = today.toISOString().slice(0, 10);
  const isTodayDone = sorted.includes(todayStr);

  let checkDate = new Date(lastScheduled);
  if (!isTodayDone) {
    checkDate.setDate(checkDate.getDate() - 1);
    while (!scheduledDays.includes(checkDate.getDay())) {
      checkDate.setDate(checkDate.getDate() - 1);
    }
  }

  while (true) {
    const dStr = checkDate.toISOString().slice(0, 10);
    if (sorted.includes(dStr)) {
      currentStreak++;
      checkDate.setDate(checkDate.getDate() - 1);
      while (!scheduledDays.includes(checkDate.getDay())) {
        checkDate.setDate(checkDate.getDate() - 1);
      }
    } else {
      break;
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
    const { name, description, frequency, customDays, targetDaysPerWeek, color, icon, category } = req.body;
    if (!name) {
      return res.status(400).json({ success: false, message: 'Habit name is required' });
    }

    const validCustomDays = Array.isArray(customDays) && customDays.length
      ? customDays.map(Number).filter((d) => d >= 0 && d <= 6)
      : [0, 1, 2, 3, 4, 5, 6];

    const habit = await habitStore.create({
      userId: req.userId,
      name: name.trim(),
      description: description || '',
      frequency: frequency || 'daily',
      customDays: validCustomDays,
      targetDaysPerWeek: Number(targetDaysPerWeek) || validCustomDays.length,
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

    const { streak, bestStreak } = calculateStreaks(dates, habit.frequency, habit.customDays);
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

    const { name, description, frequency, customDays, targetDaysPerWeek, color, icon, category } = req.body;
    const updates = {};
    if (name) updates.name = name.trim();
    if (description !== undefined) updates.description = description.trim();
    if (frequency) updates.frequency = frequency;
    if (Array.isArray(customDays)) updates.customDays = customDays.map(Number).filter((d) => d >= 0 && d <= 6);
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
