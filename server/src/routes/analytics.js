import express from 'express';
import {
  todoStore,
  habitStore,
  focusStore,
  reminderStore,
  alarmStore,
  noteStore,
} from '../services/storeService.js';
import { requireAuth } from '../middleware/auth.js';
import { cacheRoute } from '../services/cacheService.js';

const router = express.Router();
router.use(requireAuth);

// GET /api/analytics/overview - Cached for 45 seconds with targeted projection
router.get('/overview', cacheRoute(45), async (req, res) => {
  try {
    const userId = req.userId;

    // Lean, projected query fetching only calculation fields (90% lighter)
    const [todos, habits, focusSessions, reminders, alarms, notes] = await Promise.all([
      todoStore.find({ userId }, 'completed priority completedAt'),
      habitStore.find({ userId }, 'completedDates streak bestStreak'),
      focusStore.find({ userId }, 'type durationMinutes createdAt'),
      reminderStore.find({ userId }, 'isCompleted'),
      alarmStore.find({ userId }, 'isEnabled'),
      noteStore.find({ userId }, '_id'),
    ]);

    // 1. Todo Stats
    const totalTodos = todos.length;
    const completedTodos = todos.filter((t) => t.completed).length;
    const pendingTodos = totalTodos - completedTodos;
    const todoCompletionRate = totalTodos > 0 ? Math.round((completedTodos / totalTodos) * 100) : 0;

    const priorityBreakdown = {
      urgent: todos.filter((t) => t.priority === 'urgent').length,
      high: todos.filter((t) => t.priority === 'high').length,
      medium: todos.filter((t) => t.priority === 'medium').length,
      low: todos.filter((t) => t.priority === 'low').length,
    };

    // 2. Habit Stats
    const todayStr = new Date().toISOString().slice(0, 10);
    const totalHabits = habits.length;
    const completedHabitsToday = habits.filter((h) =>
      (h.completedDates || []).includes(todayStr)
    ).length;
    const habitCompletionTodayRate =
      totalHabits > 0 ? Math.round((completedHabitsToday / totalHabits) * 100) : 0;
    const longestStreak = habits.reduce((max, h) => Math.max(max, h.bestStreak || 0), 0);
    const currentActiveStreak = habits.reduce((max, h) => Math.max(max, h.streak || 0), 0);

    // 3. Focus Stats
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const todayFocus = focusSessions.filter(
      (s) => new Date(s.createdAt) >= startOfToday && s.type === 'work'
    );
    const todayFocusMinutes = todayFocus.reduce((sum, s) => sum + (s.durationMinutes || 0), 0);

    const weekFocus = focusSessions.filter(
      (s) => new Date(s.createdAt) >= sevenDaysAgo && s.type === 'work'
    );
    const weekFocusMinutes = weekFocus.reduce((sum, s) => sum + (s.durationMinutes || 0), 0);

    // 7-Day Trend
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const dStr = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });

      // Focus for day
      const dayFocus = focusSessions
        .filter((s) => s.type === 'work' && new Date(s.createdAt).toISOString().slice(0, 10) === dStr)
        .reduce((sum, s) => sum + (s.durationMinutes || 0), 0);

      // Habits done that day
      const dayHabits = habits.filter((h) => (h.completedDates || []).includes(dStr)).length;

      // Todos completed that day
      const dayTodos = todos.filter(
        (t) => t.completedAt && new Date(t.completedAt).toISOString().slice(0, 10) === dStr
      ).length;

      last7Days.push({
        date: dStr,
        day: label,
        focusMinutes: dayFocus,
        habitsCompleted: dayHabits,
        todosCompleted: dayTodos,
        score: Math.min(100, Math.round(dayFocus * 0.8 + dayHabits * 15 + dayTodos * 10)),
      });
    }

    // Productivity Score (0 - 100)
    let score = Math.round(
      todoCompletionRate * 0.35 +
      habitCompletionTodayRate * 0.35 +
      Math.min(30, (todayFocusMinutes / 120) * 30)
    );
    if (score > 100) score = 100;
    if (totalTodos === 0 && totalHabits === 0 && todayFocusMinutes === 0) score = 50;

    return res.json({
      success: true,
      data: {
        score,
        todos: {
          total: totalTodos,
          completed: completedTodos,
          pending: pendingTodos,
          completionRate: todoCompletionRate,
          priorityBreakdown,
        },
        habits: {
          total: totalHabits,
          completedToday: completedHabitsToday,
          completionTodayRate: habitCompletionTodayRate,
          longestStreak,
          currentActiveStreak,
        },
        focus: {
          todayMinutes: todayFocusMinutes,
          weekMinutes: weekFocusMinutes,
          totalSessions: focusSessions.length,
        },
        counts: {
          notes: notes.length,
          reminders: reminders.filter((r) => !r.isCompleted).length,
          alarms: alarms.filter((a) => a.isEnabled).length,
        },
        trends: last7Days,
      },
    });
  } catch (error) {
    console.error('Analytics error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
