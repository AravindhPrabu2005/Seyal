import { z } from 'zod';
import { extractAuthenticatedUser } from '../auth/tokenValidation.js';
import { formatToolSuccess, NotFoundError, ValidationError, withToolErrorHandling } from '../utils/errors.js';
import { assertValidId, parseValidDate, sanitizeFocusSession } from '../utils/validation.js';

/**
 * Compute accurate focus statistics from real FocusSession records.
 * @param {any[]} rawSessions
 * @param {number} days
 */
export function computeFocusStatistics(rawSessions, days = 7) {
  const sessions = Array.isArray(rawSessions) ? rawSessions : [];
  const completedSessions = sessions.filter((s) => s.completed !== false);
  const activeSessions = sessions.filter((s) => s.completed === false);

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const periodStart = new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000);
  periodStart.setUTCHours(0, 0, 0, 0);

  let totalMinutesAllTime = 0;
  let totalWorkMinutesAllTime = 0;
  let todayWorkMinutes = 0;
  let periodWorkMinutes = 0;
  let periodSessionsCount = 0;
  const byTag = {};
  const dailyMap = new Map();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, { date: key, workMinutes: 0, sessions: 0 });
  }

  for (const s of completedSessions) {
    const mins = Number(s.durationMinutes) || 0;
    const type = s.type || 'work';
    const ts = new Date(s.endedAt || s.startedAt || s.createdAt || now);
    const dateKey = Number.isNaN(ts.getTime()) ? todayStr : ts.toISOString().slice(0, 10);

    totalMinutesAllTime += mins;
    if (type === 'work') {
      totalWorkMinutesAllTime += mins;
      if (dateKey === todayStr) todayWorkMinutes += mins;
      if (ts >= periodStart) {
        periodWorkMinutes += mins;
        periodSessionsCount += 1;
        const tag = s.tag || 'General';
        byTag[tag] = (byTag[tag] || 0) + mins;
      }
      if (dailyMap.has(dateKey)) {
        const entry = dailyMap.get(dateKey);
        entry.workMinutes += mins;
        entry.sessions += 1;
      }
    }
  }

  const workCompletedCount = completedSessions.filter((s) => (s.type || 'work') === 'work').length;
  const averageWorkSessionMinutes =
    workCompletedCount > 0 ? Math.round(totalWorkMinutesAllTime / workCompletedCount) : 0;

  return {
    totalCompletedSessions: completedSessions.length,
    activeSessionsCount: activeSessions.length,
    totalWorkMinutesAllTime,
    totalWorkHoursAllTime: Number((totalWorkMinutesAllTime / 60).toFixed(2)),
    totalMinutesAllTypes: totalMinutesAllTime,
    todayWorkMinutes,
    periodDays: days,
    periodWorkMinutes,
    periodWorkHours: Number((periodWorkMinutes / 60).toFixed(2)),
    periodWorkSessions: periodSessionsCount,
    averageWorkSessionMinutes,
    byTag,
    dailyBreakdown: Array.from(dailyMap.values()),
  };
}

/**
 * Register Seyal Focus Session tools.
 * @param {import('@modelcontextprotocol/sdk/server/mcp.js').McpServer} server
 * @param {import('../services/seyalApiClient.js').SeyalApiClient} apiClient
 */
