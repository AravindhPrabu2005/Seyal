import { z } from 'zod';
import { extractAuthenticatedUser } from '../auth/tokenValidation.js';
import {
  formatConfirmationRequired,
  formatToolSuccess,
  NotFoundError,
  ValidationError,
  withToolErrorHandling,
} from '../utils/errors.js';
import {
  assertValidId,
  parseValidDate,
  sanitizePersonalTask,
  sanitizeTeamTask,
  toDateKey,
} from '../utils/validation.js';

/**
 * Register Seyal Task tools (personal todos and authorized team tasks).
 * @param {import('@modelcontextprotocol/sdk/server/mcp.js').McpServer} server
 * @param {import('../services/seyalApiClient.js').SeyalApiClient} apiClient
 */
export function registerTaskTools(server, apiClient) {
  server.registerTool(
    'list_tasks',
    {
      title: 'List Seyal Tasks',
      description:
        'List the authenticated user\'s Seyal tasks. Supports personal tasks, a specific authorized team workspace, or all accessible workspaces, with filtering by status (pending, completed, overdue, etc.), priority, and due date range.',
      inputSchema: {
        workspace: z.enum(['personal', 'team', 'all']).optional().describe('Workspace scope: personal (default), team, or all'),
        teamId: z.string().optional().describe('Optional team workspace ID to filter tasks for a specific team'),
        status: z
          .enum(['all', 'pending', 'completed', 'overdue', 'todo', 'in_progress', 'review', 'done'])
          .optional()
          .describe('Filter by task status'),
        priority: z.enum(['low', 'medium', 'high', 'urgent']).optional().describe('Filter by priority'),
        dueDate: z.string().optional().describe('Filter tasks due on a specific date (YYYY-MM-DD)'),
        startDate: z.string().optional().describe('Filter tasks due on or after this ISO date/datetime'),
        endDate: z.string().optional().describe('Filter tasks due on or before this ISO date/datetime'),
        isMyDay: z.boolean().optional().describe('Filter personal tasks marked for My Day'),
        isImportant: z.boolean().optional().describe('Filter personal tasks marked Important/Starred'),
        limit: z.number().int().min(1).max(100).optional().describe('Maximum number of tasks to return (default 50)'),
      },
      annotations: { readOnlyHint: true },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:read');
      const scope = args.teamId ? 'team' : args.workspace || 'personal';
      const limit = args.limit || 50;

      const dueDateKey = args.dueDate ? toDateKey(parseValidDate(args.dueDate, 'dueDate')) : null;
      const startDateObj = args.startDate ? parseValidDate(args.startDate, 'startDate') : null;
      let endDateObj = args.endDate ? parseValidDate(args.endDate, 'endDate') : null;
      if (endDateObj && /^\d{4}-\d{2}-\d{2}$/.test(args.endDate.trim())) {
        endDateObj = new Date(`${args.endDate.trim()}T23:59:59.999Z`);
      }

      let tasks = [];

      if (scope === 'personal' || scope === 'all') {
        const personalRes = await apiClient.request('GET', '/todos', auth);
        const personalItems = Array.isArray(personalRes?.data) ? personalRes.data : [];
        tasks.push(...personalItems.map(sanitizePersonalTask));
      }

      if (scope === 'team' || scope === 'all') {
        if (args.teamId) {
          const teamId = assertValidId(args.teamId, 'teamId');
          await apiClient.assertTeamMember(auth, teamId);
          const teamRes = await apiClient.request('GET', `/teams/${encodeURIComponent(teamId)}/tasks`, auth);
          const teamItems = Array.isArray(teamRes?.data) ? teamRes.data : [];
          tasks.push(...teamItems.map(sanitizeTeamTask));
        } else {
          const allTeamRes = await apiClient.request('GET', '/teams/tasks/all', auth);
          const teamItems = Array.isArray(allTeamRes?.data) ? allTeamRes.data : [];
          tasks.push(...teamItems.map(sanitizeTeamTask));
        }
      }

      const now = new Date();
      const statusFilter = args.status || 'all';

      tasks = tasks.filter((t) => {
        if (statusFilter === 'pending' && t.completed) return false;
        if (statusFilter === 'completed' && !t.completed) return false;
        if (statusFilter === 'overdue') {
          if (t.completed || !t.dueDate || new Date(t.dueDate) >= now) return false;
        } else if (['todo', 'in_progress', 'review', 'done'].includes(statusFilter)) {
          if (t.workspace === 'personal') {
            if (statusFilter === 'done' && !t.completed) return false;
            if (statusFilter === 'todo' && t.completed) return false;
            if (statusFilter === 'in_progress' || statusFilter === 'review') return false;
          } else if (t.status !== statusFilter) {
            return false;
          }
        }

        if (args.priority && t.priority !== args.priority) return false;
        if (args.isMyDay !== undefined && t.workspace === 'personal' && t.isMyDay !== args.isMyDay) return false;
        if (args.isImportant !== undefined && t.workspace === 'personal' && t.isImportant !== args.isImportant) return false;

        if (dueDateKey) {
          const taskDueKey = toDateKey(t.dueDate);
          if (taskDueKey !== dueDateKey) return false;
        }
        if (startDateObj) {
          if (!t.dueDate || new Date(t.dueDate) < startDateObj) return false;
        }
        if (endDateObj) {
          if (!t.dueDate || new Date(t.dueDate) > endDateObj) return false;
        }

        return true;
      });

      const totalMatched = tasks.length;
      const sliced = tasks.slice(0, limit);

      return formatToolSuccess(
        `Found ${totalMatched} task(s)${sliced.length < totalMatched ? ` (showing first ${sliced.length})` : ''}.`,
        { totalMatched, returnedCount: sliced.length, tasks: sliced }
      );
    })
  );

  server.registerTool(
    'create_task',
    {
      title: 'Create Seyal Task',
      description:
        'Create a new task in the authenticated user\'s personal workspace or an authorized team workspace.',
      inputSchema: {
        title: z.string().trim().min(1).max(200).describe('Task title'),
        description: z.string().max(3000).optional().describe('Detailed description'),
        priority: z.enum(['low', 'medium', 'high', 'urgent']).optional().describe('Priority level (default medium)'),
        dueDate: z.string().optional().describe('Due date (YYYY-MM-DD or ISO 8601 datetime)'),
        category: z.string().max(60).optional().describe('Category for personal task (default General)'),
        tags: z.array(z.string().max(40)).max(20).optional().describe('Optional tags'),
        isMyDay: z.boolean().optional().describe('Add personal task to My Day'),
        isImportant: z.boolean().optional().describe('Mark personal task as important/starred'),
        teamId: z.string().optional().describe('Optional team workspace ID if creating a team task'),
      },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      const parsedDueDate = args.dueDate ? parseValidDate(args.dueDate, 'dueDate').toISOString() : undefined;

      if (args.teamId) {
        const teamId = assertValidId(args.teamId, 'teamId');
        await apiClient.assertTeamMember(auth, teamId);

        const createdRes = await apiClient.request('POST', `/teams/${encodeURIComponent(teamId)}/tasks`, auth, {
          body: {
            title: args.title,
            description: args.description || '',
            priority: args.priority || 'medium',
            deadline: parsedDueDate || null,
            labels: Array.isArray(args.tags) ? args.tags.map((name) => ({ name })) : [],
          },
        });
        const task = sanitizeTeamTask(createdRes.data);
        return formatToolSuccess(`Created team task "${task.title}" (ID: ${task.id}).`, { task });
      }

      const createdRes = await apiClient.request('POST', '/todos', auth, {
        body: {
          title: args.title,
          description: args.description || '',
          priority: args.priority || 'medium',
          category: args.category || 'General',
          dueDate: parsedDueDate || null,
          tags: args.tags || [],
          isMyDay: Boolean(args.isMyDay),
          isImportant: Boolean(args.isImportant),
        },
      });
      const task = sanitizePersonalTask(createdRes.data);
      return formatToolSuccess(`Created task "${task.title}" (ID: ${task.id}, status: ${task.status}).`, { task });
    })
  );

  server.registerTool(
    'update_task',
    {
      title: 'Update Seyal Task',
      description: 'Update fields of an existing personal task or authorized team task.',
      inputSchema: {
        taskId: z.string().describe('ID of the task to update'),
        teamId: z.string().optional().describe('Team workspace ID if updating a team task'),
        title: z.string().trim().min(1).max(200).optional().describe('Updated task title'),
        description: z.string().max(3000).optional().describe('Updated description'),
        priority: z.enum(['low', 'medium', 'high', 'urgent']).optional().describe('Updated priority'),
        dueDate: z.string().nullable().optional().describe('Updated due date (ISO string or null to clear)'),
        completed: z.boolean().optional().describe('Mark personal task completed/pending'),
        status: z.enum(['todo', 'in_progress', 'review', 'done']).optional().describe('Updated team task status'),
        category: z.string().max(60).optional().describe('Updated category (personal tasks)'),
        tags: z.array(z.string().max(40)).max(20).optional().describe('Updated tags'),
        isMyDay: z.boolean().optional().describe('Set My Day flag (personal tasks)'),
        isImportant: z.boolean().optional().describe('Set Important flag (personal tasks)'),
      },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      const taskId = assertValidId(args.taskId, 'taskId');

      const hasUpdate =
        args.title !== undefined ||
        args.description !== undefined ||
        args.priority !== undefined ||
        args.dueDate !== undefined ||
        args.completed !== undefined ||
        args.status !== undefined ||
        args.category !== undefined ||
        args.tags !== undefined ||
        args.isMyDay !== undefined ||
        args.isImportant !== undefined;

      if (!hasUpdate) {
        throw new ValidationError('Provide at least one field to update.');
      }

      const parsedDueDate =
        args.dueDate === null ? null : args.dueDate !== undefined ? parseValidDate(args.dueDate, 'dueDate').toISOString() : undefined;

      if (args.teamId) {
        const teamId = assertValidId(args.teamId, 'teamId');
        await apiClient.assertTeamMember(auth, teamId);

        const body = {};
        if (args.title !== undefined) body.title = args.title;
        if (args.description !== undefined) body.description = args.description;
        if (args.priority !== undefined) body.priority = args.priority;
        if (parsedDueDate !== undefined) body.deadline = parsedDueDate;
        if (args.status !== undefined) body.status = args.status;
        else if (args.completed !== undefined) body.status = args.completed ? 'done' : 'todo';
        if (args.tags !== undefined) body.labels = args.tags.map((name) => ({ name }));

        const updatedRes = await apiClient.request(
          'PUT',
          `/teams/${encodeURIComponent(teamId)}/tasks/${encodeURIComponent(taskId)}`,
          auth,
          { body }
        );
        const task = sanitizeTeamTask(updatedRes.data);
        return formatToolSuccess(`Updated team task "${task.title}" (ID: ${task.id}).`, { task });
      }

      const body = {};
      if (args.title !== undefined) body.title = args.title;
      if (args.description !== undefined) body.description = args.description;
      if (args.priority !== undefined) body.priority = args.priority;
      if (parsedDueDate !== undefined) body.dueDate = parsedDueDate;
      if (args.completed !== undefined) body.completed = args.completed;
      else if (args.status !== undefined) body.completed = args.status === 'done';
      if (args.category !== undefined) body.category = args.category;
      if (args.tags !== undefined) body.tags = args.tags;
      if (args.isMyDay !== undefined) body.isMyDay = args.isMyDay;
      if (args.isImportant !== undefined) body.isImportant = args.isImportant;

      const updatedRes = await apiClient.request('PUT', `/todos/${encodeURIComponent(taskId)}`, auth, { body });
      const task = sanitizePersonalTask(updatedRes.data);
      return formatToolSuccess(`Updated task "${task.title}" (ID: ${task.id}, status: ${task.status}).`, { task });
    })
  );

  server.registerTool(
    'complete_task',
    {
      title: 'Complete Seyal Task',
      description: 'Mark a personal task or authorized team task as completed (or reopen it when completed=false).',
      inputSchema: {
        taskId: z.string().describe('ID of the task to mark as completed'),
        teamId: z.string().optional().describe('Team workspace ID if completing a team task'),
        completed: z.boolean().optional().describe('Whether to mark completed (default true)'),
      },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      const taskId = assertValidId(args.taskId, 'taskId');
      const completed = args.completed !== undefined ? args.completed : true;

      if (args.teamId) {
        const teamId = assertValidId(args.teamId, 'teamId');
        await apiClient.assertTeamMember(auth, teamId);

        const updatedRes = await apiClient.request(
          'PUT',
          `/teams/${encodeURIComponent(teamId)}/tasks/${encodeURIComponent(taskId)}`,
          auth,
          { body: { status: completed ? 'done' : 'todo' } }
        );
        const task = sanitizeTeamTask(updatedRes.data);
        return formatToolSuccess(
          `Marked team task "${task.title}" as ${completed ? 'completed' : 'to-do'}.`,
          { task }
        );
      }

      const updatedRes = await apiClient.request('PUT', `/todos/${encodeURIComponent(taskId)}`, auth, {
        body: { completed },
      });
      const task = sanitizePersonalTask(updatedRes.data);
      return formatToolSuccess(
        `Marked task "${task.title}" as ${completed ? 'completed' : 'pending'}.`,
        { task }
      );
    })
  );

  server.registerTool(
    'delete_task',
    {
      title: 'Delete Seyal Task',
      description:
        'Permanently delete a personal task or authorized team task. Requires confirm: true as a safety check.',
      inputSchema: {
        taskId: z.string().describe('ID of the task to delete'),
        teamId: z.string().optional().describe('Team workspace ID if deleting a team task'),
        confirm: z.boolean().optional().describe('Must be true to execute permanent deletion'),
      },
      annotations: { destructiveHint: true },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      const taskId = assertValidId(args.taskId, 'taskId');

      if (args.teamId) {
        const teamId = assertValidId(args.teamId, 'teamId');
        await apiClient.assertTeamMember(auth, teamId);

        const listRes = await apiClient.request('GET', `/teams/${encodeURIComponent(teamId)}/tasks`, auth);
        const target = (listRes?.data || []).find((t) => String(t._id || t.id) === taskId);
        if (!target) {
          throw new NotFoundError('Team task not found in this workspace.');
        }

        if (args.confirm !== true) {
          return formatConfirmationRequired('permanently deleting this team task', {
            id: taskId,
            title: target.title,
            workspace: 'team',
            teamId,
          });
        }

        await apiClient.request('DELETE', `/teams/${encodeURIComponent(teamId)}/tasks/${encodeURIComponent(taskId)}`, auth);
        return formatToolSuccess(`Deleted team task "${target.title}" (ID: ${taskId}).`, { deletedId: taskId });
      }

      const listRes = await apiClient.request('GET', '/todos', auth);
      const target = (listRes?.data || []).find((t) => String(t._id || t.id) === taskId);
      if (!target) {
        throw new NotFoundError('Task not found or you do not have access to delete it.');
      }

      if (args.confirm !== true) {
        return formatConfirmationRequired('permanently deleting this task', {
          id: taskId,
          title: target.title,
          workspace: 'personal',
        });
      }

      await apiClient.request('DELETE', `/todos/${encodeURIComponent(taskId)}`, auth);
      return formatToolSuccess(`Deleted task "${target.title}" (ID: ${taskId}).`, { deletedId: taskId });
    })
  );
}
