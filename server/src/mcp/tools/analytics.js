import { z } from 'zod';
import { extractAuthenticatedUser } from '../auth/tokenValidation.js';
import { formatToolSuccess, withToolErrorHandling } from '../utils/errors.js';
import { assertValidId } from '../utils/validation.js';
import { computeHabitStatistics } from './habits.js';
import { computeFocusStatistics } from './focus.js';

/**
 * Compute accurate task statistics from real personal and/or team tasks.
 * @param {any[]} personalTodos
 * @param {any[]} teamTasks
 */
function calculateTaskStats(personalTodos = [], teamTasks = []) {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);

  const normalized = [
    ...personalTodos.map((t) => ({
      completed: Boolean(t.completed),
      priority: t.priority || 'medium',
      category: t.category || 'General',
      dueDate: t.dueDate ? new Date(t.dueDate) : null,
    })),
    ...teamTasks.map((t) => ({
      completed: t.status === 'done',
      priority: t.priority || 'medium',
      category: 'Team',
      dueDate: t.deadline ? new Date(t.deadline) : null,
    })),
  ];

  const total = normalized.length;
  const completed = normalized.filter((t) => t.completed).length;
  const pending = total - completed;
  const overdue = normalized.filter(
    (t) => !t.completed && t.dueDate && !Number.isNaN(t.dueDate.getTime()) && t.dueDate < now
  ).length;
  const dueToday = normalized.filter(
    (t) => !t.completed && t.dueDate && !Number.isNaN(t.dueDate.getTime()) && t.dueDate.toISOString().slice(0, 10) === todayStr
  ).length;

  const byPriority = { urgent: 0, high: 0, medium: 0, low: 0 };
  const byCategory = {};
  for (const t of normalized) {
    if (byPriority[t.priority] !== undefined) byPriority[t.priority] += 1;
    byCategory[t.category] = (byCategory[t.category] || 0) + 1;
  }

  return {
    totalTasks: total,
    completedTasks: completed,
    pendingTasks: pending,
    overdueTasks: overdue,
    dueTodayTasks: dueToday,
    completionRatePercent: total > 0 ? Math.round((completed / total) * 100) : 0,
    byPriority,
    byCategory,
  };
}

/**
 * Register Seyal Analytics and Workspace Discovery tools.
 * @param {import('@modelcontextprotocol/sdk/server/mcp.js').McpServer} server
 * @param {import('../services/seyalApiClient.js').SeyalApiClient} apiClient
 */
