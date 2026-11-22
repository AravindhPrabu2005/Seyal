import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  todoStore,
  habitStore,
  eventStore,
  alarmStore,
  reminderStore,
  noteStore,
} from '../services/storeService.js';
import Note from '../models/Note.js';
import Team from '../models/Team.js';
import TeamTask from '../models/TeamTask.js';
import Milestone from '../models/Milestone.js';

const router = express.Router();
router.use(requireAuth);

// @route   GET /api/search/snapshot
// @desc    High-performance unified search snapshot across all workspace entities
//          Single network roundtrip, lean queries, lightweight projected fields
router.get('/snapshot', async (req, res) => {
  try {
    const userId = req.userId;
    const userEmail = (req.user?.email || '').toLowerCase().trim();

    // 1. Concurrently fetch user's accessible teams and personal entities
    const [teamsRes, todosRes, habitsRes, eventsRes, alarmsRes, remindersRes] =
      await Promise.allSettled([
        Team.find({
          $or: [
            { owner: userId },
            { 'members.user': userId },
            { 'members.email': userEmail },
          ],
        })
          .select('_id name icon')
          .lean(),
        todoStore.find({ userId }),
        habitStore.find({ userId }),
        eventStore.find({ userId }),
        alarmStore.find({ userId }),
        reminderStore.find({ userId }),
      ]);

    const userTeams = teamsRes.status === 'fulfilled' ? teamsRes.value || [] : [];
    const teamIds = userTeams.map((t) => t._id);

    // 2. Concurrently fetch team tasks, notes, and milestones with lightweight projection
    const [teamTasksRes, notesRes, milestonesRes] = await Promise.allSettled([
      teamIds.length > 0
        ? TeamTask.find({ team: { $in: teamIds } })
            .select(
              '_id title description status priority deadline assignedTo labels subtasks comments linkedNotes team createdAt updatedAt'
            )
            .populate('team', 'name icon')
            .sort({ updatedAt: -1 })
            .lean()
        : Promise.resolve([]),

      Note
        ? Note.find({
            $or: [
              {
                team: null,
                $or: [
                  { userId },
                  { 'collaborators.email': userEmail },
                  { 'collaborators.userId': userId },
                ],
              },
              ...(teamIds.length > 0 ? [{ team: { $in: teamIds } }] : []),
            ],
          })
            .select('_id title content folder tags isShared team updatedAt')
            .populate('team', 'name')
            .sort({ updatedAt: -1 })
            .lean()
        : noteStore.find({ userId }),

      teamIds.length > 0
        ? Milestone.find({ team: { $in: teamIds } })
            .select('_id title description status targetDate color team')
            .populate('team', 'name icon')
            .sort({ targetDate: 1 })
            .lean()
        : Promise.resolve([]),
    ]);

    // Trim note content to avoid transmitting massive markdown payloads
    const rawNotes = notesRes.status === 'fulfilled' ? notesRes.value || [] : [];
    const optimizedNotes = rawNotes.map((n) => ({
      _id: n._id,
      title: n.title || 'Untitled Note',
      content: n.content ? n.content.slice(0, 300) : '',
      folder: n.folder || '',
      tags: n.tags || [],
      isShared: Boolean(n.isShared),
      team: n.team || null,
      updatedAt: n.updatedAt,
    }));

    const rawTeamTasks = teamTasksRes.status === 'fulfilled' ? teamTasksRes.value || [] : [];
    const optimizedTeamTasks = rawTeamTasks.map((t) => ({
      _id: t._id,
      title: t.title,
      description: t.description ? t.description.slice(0, 200) : '',
      status: t.status,
      priority: t.priority,
      deadline: t.deadline,
      assignedTo: t.assignedTo || null,
      labels: (t.labels || []).map((l) => l.name || l),
      subtasks: (t.subtasks || []).map((s) => ({ title: s.title, completed: s.completed })),
      comments: (t.comments || []).map((c) => ({ content: c.content ? c.content.slice(0, 150) : '' })),
      linkedNotes: (t.linkedNotes || []).map((ln) => ({ noteId: ln.noteId, title: ln.title })),
      team: t.team,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    }));

    const rawTodos = todosRes.status === 'fulfilled' ? todosRes.value || [] : [];
    const optimizedTodos = rawTodos.map((t) => ({
      _id: t._id,
      title: t.title,
      description: t.description ? t.description.slice(0, 200) : '',
      category: t.category || 'General',
      notes: t.notes ? t.notes.slice(0, 200) : '',
      tags: t.tags || [],
      subtasks: (t.subtasks || []).map((s) => ({ text: s.text || s.title || '', completed: s.completed })),
      priority: t.priority || 'medium',
      dueDate: t.dueDate,
      completed: Boolean(t.completed),
      updatedAt: t.updatedAt,
    }));

    const habits = habitsRes.status === 'fulfilled' ? habitsRes.value || [] : [];
    const events = eventsRes.status === 'fulfilled' ? eventsRes.value || [] : [];
    const alarms = alarmsRes.status === 'fulfilled' ? alarmsRes.value || [] : [];
    const reminders = remindersRes.status === 'fulfilled' ? remindersRes.value || [] : [];
    const rawMilestones = milestonesRes.status === 'fulfilled' ? milestonesRes.value || [] : [];

    return res.json({
      success: true,
      timestamp: Date.now(),
      data: {
        notes: optimizedNotes,
        todos: optimizedTodos,
        teamTasks: optimizedTeamTasks,
        milestones: rawMilestones.map((m) => ({
          _id: m._id,
          title: m.title,
          description: m.description ? m.description.slice(0, 150) : '',
          status: m.status || 'in_progress',
          targetDate: m.targetDate,
          color: m.color || '#6366f1',
          team: m.team,
        })),
        habits: habits.map((h) => ({
          _id: h._id,
          name: h.name,
          title: h.name || h.title || 'Habit',
          description: h.description ? h.description.slice(0, 150) : '',
          streak: h.streak || 0,
          frequency: h.frequency || 'daily',
          completedDates: h.completedDates || [],
        })),
        events: events.map((e) => ({
          _id: e._id,
          title: e.title,
          category: e.category,
          startDate: e.startDate,
          endDate: e.endDate,
          meetingType: e.meetingType,
        })),
        alarms: alarms.map((a) => ({
          _id: a._id,
          label: a.label,
          time: a.time,
          isEnabled: Boolean(a.isEnabled),
        })),
        reminders: reminders.map((r) => ({
          _id: r._id,
          title: r.title,
          datetime: r.datetime,
          isCompleted: Boolean(r.isCompleted),
        })),
      },
    });
  } catch (err) {
    console.error('Unified search snapshot error:', err);
    return res.status(500).json({ success: false, message: 'Failed to generate search snapshot.' });
  }
});

export default router;
