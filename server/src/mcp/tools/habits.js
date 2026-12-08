import { z } from 'zod';
import { extractAuthenticatedUser } from '../auth/tokenValidation.js';
import { formatToolSuccess, NotFoundError, ValidationError, withToolErrorHandling } from '../utils/errors.js';
import { assertValidId, parseValidDate, sanitizeHabit, toDateKey } from '../utils/validation.js';

/**
 * Calculate accurate habit completion statistics for a window of days.
 * @param {any[]} rawHabits
 * @param {number} days
 */
export function computeHabitStatistics(rawHabits, days = 7) {
  const habits = Array.isArray(rawHabits) ? rawHabits : [];
  const todayStr = new Date().toISOString().slice(0, 10);

  const dateKeys = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    dateKeys.push({ key: d.toISOString().slice(0, 10), dayOfWeek: d.getUTCDay() });
  }

  let completedToday = 0;
  let longestBestStreak = 0;
  let highestCurrentStreak = 0;
  let totalScheduledSlots = 0;
  let totalCompletedSlots = 0;

  const perHabit = habits.map((h) => {
    const completedDates = Array.isArray(h.completedDates) ? h.completedDates : [];
    const isDoneToday = completedDates.includes(todayStr);
    if (isDoneToday) completedToday += 1;

    const streak = Number(h.streak) || 0;
    const bestStreak = Number(h.bestStreak) || 0;
    if (streak > highestCurrentStreak) highestCurrentStreak = streak;
    if (bestStreak > longestBestStreak) longestBestStreak = bestStreak;

    const scheduledDays =
      Array.isArray(h.customDays) && h.customDays.length > 0 ? h.customDays : [0, 1, 2, 3, 4, 5, 6];

    let expectedInPeriod = 0;
    let doneInPeriod = 0;
    for (const d of dateKeys) {
      const isScheduled =
        h.frequency === 'daily' || h.frequency === 'custom'
          ? scheduledDays.includes(d.dayOfWeek)
          : true;
      if (isScheduled) {
        expectedInPeriod += 1;
        if (completedDates.includes(d.key)) {
          doneInPeriod += 1;
        }
      }
    }

    if (h.frequency === 'weekly') {
      expectedInPeriod = Math.max(1, Math.round((days / 7) * (h.targetDaysPerWeek || 1)));
      doneInPeriod = dateKeys.filter((d) => completedDates.includes(d.key)).length;
    } else if (h.frequency === 'monthly') {
      expectedInPeriod = Math.max(1, Math.ceil(days / 30));
      doneInPeriod = dateKeys.filter((d) => completedDates.includes(d.key)).length;
    }

    totalScheduledSlots += expectedInPeriod;
    totalCompletedSlots += Math.min(doneInPeriod, expectedInPeriod);

    const periodRate =
      expectedInPeriod > 0 ? Math.min(100, Math.round((doneInPeriod / expectedInPeriod) * 100)) : 0;

    return {
      id: String(h._id || h.id),
      name: h.name,
      category: h.category || 'Health',
      frequency: h.frequency || 'daily',
      streak,
      bestStreak,
      completedToday: isDoneToday,
      completionsInPeriod: doneInPeriod,
      expectedInPeriod,
      periodCompletionRatePercent: periodRate,
    };
  });

  const totalHabits = habits.length;
  const todayCompletionRatePercent =
    totalHabits > 0 ? Math.round((completedToday / totalHabits) * 100) : 0;
  const periodCompletionRatePercent =
    totalScheduledSlots > 0 ? Math.min(100, Math.round((totalCompletedSlots / totalScheduledSlots) * 100)) : 0;

  return {
    totalHabits,
    completedToday,
    todayCompletionRatePercent,
    periodDays: days,
    periodCompletionRatePercent,
    highestCurrentStreak,
    longestBestStreak,
    habits: perHabit,
  };
}

/**
 * Register Seyal Habit tools.
 * @param {import('@modelcontextprotocol/sdk/server/mcp.js').McpServer} server
 * @param {import('../services/seyalApiClient.js').SeyalApiClient} apiClient
 */
