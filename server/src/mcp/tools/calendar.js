import { z } from 'zod';
import { extractAuthenticatedUser } from '../auth/tokenValidation.js';
import {
  formatConfirmationRequired,
  formatToolSuccess,
  NotFoundError,
  ValidationError,
  withToolErrorHandling,
} from '../utils/errors.js';
import { assertValidId, parseValidDate, sanitizeEvent } from '../utils/validation.js';

/**
 * Register Seyal Calendar Event tools.
 * @param {import('@modelcontextprotocol/sdk/server/mcp.js').McpServer} server
 * @param {import('../services/seyalApiClient.js').SeyalApiClient} apiClient
 */
export function registerCalendarTools(server, apiClient) {
  server.registerTool(
    'list_calendar_events',
    {
      title: 'List Seyal Calendar Events',
      description:
        'Retrieve the authenticated user\'s calendar events (or authorized team calendar events) within an optional date range.',
      inputSchema: {
        startDate: z.string().optional().describe('Start of date range (YYYY-MM-DD or ISO 8601 datetime)'),
        endDate: z.string().optional().describe('End of date range (YYYY-MM-DD or ISO 8601 datetime)'),
        teamId: z.string().optional().describe('Optional team workspace ID'),
        category: z.string().optional().describe('Filter by event category (e.g. Work, Meeting, Personal)'),
        meetingType: z.enum(['none', 'online', 'offline']).optional().describe('Filter by meeting type'),
        limit: z.number().int().min(1).max(100).optional().describe('Maximum events to return (default 50)'),
      },
      annotations: { readOnlyHint: true },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:read');
      const query = {};
      if (args.teamId) {
        const teamId = assertValidId(args.teamId, 'teamId');
        await apiClient.assertTeamMember(auth, teamId);
        query.teamId = teamId;
      }

      const startObj = args.startDate ? parseValidDate(args.startDate, 'startDate') : null;
      let endObj = args.endDate ? parseValidDate(args.endDate, 'endDate') : null;
      if (endObj && /^\d{4}-\d{2}-\d{2}$/.test(args.endDate.trim())) {
        endObj = new Date(`${args.endDate.trim()}T23:59:59.999Z`);
      }

      if (startObj && endObj && endObj < startObj) {
        throw new ValidationError('endDate must be on or after startDate.');
      }

      const res = await apiClient.request('GET', '/events', auth, { query });
      let events = (Array.isArray(res?.data) ? res.data : []).map(sanitizeEvent);

      events = events.filter((ev) => {
        const evStart = ev.startDate ? new Date(ev.startDate) : null;
        const evEnd = ev.endDate ? new Date(ev.endDate) : evStart;

        if (startObj && (!evEnd || evEnd < startObj)) return false;
        if (endObj && (!evStart || evStart > endObj)) return false;
        if (args.category && ev.category.toLowerCase() !== args.category.trim().toLowerCase()) return false;
        if (args.meetingType && ev.meetingType !== args.meetingType) return false;
        return true;
      });

      events.sort((a, b) => new Date(a.startDate || 0) - new Date(b.startDate || 0));
      const limit = args.limit || 50;
      const sliced = events.slice(0, limit);

      return formatToolSuccess(
        `Found ${events.length} calendar event(s)${sliced.length < events.length ? ` (showing ${sliced.length})` : ''}.`,
        { totalMatched: events.length, returnedCount: sliced.length, events: sliced }
      );
    })
  );

  server.registerTool(
    'create_calendar_event',
    {
      title: 'Create Seyal Calendar Event',
      description: 'Create a calendar event in the user\'s personal calendar or an authorized team workspace.',
      inputSchema: {
        title: z.string().trim().min(1).max(200).describe('Event title'),
        description: z.string().max(3000).optional().describe('Event description'),
        startDate: z.string().describe('Start date/time in ISO 8601 format'),
        endDate: z.string().optional().describe('End date/time in ISO 8601 format (defaults to 1 hour after start)'),
        allDay: z.boolean().optional().describe('All-day event flag'),
        category: z.string().max(60).optional().describe('Event category (e.g. Work, Meeting, Personal)'),
        location: z.string().max(200).optional().describe('Physical location or room'),
        meetingType: z.enum(['none', 'online', 'offline']).optional().describe('Meeting type'),
        meetingUrl: z.string().max(500).optional().describe('Video meeting URL'),
        reminderMinutes: z.number().int().min(0).max(10080).optional().describe('Minutes before event to remind'),
        teamId: z.string().optional().describe('Optional team workspace ID'),
      },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      const start = parseValidDate(args.startDate, 'startDate');
      const end = args.endDate ? parseValidDate(args.endDate, 'endDate') : new Date(start.getTime() + 60 * 60 * 1000);
      if (end < start) {
        throw new ValidationError('endDate cannot be earlier than startDate.');
      }

      if (args.teamId) {
        const teamId = assertValidId(args.teamId, 'teamId');
        await apiClient.assertTeamMember(auth, teamId);
      }

      const res = await apiClient.request('POST', '/events', auth, {
        body: {
          title: args.title,
          description: args.description || '',
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          allDay: Boolean(args.allDay),
          category: args.category,
          location: args.location || '',
          meetingType: args.meetingType || 'none',
          meetingUrl: args.meetingUrl || '',
          reminderMinutes: args.reminderMinutes ?? 15,
          ...(args.teamId ? { teamId: args.teamId } : {}),
        },
      });

      const event = sanitizeEvent(res.data);
      return formatToolSuccess(
        `Created calendar event "${event.title}" (${event.startDate} to ${event.endDate}, ID: ${event.id}).`,
        { event }
      );
    })
  );

  server.registerTool(
    'update_calendar_event',
    {
      title: 'Update Seyal Calendar Event',
      description: 'Update an existing calendar event owned by the authenticated user.',
      inputSchema: {
        eventId: z.string().describe('ID of the calendar event to update'),
        title: z.string().trim().min(1).max(200).optional().describe('Updated event title'),
        description: z.string().max(3000).optional().describe('Updated description'),
        startDate: z.string().optional().describe('Updated start date/time (ISO 8601)'),
        endDate: z.string().optional().describe('Updated end date/time (ISO 8601)'),
        allDay: z.boolean().optional().describe('All-day flag'),
        category: z.string().max(60).optional().describe('Updated category'),
        location: z.string().max(200).optional().describe('Updated location'),
        meetingType: z.enum(['none', 'online', 'offline']).optional().describe('Updated meeting type'),
        meetingUrl: z.string().max(500).optional().describe('Updated meeting URL'),
        reminderMinutes: z.number().int().min(0).max(10080).optional().describe('Updated reminder minutes'),
      },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      const eventId = assertValidId(args.eventId, 'eventId');

      const body = {};
      if (args.title !== undefined) body.title = args.title;
      if (args.description !== undefined) body.description = args.description;
      if (args.startDate !== undefined) body.startDate = parseValidDate(args.startDate, 'startDate').toISOString();
      if (args.endDate !== undefined) body.endDate = parseValidDate(args.endDate, 'endDate').toISOString();
      if (body.startDate && body.endDate && new Date(body.endDate) < new Date(body.startDate)) {
        throw new ValidationError('endDate cannot be earlier than startDate.');
      }
      if (args.allDay !== undefined) body.allDay = args.allDay;
      if (args.category !== undefined) body.category = args.category;
      if (args.location !== undefined) body.location = args.location;
      if (args.meetingType !== undefined) body.meetingType = args.meetingType;
      if (args.meetingUrl !== undefined) body.meetingUrl = args.meetingUrl;
      if (args.reminderMinutes !== undefined) body.reminderMinutes = args.reminderMinutes;

      if (Object.keys(body).length === 0) {
        throw new ValidationError('Provide at least one field to update.');
      }

      const res = await apiClient.request('PUT', `/events/${encodeURIComponent(eventId)}`, auth, { body });
      const event = sanitizeEvent(res.data);
      return formatToolSuccess(`Updated calendar event "${event.title}" (ID: ${event.id}).`, { event });
    })
  );

  server.registerTool(
    'delete_calendar_event',
    {
      title: 'Delete Seyal Calendar Event',
      description: 'Permanently delete a calendar event owned by the authenticated user. Requires confirm: true.',
      inputSchema: {
        eventId: z.string().describe('ID of the calendar event to delete'),
        confirm: z.boolean().optional().describe('Must be true to confirm deletion'),
      },
      annotations: { destructiveHint: true },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      const eventId = assertValidId(args.eventId, 'eventId');

      const listRes = await apiClient.request('GET', '/events', auth);
      const target = (listRes?.data || []).find((e) => String(e._id || e.id) === eventId);
      if (!target) {
        throw new NotFoundError('Calendar event not found.');
      }

      if (args.confirm !== true) {
        return formatConfirmationRequired('permanently deleting this calendar event', {
          id: eventId,
          title: target.title,
          startDate: target.startDate,
        });
      }

      await apiClient.request('DELETE', `/events/${encodeURIComponent(eventId)}`, auth);
      return formatToolSuccess(`Deleted calendar event "${target.title}" (ID: ${eventId}).`, { deletedId: eventId });
    })
  );
}