export function registerFocusTools(server, apiClient) {
  server.registerTool(
    'start_focus_session',
    {
      title: 'Start Focus Session',
      description: 'Start tracking a new focus or Pomodoro session in Seyal.',
      inputSchema: {
        type: z.enum(['work', 'shortBreak', 'longBreak']).optional().describe('Session type (default work)'),
        plannedDurationMinutes: z.number().int().min(1).max(480).optional().describe('Planned duration in minutes (default 25)'),
        tag: z.string().max(60).optional().describe('Session category/tag (default General)'),
        notes: z.string().max(1000).optional().describe('Optional session notes'),
        taskId: z.string().optional().describe('Optional linked task ID'),
        taskTitle: z.string().max(200).optional().describe('Optional linked task title'),
      },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      if (args.taskId) assertValidId(args.taskId, 'taskId');

      const res = await apiClient.request('POST', '/focus/start', auth, {
        body: {
          type: args.type || 'work',
          plannedDurationMinutes: args.plannedDurationMinutes || 25,
          tag: args.tag || 'General',
          notes: args.notes || '',
          taskId: args.taskId || null,
          taskTitle: args.taskTitle || null,
        },
      });
      const session = sanitizeFocusSession(res.data);
      return formatToolSuccess(
        `Started ${session.type} focus session (ID: ${session.id}, planned: ${session.plannedDurationMinutes || 25} min).`,
        { session }
      );
    })
  );

  server.registerTool(
    'end_focus_session',
    {
      title: 'End Focus Session',
      description:
        'Complete an active focus session and record its focus duration. If sessionId is omitted, ends the most recent active session.',
      inputSchema: {
        sessionId: z.string().optional().describe('ID of the active focus session to end'),
        durationMinutes: z.number().min(1).max(480).optional().describe('Optional explicit duration in minutes'),
        notes: z.string().max(1000).optional().describe('Optional completion notes'),
      },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      let targetId = args.sessionId ? assertValidId(args.sessionId, 'sessionId') : null;

      if (!targetId) {
        const listRes = await apiClient.request('GET', '/focus', auth);
        const sessions = Array.isArray(listRes?.data) ? listRes.data : [];
        const active = sessions.find((s) => s.completed === false);
        if (!active) {
          throw new NotFoundError('No active focus session found to end.');
        }
        targetId = String(active._id || active.id);
      }

      const body = {};
      if (args.durationMinutes !== undefined) body.durationMinutes = args.durationMinutes;
      if (args.notes !== undefined) body.notes = args.notes;

      const res = await apiClient.request('POST', `/focus/${encodeURIComponent(targetId)}/end`, auth, { body });
      const session = sanitizeFocusSession(res.data);
      return formatToolSuccess(
        `Completed focus session (ID: ${session.id}, duration: ${session.durationMinutes} min).`,
        { session }
      );
    })
  );

  server.registerTool(
    'list_focus_sessions',
    {
      title: 'List Focus Sessions',
      description: 'Retrieve the authenticated user\'s focus session history with optional type and date filters.',
      inputSchema: {
        type: z.enum(['all', 'work', 'shortBreak', 'longBreak']).optional().describe('Filter by session type (default all)'),
        startDate: z.string().optional().describe('Filter sessions on or after ISO date/datetime'),
        endDate: z.string().optional().describe('Filter sessions on or before ISO date/datetime'),
        includeActive: z.boolean().optional().describe('Include currently active sessions (default true)'),
        limit: z.number().int().min(1).max(100).optional().describe('Maximum sessions to return (default 25)'),
      },
      annotations: { readOnlyHint: true },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:read');
      const startObj = args.startDate ? parseValidDate(args.startDate, 'startDate') : null;
      let endObj = args.endDate ? parseValidDate(args.endDate, 'endDate') : null;
      if (endObj && /^\d{4}-\d{2}-\d{2}$/.test(args.endDate.trim())) {
        endObj = new Date(`${args.endDate.trim()}T23:59:59.999Z`);
      }
      if (startObj && endObj && endObj < startObj) {
        throw new ValidationError('endDate must be on or after startDate.');
      }

      const res = await apiClient.request('GET', '/focus', auth);
      let sessions = (Array.isArray(res?.data) ? res.data : []).map(sanitizeFocusSession);

      sessions = sessions.filter((s) => {
        if (args.type && args.type !== 'all' && s.type !== args.type) return false;
        if (args.includeActive === false && !s.completed) return false;
        const ts = s.startedAt ? new Date(s.startedAt) : null;
        if (startObj && (!ts || ts < startObj)) return false;
        if (endObj && (!ts || ts > endObj)) return false;
        return true;
      });

      sessions.sort((a, b) => new Date(b.startedAt || 0) - new Date(a.startedAt || 0));
      const limit = args.limit || 25;
      const sliced = sessions.slice(0, limit);

      return formatToolSuccess(
        `Retrieved ${sliced.length} of ${sessions.length} focus session(s).`,
        { totalMatched: sessions.length, returnedCount: sliced.length, sessions: sliced }
      );
    })
  );

  server.registerTool(
    'get_focus_statistics',
    {
      title: 'Get Focus Statistics',
      description: 'Calculate total focus duration, today\'s focus minutes, and daily/weekly focus statistics.',
      inputSchema: {
        days: z.number().int().min(1).max(90).optional().describe('Window in days (default 7)'),
      },
      annotations: { readOnlyHint: true },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:read');
      const days = args.days || 7;
      const res = await apiClient.request('GET', '/focus', auth);
      const stats = computeFocusStatistics(res?.data || [], days);

      return formatToolSuccess(
        `Focus stats: ${stats.todayWorkMinutes} min today, ${stats.periodWorkMinutes} min (${stats.periodWorkHours} hrs) over the last ${days} days.`,
        stats
      );
    })
  );
}