export function registerHabitTools(server, apiClient) {
  server.registerTool(
    'list_habits',
    {
      title: 'List Seyal Habits',
      description:
        'Retrieve the authenticated user\'s habits, current streaks, and completion status for today.',
      inputSchema: {
        category: z.string().optional().describe('Filter by category'),
        frequency: z.enum(['daily', 'custom', 'weekly', 'monthly']).optional().describe('Filter by frequency'),
        completedToday: z.boolean().optional().describe('Filter by whether completed today'),
      },
      annotations: { readOnlyHint: true },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:read');
      const res = await apiClient.request('GET', '/habits', auth);
      let habits = (Array.isArray(res?.data) ? res.data : []).map(sanitizeHabit);

      if (args.category) {
        const cat = args.category.trim().toLowerCase();
        habits = habits.filter((h) => h.category.toLowerCase() === cat);
      }
      if (args.frequency) {
        habits = habits.filter((h) => h.frequency === args.frequency);
      }
      if (args.completedToday !== undefined) {
        habits = habits.filter((h) => h.completedToday === args.completedToday);
      }

      return formatToolSuccess(`Retrieved ${habits.length} habit(s).`, {
        count: habits.length,
        habits,
      });
    })
  );

  server.registerTool(
    'create_habit',
    {
      title: 'Create Seyal Habit',
      description: 'Create a new recurring habit for the authenticated user.',
      inputSchema: {
        name: z.string().trim().min(1).max(120).describe('Habit name'),
        description: z.string().max(1000).optional().describe('Habit description'),
        frequency: z.enum(['daily', 'custom', 'weekly', 'monthly']).optional().describe('Frequency (default daily)'),
        customDays: z
          .array(z.number().int().min(0).max(6))
          .optional()
          .describe('Days of week (0=Sunday .. 6=Saturday)'),
        targetDaysPerWeek: z.number().int().min(1).max(7).optional().describe('Target completions per week'),
        category: z.string().max(60).optional().describe('Habit category (default Personal)'),
      },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      const res = await apiClient.request('POST', '/habits', auth, {
        body: {
          name: args.name,
          description: args.description || '',
          frequency: args.frequency || 'daily',
          customDays: args.customDays,
          targetDaysPerWeek: args.targetDaysPerWeek,
          category: args.category || 'Personal',
        },
      });
      const habit = sanitizeHabit(res.data);
      return formatToolSuccess(`Created habit "${habit.name}" (ID: ${habit.id}).`, { habit });
    })
  );

  server.registerTool(
    'update_habit',
    {
      title: 'Update Seyal Habit',
      description: 'Update an existing habit\'s name, description, frequency, schedule days, or category.',
      inputSchema: {
        habitId: z.string().describe('ID of the habit to update'),
        name: z.string().trim().min(1).max(120).optional().describe('Updated habit name'),
        description: z.string().max(1000).optional().describe('Updated description'),
        frequency: z.enum(['daily', 'custom', 'weekly', 'monthly']).optional().describe('Updated frequency'),
        customDays: z.array(z.number().int().min(0).max(6)).optional().describe('Updated days of week (0-6)'),
        targetDaysPerWeek: z.number().int().min(1).max(7).optional().describe('Updated target days per week'),
        category: z.string().max(60).optional().describe('Updated category'),
      },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      const habitId = assertValidId(args.habitId, 'habitId');

      const body = {};
      if (args.name !== undefined) body.name = args.name;
      if (args.description !== undefined) body.description = args.description;
      if (args.frequency !== undefined) body.frequency = args.frequency;
      if (args.customDays !== undefined) body.customDays = args.customDays;
      if (args.targetDaysPerWeek !== undefined) body.targetDaysPerWeek = args.targetDaysPerWeek;
      if (args.category !== undefined) body.category = args.category;

      if (Object.keys(body).length === 0) {
        throw new ValidationError('Provide at least one field to update.');
      }

      const res = await apiClient.request('PUT', `/habits/${encodeURIComponent(habitId)}`, auth, { body });
      const habit = sanitizeHabit(res.data);
      return formatToolSuccess(`Updated habit "${habit.name}" (ID: ${habit.id}).`, { habit });
    })
  );

  server.registerTool(
    'toggle_habit_completion',
    {
      title: 'Toggle Habit Completion',
      description:
        'Mark a habit as completed or incomplete for a specific date (YYYY-MM-DD, defaults to today). If "completed" is specified, behaves idempotently.',
      inputSchema: {
        habitId: z.string().describe('ID of the habit'),
        date: z.string().optional().describe('Target date in YYYY-MM-DD format (defaults to today)'),
        completed: z.boolean().optional().describe('Optional explicit desired completion state for that date'),
      },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      const habitId = assertValidId(args.habitId, 'habitId');
      const targetDate = args.date
        ? toDateKey(parseValidDate(args.date, 'date'))
        : new Date().toISOString().slice(0, 10);

      if (args.completed !== undefined) {
        const listRes = await apiClient.request('GET', '/habits', auth);
        const existing = (listRes?.data || []).find((h) => String(h._id || h.id) === habitId);
        if (!existing) {
          throw new NotFoundError('Habit not found.');
        }
        const alreadyDone = Array.isArray(existing.completedDates) && existing.completedDates.includes(targetDate);
        if (alreadyDone === args.completed) {
          const habit = sanitizeHabit(existing);
          return formatToolSuccess(
            `Habit "${habit.name}" is already marked ${args.completed ? 'completed' : 'incomplete'} for ${targetDate}.`,
            { date: targetDate, completed: args.completed, habit }
          );
        }
      }

      const res = await apiClient.request(
        'PATCH',
        `/habits/${encodeURIComponent(habitId)}/toggle-date`,
        auth,
        { body: { date: targetDate } }
      );
      const habit = sanitizeHabit(res.data);
      const isNowDone = (res.data?.completedDates || []).includes(targetDate);
      return formatToolSuccess(
        `Marked habit "${habit.name}" as ${isNowDone ? 'completed' : 'incomplete'} for ${targetDate} (streak: ${habit.streak}).`,
        { date: targetDate, completed: isNowDone, habit }
      );
    })
  );

  server.registerTool(
    'get_habit_statistics',
    {
      title: 'Get Habit Completion Statistics',
      description:
        'Calculate habit completion rates, active streaks, best streaks, and per-habit consistency over a date window (default 7 days).',
      inputSchema: {
        days: z.number().int().min(1).max(90).optional().describe('Number of days for completion rate calculation (default 7)'),
      },
      annotations: { readOnlyHint: true },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:read');
      const days = args.days || 7;
      const res = await apiClient.request('GET', '/habits', auth);
      const stats = computeHabitStatistics(res?.data || [], days);

      return formatToolSuccess(
        `Habit stats: ${stats.completedToday}/${stats.totalHabits} completed today (${stats.todayCompletionRatePercent}%), ${days}-day completion rate ${stats.periodCompletionRatePercent}%.`,
        stats
      );
    })
  );
}
