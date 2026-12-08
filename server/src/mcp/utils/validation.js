import { ValidationError } from './errors.js';

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{4,128}$/;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validate an entity ID (Mongo ObjectId or safe fallback ID).
 * @param {string} value
 * @param {string} [fieldName='id']
 * @returns {string}
 */
export function assertValidId(value, fieldName = 'id') {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ValidationError(`${fieldName} is required and must be a non-empty string.`);
  }
  const trimmed = value.trim();
  if (!OBJECT_ID_REGEX.test(trimmed) && !SAFE_ID_REGEX.test(trimmed)) {
    throw new ValidationError(`Invalid ${fieldName} format.`);
  }
  return trimmed;
}

/**
 * Parse a YYYY-MM-DD or ISO date string into a valid Date object.
 * @param {string} value
 * @param {string} [fieldName='date']
 * @returns {Date}
 */
export function parseValidDate(value, fieldName = 'date') {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ValidationError(`${fieldName} must be a valid ISO date string.`);
  }
  const trimmed = value.trim();
  const parsed = DATE_ONLY_REGEX.test(trimmed) ? new Date(`${trimmed}T00:00:00.000Z`) : new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError(`Invalid ${fieldName}: "${value}". Expected YYYY-MM-DD or ISO 8601 datetime.`);
  }
  return parsed;
}

/**
 * Format a Date or date-string to YYYY-MM-DD (UTC) or null.
 * @param {Date|string|null|undefined} value
 * @returns {string|null}
 */
export function toDateKey(value) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

/**
 * Strip HTML tags from Seyal rich-text note content for readable plain-text snippets.
 * @param {string} html
 * @param {number} [maxLength]
 * @returns {string}
 */
export function stripHtml(html, maxLength = 0) {
  if (typeof html !== 'string') return '';
  const text = html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
  if (maxLength > 0 && text.length > maxLength) {
    return `${text.slice(0, maxLength)}...`;
  }
  return text;
}

/**
 * Escape HTML special characters when rendering OAuth consent pages.
 * @param {string} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Sanitize a personal Todo record for ChatGPT output (excludes internal DB fields).
 * @param {Record<string, any>} todo
 */
export function sanitizePersonalTask(todo) {
  const id = (todo._id || todo.id || '').toString();
  const dueDate = todo.dueDate ? new Date(todo.dueDate) : null;
  const isOverdue = Boolean(!todo.completed && dueDate && !Number.isNaN(dueDate.getTime()) && dueDate < new Date());
  return {
    id,
    workspace: 'personal',
    title: todo.title,
    description: todo.description || '',
    status: todo.completed ? 'completed' : isOverdue ? 'overdue' : 'pending',
    completed: Boolean(todo.completed),
    priority: todo.priority || 'medium',
    category: todo.category || 'General',
    dueDate: todo.dueDate ? new Date(todo.dueDate).toISOString() : null,
    isMyDay: Boolean(todo.isMyDay),
    isImportant: Boolean(todo.isImportant),
    repeat: todo.repeat || 'none',
    tags: Array.isArray(todo.tags) ? todo.tags : [],
    subtasks: Array.isArray(todo.subtasks)
      ? todo.subtasks.map((s) => ({
          id: s.id,
          text: s.text || s.title || '',
          completed: Boolean(s.completed),
        }))
      : [],
    completedAt: todo.completedAt ? new Date(todo.completedAt).toISOString() : null,
    createdAt: todo.createdAt ? new Date(todo.createdAt).toISOString() : null,
  };
}

/**
 * Sanitize a TeamTask record for ChatGPT output.
 * @param {Record<string, any>} task
 */
export function sanitizeTeamTask(task) {
  const id = (task._id || task.id || '').toString();
  const teamObj = task.team && typeof task.team === 'object' ? task.team : null;
  const teamId = teamObj ? (teamObj._id || teamObj.id || '').toString() : task.team ? String(task.team) : null;
  const isDone = task.status === 'done';
  const deadline = task.deadline ? new Date(task.deadline) : null;
  const isOverdue = Boolean(!isDone && deadline && !Number.isNaN(deadline.getTime()) && deadline < new Date());
  return {
    id,
    workspace: 'team',
    teamId,
    teamName: teamObj?.name || undefined,
    ticketKey: task.ticketKey || undefined,
    title: task.title,
    description: task.description || '',
    status: task.status || 'todo',
    completed: isDone,
    isOverdue,
    priority: task.priority || 'medium',
    issueType: task.issueType || 'task',
    dueDate: task.deadline ? new Date(task.deadline).toISOString() : null,
    assignedTo: task.assignedTo?.email
      ? {
          name: task.assignedTo.name || task.assignedTo.email,
          email: task.assignedTo.email,
        }
      : null,
    labels: Array.isArray(task.labels) ? task.labels.map((l) => l.name || l) : [],
    storyPoints: task.storyPoints ?? null,
    sprintName: task.sprintName || undefined,
    createdAt: task.createdAt ? new Date(task.createdAt).toISOString() : null,
  };
}