export function registerAnalyticsTools(server, apiClient) {
  server.registerTool(
    'get_productivity_overview',
    {
      title: 'Get Productivity Overview',
      description:
        'Retrieve the authenticated user\'s overall Seyal productivity score, task summary (including overdue count), habit streaks, focus time, and 7-day trend.',
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    withToolErrorHandling(async (_args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:read');
      const [overviewRes, todosRes] = await Promise.all([
        apiClient.request('GET', '/analytics/overview', auth),
        apiClient.request('GET', '/todos', auth),
      ]);

      const overview = overviewRes?.data || {};
      const todos = Array.isArray(todosRes?.data) ? todosRes.data : [];
      const now = new Date();
      const overdueTasks = todos.filter(
        (t) => !t.completed && t.dueDate && new Date(t.dueDate) < now
      ).length;

      const data = {
        score: overview.score ?? 0,
        todos: {
          ...(overview.todos || {}),
          overdue: overdueTasks,
        },
        habits: overview.habits || {},
        focus: overview.focus || {},
        counts: overview.counts || {},
        trends: overview.trends || [],
      };

      return formatToolSuccess(
        `Productivity score: ${data.score}/100. Tasks: ${data.todos.completed ?? 0}/${data.todos.total ?? 0} completed (${overdueTasks} overdue). Focus: ${data.focus.weekMinutes ?? 0} min this week.`,
        data
      );
    })
  );

  server.registerTool(
    'get_task_statistics',
    {
      title: 'Get Task Statistics',
      description:
        'Calculate accurate task statistics (total, completed, pending, overdue, due today, priority breakdown) for personal tasks and optionally authorized team tasks.',
      inputSchema: {
        includeTeamTasks: z.boolean().optional().describe('Include tasks from all authorized team workspaces (default false)'),
        teamId: z.string().optional().describe('Optional specific team workspace ID'),
      },
      annotations: { readOnlyHint: true },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:read');

      if (args.teamId) {
        const teamId = assertValidId(args.teamId, 'teamId');
        await apiClient.assertTeamMember(auth, teamId);
        const teamTasksRes = await apiClient.request('GET', `/teams/${encodeURIComponent(teamId)}/tasks`, auth);
        const stats = calculateTaskStats([], teamTasksRes?.data || []);
        return formatToolSuccess(
          `Team task stats: ${stats.completedTasks}/${stats.totalTasks} completed, ${stats.pendingTasks} pending, ${stats.overdueTasks} overdue.`,
          { workspace: 'team', teamId, ...stats }
        );
      }

      const personalPromise = apiClient.request('GET', '/todos', auth);
      const teamPromise = args.includeTeamTasks
        ? apiClient.request('GET', '/teams/tasks/all', auth)
        : Promise.resolve({ data: [] });

      const [personalRes, teamRes] = await Promise.all([personalPromise, teamPromise]);
      const stats = calculateTaskStats(personalRes?.data || [], teamRes?.data || []);

      return formatToolSuccess(
        `Task stats: ${stats.completedTasks}/${stats.totalTasks} completed (${stats.completionRatePercent}%), ${stats.pendingTasks} pending, ${stats.overdueTasks} overdue.`,
        { workspace: args.includeTeamTasks ? 'all' : 'personal', ...stats }
      );
    })
  );

  server.registerTool(
    'get_weekly_productivity_report',
    {
      title: 'Get Weekly Productivity Report',
      description:
        'Generate an accurate 7-day productivity report combining tasks completed, overdue tasks, habit completion %, focus minutes, and daily productivity trends.',
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    withToolErrorHandling(async (_args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:read');
      const [overviewRes, todosRes, habitsRes, focusRes, remindersRes, eventsRes] = await Promise.all([
        apiClient.request('GET', '/analytics/overview', auth),
        apiClient.request('GET', '/todos', auth),
        apiClient.request('GET', '/habits', auth),
        apiClient.request('GET', '/focus', auth),
        apiClient.request('GET', '/reminders', auth),
        apiClient.request('GET', '/events', auth),
      ]);

      const overview = overviewRes?.data || {};
      const todos = Array.isArray(todosRes?.data) ? todosRes.data : [];
      const habits = Array.isArray(habitsRes?.data) ? habitsRes.data : [];
      const focusSessions = Array.isArray(focusRes?.data) ? focusRes.data : [];
      const reminders = Array.isArray(remindersRes?.data) ? remindersRes.data : [];
      const events = Array.isArray(eventsRes?.data) ? eventsRes.data : [];

      const now = new Date();
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const nextSevenDays = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      const taskStats = calculateTaskStats(todos, []);
      const completedLast7Days = todos.filter(
        (t) => t.completed && t.completedAt && new Date(t.completedAt) >= sevenDaysAgo
      ).length;

      const habitStats = computeHabitStatistics(habits, 7);
      const focusStats = computeFocusStatistics(focusSessions, 7);

      const upcomingRemindersCount = reminders.filter((r) => {
        if (r.isCompleted || !r.datetime) return false;
        const dt = new Date(r.datetime);
        return dt >= now && dt <= nextSevenDays;
      }).length;

      const upcomingEventsCount = events.filter((e) => {
        if (!e.startDate) return false;
        const dt = new Date(e.startDate);
        return dt >= now && dt <= nextSevenDays;
      }).length;

      const report = {
        period: {
          from: sevenDaysAgo.toISOString().slice(0, 10),
          to: now.toISOString().slice(0, 10),
        },
        productivityScore: overview.score ?? 0,
        tasks: {
          ...taskStats,
          completedThisWeek: completedLast7Days,
        },
        habits: {
          totalHabits: habitStats.totalHabits,
          completedToday: habitStats.completedToday,
          weeklyCompletionRatePercent: habitStats.periodCompletionRatePercent,
          highestCurrentStreak: habitStats.highestCurrentStreak,
        },
        focus: {
          weeklyWorkMinutes: focusStats.periodWorkMinutes,
          weeklyWorkHours: focusStats.periodWorkHours,
          weeklyWorkSessions: focusStats.periodWorkSessions,
          todayWorkMinutes: focusStats.todayWorkMinutes,
        },
        upcomingNext7Days: {
          remindersCount: upcomingRemindersCount,
          calendarEventsCount: upcomingEventsCount,
        },
        dailyTrends: overview.trends || [],
      };

      return formatToolSuccess(
        `Weekly Report (${report.period.from} to ${report.period.to}): ${completedLast7Days} task(s) completed, ${taskStats.pendingTasks} pending (${taskStats.overdueTasks} overdue), ${habitStats.periodCompletionRatePercent}% habit rate, ${focusStats.periodWorkHours}h focus time.`,
        report
      );
    })
  );

  server.registerTool(
    'list_workspaces',
    {
      title: 'List Seyal Workspaces',
      description:
        'List the authenticated user\'s Personal workspace, authorized Team workspaces, and Enterprise organizations.',
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    withToolErrorHandling(async (_args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:read');
      const [meRes, teamsRes, orgsRes] = await Promise.all([
        apiClient.getMe(auth),
        apiClient.listTeams(auth).catch(() => ({ data: [] })),
        apiClient.listOrganizations(auth).catch(() => ({ data: [] })),
      ]);

      const user = meRes?.user || {};
      const teams = (Array.isArray(teamsRes?.data) ? teamsRes.data : []).map((t) => ({
        id: String(t._id || t.id),
        name: t.name,
        description: t.description || '',
        memberCount: Array.isArray(t.members) ? t.members.length : 1,
      }));
      const organizations = (Array.isArray(orgsRes?.data) ? orgsRes.data : []).map((o) => ({
        id: String(o._id || o.id),
        name: o.name,
        teamCount: Array.isArray(o.teams) ? o.teams.length : 0,
      }));

      return formatToolSuccess(
        `User plan: ${user.plan || 'individual'}. Accessible teams: ${teams.length}, organizations: ${organizations.length}.`,
        {
          user: {
            email: user.email,
            name: user.name,
            plan: user.plan || 'individual',
          },
          personalWorkspace: { type: 'personal', name: 'Personal Space' },
          teams,
          organizations,
        }
      );
    })
  );
}
