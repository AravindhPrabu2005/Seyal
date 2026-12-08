import { z } from 'zod';
import { extractAuthenticatedUser } from '../auth/tokenValidation.js';
import {
  formatConfirmationRequired,
  formatToolSuccess,
  NotFoundError,
  ValidationError,
  withToolErrorHandling,
} from '../utils/errors.js';
import { assertValidId, parseValidDate, sanitizeReminder, toDateKey } from '../utils/validation.js';

/**
 * Register Seyal Reminder tools.
 * @param {import('@modelcontextprotocol/sdk/server/mcp.js').McpServer} server
 * @param {import('../services/seyalApiClient.js').SeyalApiClient} apiClient
 */
export function registerReminderTools(server, apiClient) {
  server.registerTool(
    'list_reminders',
    {
      title: 'List Seyal Reminders',
      description:
        'Retrieve the authenticated user\'s reminders, optionally filtered by status (upcoming, pending, overdue, completed, all), date, date range, or priority.',
      inputSchema: {
        status: z.enum(['upcoming', 'pending', 'overdue', 'completed', 'all']).optional().describe('Filter status (default upcoming)'),
        date: z.string().optional().describe('Filter reminders scheduled on a specific date (YYYY-MM-DD)'),
        startDate: z.string().optional().describe('Filter reminders scheduled on or after this ISO date/datetime'),
        endDate: z.string().optional().describe('Filter reminders scheduled on or before this ISO date/datetime'),
        priority: z.enum(['low', 'medium', 'high']).optional().describe('Filter by priority'),
        limit: z.number().int().min(1).max(100).optional().describe('Maximum reminders to return (default 50)'),
      },
      annotations: { readOnlyHint: true },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:read');
      const res = await apiClient.request('GET', '/reminders', auth);
      let reminders = (Array.isArray(res?.data) ? res.data : []).map(sanitizeReminder);

      const now = new Date();
      const statusFilter = args.status || 'upcoming';
      const dateKey = args.date ? toDateKey(parseValidDate(args.date, 'date')) : null;
      const startObj = args.startDate ? parseValidDate(args.startDate, 'startDate') : null;
      let endObj = args.endDate ? parseValidDate(args.endDate, 'endDate') : null;
      if (endObj && /^\d{4}-\d{2}-\d{2}$/.test(args.endDate.trim())) {
        endObj = new Date(`${args.endDate.trim()}T23:59:59.999Z`);
      }

      reminders = reminders.filter((r) => {
        const dt = r.scheduledTime ? new Date(r.scheduledTime) : null;
        if (statusFilter === 'upcoming' && (r.isCompleted || !dt || dt < now)) return false;
        if (statusFilter === 'pending' && r.isCompleted) return false;
        if (statusFilter === 'overdue' && (r.isCompleted || !dt || dt >= now)) return false;
        if (statusFilter === 'completed' && !r.isCompleted) return false;

        if (args.priority && r.priority !== args.priority) return false;
        if (dateKey && toDateKey(r.scheduledTime) !== dateKey) return false;
        if (startObj && (!dt || dt < startObj)) return false;
        if (endObj && (!dt || dt > endObj)) return false;

        return true;
      });

      reminders.sort((a, b) => new Date(a.scheduledTime || 0) - new Date(b.scheduledTime || 0));
      const limit = args.limit || 50;
      const sliced = reminders.slice(0, limit);

      return formatToolSuccess(
        `Found ${reminders.length} reminder(s)${sliced.length < reminders.length ? ` (showing ${sliced.length})` : ''}.`,
        { totalMatched: reminders.length, returnedCount: sliced.length, reminders: sliced }
      );
    })
  );

  server.registerTool(
    'create_reminder',
    {
      title: 'Create Seyal Reminder',
      description: 'Create a new reminder with a title, optional description, and scheduled ISO 8601 time.',
      inputSchema: {
        title: z.string().trim().min(1).max(200).describe('Reminder title'),
        description: z.string().max(2000).optional().describe('Optional reminder notes/description'),
        scheduledTime: z.string().describe('Scheduled date and time in ISO 8601 format (e.g. 2026-12-09T10:00:00Z)'),
        priority: z.enum(['low', 'medium', 'high']).optional().describe('Priority (default medium)'),
        category: z.string().max(60).optional().describe('Category (default General)'),
        recurring: z.enum(['none', 'daily', 'weekly', 'monthly']).optional().describe('Recurrence pattern (default none)'),
      },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      const dt = parseValidDate(args.scheduledTime, 'scheduledTime');

      const res = await apiClient.request('POST', '/reminders', auth, {
        body: {
          title: args.title,
          notes: args.description || '',
          datetime: dt.toISOString(),
          priority: args.priority || 'medium',
          category: args.category || 'General',
          recurring: args.recurring || 'none',
        },
      });

      const reminder = sanitizeReminder(res.data);
      return formatToolSuccess(
        `Created reminder "${reminder.title}" for ${reminder.scheduledTime} (ID: ${reminder.id}).`,
        { reminder }
      );
    })
  );

  server.registerTool(
    'update_reminder',
    {
      title: 'Update Seyal Reminder',
      description: 'Update an existing reminder\'s title, description, scheduled time, priority, recurrence, or completion status.',
      inputSchema: {
        reminderId: z.string().describe('ID of the reminder to update'),
        title: z.string().trim().min(1).max(200).optional().describe('Updated title'),
        description: z.string().max(2000).optional().describe('Updated description'),
        scheduledTime: z.string().optional().describe('Updated scheduled time (ISO 8601)'),
        priority: z.enum(['low', 'medium', 'high']).optional().describe('Updated priority'),
        category: z.string().max(60).optional().describe('Updated category'),
        recurring: z.enum(['none', 'daily', 'weekly', 'monthly']).optional().describe('Updated recurrence'),
        isCompleted: z.boolean().optional().describe('Mark reminder completed or pending'),
      },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      const reminderId = assertValidId(args.reminderId, 'reminderId');

      const body = {};
      if (args.title !== undefined) body.title = args.title;
      if (args.description !== undefined) body.notes = args.description;
      if (args.scheduledTime !== undefined) body.datetime = parseValidDate(args.scheduledTime, 'scheduledTime').toISOString();
      if (args.priority !== undefined) body.priority = args.priority;
      if (args.category !== undefined) body.category = args.category;
      if (args.recurring !== undefined) body.recurring = args.recurring;
      if (args.isCompleted !== undefined) body.isCompleted = args.isCompleted;

      if (Object.keys(body).length === 0) {
        throw new ValidationError('Provide at least one field to update.');
      }

      const res = await apiClient.request('PUT', `/reminders/${encodeURIComponent(reminderId)}`, auth, { body });
      const reminder = sanitizeReminder(res.data);
      return formatToolSuccess(`Updated reminder "${reminder.title}" (ID: ${reminder.id}).`, { reminder });
    })
  );

  server.registerTool(
    'delete_reminder',
    {
      title: 'Delete Seyal Reminder',
      description: 'Permanently delete a reminder. Requires confirm: true.',
      inputSchema: {
        reminderId: z.string().describe('ID of the reminder to delete'),
        confirm: z.boolean().optional().describe('Must be true to confirm deletion'),
      },
      annotations: { destructiveHint: true },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      const reminderId = assertValidId(args.reminderId, 'reminderId');

      const listRes = await apiClient.request('GET', '/reminders', auth);
      const target = (listRes?.data || []).find((r) => String(r._id || r.id) === reminderId);
      if (!target) {
        throw new NotFoundError('Reminder not found.');
      }

      if (args.confirm !== true) {
        return formatConfirmationRequired('permanently deleting this reminder', {
          id: reminderId,
          title: target.title,
          scheduledTime: target.datetime,
        });
      }

      await apiClient.request('DELETE', `/reminders/${encodeURIComponent(reminderId)}`, auth);
      return formatToolSuccess(`Deleted reminder "${target.title}" (ID: ${reminderId}).`, { deletedId: reminderId });
    })
  );
}