/**
 * Sanitize a Note record for ChatGPT output (strips raw userId/internal fields).
 * @param {Record<string, any>} note
 * @param {{ includeFullContent?: boolean }} [opts]
 */
export function sanitizeNote(note, opts = {}) {
  const id = (note._id || note.id || '').toString();
  const teamObj = note.team && typeof note.team === 'object' ? note.team : null;
  const teamId = teamObj ? (teamObj._id || teamObj.id || '').toString() : note.team ? String(note.team) : null;
  const plainText = stripHtml(note.content || '');
  return {
    id,
    workspace: teamId ? 'team' : 'personal',
    teamId,
    teamName: teamObj?.name || undefined,
    title: note.title || 'Untitled',
    ...(opts.includeFullContent
      ? { content: note.content || '', plainText }
      : { preview: stripHtml(note.content || '', 300) }),
    folder: note.folder || '',
    category: note.category || 'General',
    tags: Array.isArray(note.tags) ? note.tags : [],
    isPinned: Boolean(note.isPinned),
    isPublic: Boolean(note.isPublic),
    accessRole: note.access?.role || undefined,
    canEdit: note.access?.canEdit ?? undefined,
    updatedAt: note.updatedAt ? new Date(note.updatedAt).toISOString() : null,
    createdAt: note.createdAt ? new Date(note.createdAt).toISOString() : null,
  };
}

/**
 * Sanitize a Reminder record for ChatGPT output.
 * @param {Record<string, any>} reminder
 */
export function sanitizeReminder(reminder) {
  const id = (reminder._id || reminder.id || '').toString();
  const dt = reminder.datetime ? new Date(reminder.datetime) : null;
  const isOverdue = Boolean(!reminder.isCompleted && dt && !Number.isNaN(dt.getTime()) && dt < new Date());
  return {
    id,
    title: reminder.title,
    description: reminder.notes || '',
    scheduledTime: dt && !Number.isNaN(dt.getTime()) ? dt.toISOString() : null,
    priority: reminder.priority || 'medium',
    category: reminder.category || 'General',
    recurring: reminder.recurring || 'none',
    isCompleted: Boolean(reminder.isCompleted),
    status: reminder.isCompleted ? 'completed' : isOverdue ? 'overdue' : 'upcoming',
    createdAt: reminder.createdAt ? new Date(reminder.createdAt).toISOString() : null,
  };
}

/**
 * Sanitize a CalendarEvent record for ChatGPT output.
 * @param {Record<string, any>} event
 */
export function sanitizeEvent(event) {
  const id = (event._id || event.id || '').toString();
  const teamId = event.team && typeof event.team === 'object'
    ? (event.team._id || event.team.id || '').toString()
    : event.team
      ? String(event.team)
      : null;
  return {
    id,
    workspace: teamId ? 'team' : 'personal',
    teamId,
    title: event.title,
    description: event.description || '',
    startDate: event.startDate ? new Date(event.startDate).toISOString() : null,
    endDate: event.endDate ? new Date(event.endDate).toISOString() : null,
    allDay: Boolean(event.allDay),
    category: event.category || 'Work',
    location: event.location || event.roomLocation || '',
    meetingType: event.meetingType || 'none',
    meetingUrl: event.meetingUrl || '',
    reminderMinutes: event.reminderMinutes ?? 15,
    attendeesCount: Array.isArray(event.attendees) ? event.attendees.length : 0,
  };
}

/**
 * Sanitize a Habit record for ChatGPT output.
 * @param {Record<string, any>} habit
 */
export function sanitizeHabit(habit) {
  const id = (habit._id || habit.id || '').toString();
  const todayStr = new Date().toISOString().slice(0, 10);
  const completedDates = Array.isArray(habit.completedDates) ? habit.completedDates : [];
  return {
    id,
    name: habit.name,
    description: habit.description || '',
    frequency: habit.frequency || 'daily',
    customDays: Array.isArray(habit.customDays) ? habit.customDays : [0, 1, 2, 3, 4, 5, 6],
    targetDaysPerWeek: habit.targetDaysPerWeek || 7,
    category: habit.category || 'Health',
    streak: habit.streak || 0,
    bestStreak: habit.bestStreak || 0,
    completedToday: completedDates.includes(todayStr),
    totalCompletions: completedDates.length,
    recentCompletedDates: [...completedDates].sort().slice(-14),
  };
}

/**
 * Sanitize a FocusSession record for ChatGPT output.
 * @param {Record<string, any>} session
 */
export function sanitizeFocusSession(session) {
  const id = (session._id || session.id || '').toString();
  return {
    id,
    type: session.type || 'work',
    durationMinutes: Number(session.durationMinutes) || 0,
    plannedDurationMinutes: session.plannedDurationMinutes ?? undefined,
    completed: Boolean(session.completed),
    status: session.completed ? 'completed' : 'active',
    tag: session.tag || 'General',
    notes: session.notes || '',
    taskId: session.taskId || null,
    taskTitle: session.taskTitle || null,
    startedAt: (session.startedAt || session.createdAt) ? new Date(session.startedAt || session.createdAt).toISOString() : null,
    endedAt: session.endedAt ? new Date(session.endedAt).toISOString() : null,
  };
}
