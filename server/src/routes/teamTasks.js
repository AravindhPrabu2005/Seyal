import express from 'express';
import TeamTask from '../models/TeamTask.js';
import Team from '../models/Team.js';
import { requireAuth } from '../middleware/auth.js';
import { logActivity } from './teams.js';

const router = express.Router();
router.use(requireAuth);

// @route   GET /api/teams/tasks/all
// @desc    Get all team tasks across workspaces user belongs to (for Global Search & multi-workspace views)
router.get('/tasks/all', async (req, res) => {
  try {
    const userEmail = (req.user?.email || '').toLowerCase().trim();
    const teams = await Team.find({
      $or: [
        { owner: req.userId },
        { 'members.user': req.userId },
        { 'members.email': userEmail },
      ],
    }).select('_id name icon');

    const teamIds = teams.map((t) => t._id);
    const query = { team: { $in: teamIds } };
    if (req.query.teamId && teamIds.some((id) => id.toString() === req.query.teamId)) {
      query.team = req.query.teamId;
    }

    const tasks = await TeamTask.find(query)
      .populate('team', 'name icon')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ success: true, data: tasks });
  } catch (err) {
    console.error('Fetch all team tasks error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch team tasks.' });
  }
});

// @route   GET /api/teams/:teamId/tasks
// @desc    Get all tasks for a specific team workspace
router.get('/:teamId/tasks', async (req, res) => {
  try {
    const { status, priority, assignee } = req.query;
    const query = { team: req.params.teamId };

    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (assignee) query['assignedTo.email'] = assignee.toLowerCase();

    const tasks = await TeamTask.find(query).sort({ deadline: 1, createdAt: -1 }).lean();
    return res.json({ success: true, data: tasks });
  } catch (err) {
    console.error('Fetch team tasks error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch team tasks.' });
  }
});

// @route   POST /api/teams/:teamId/tasks
// @desc    Create and assign task to team member
router.post('/:teamId/tasks', async (req, res) => {
  try {
    const { title, description, status, priority, deadline, dueDate, assignedTo, attachments, subtasks, labels, linkedNotes } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Task title is required.' });
    }

    const team = await Team.findById(req.params.teamId);
    if (!team) return res.status(404).json({ success: false, message: 'Team not found' });

    let assigneeData = {
      user: null,
      name: 'Unassigned',
      email: '',
      avatar: '',
    };

    if (assignedTo && assignedTo.email) {
      const match = team.members.find((m) => m.email === assignedTo.email.toLowerCase());
      assigneeData = {
        user: match?.user || null,
        name: match?.name || assignedTo.name || assignedTo.email.split('@')[0],
        email: assignedTo.email.toLowerCase(),
        avatar: match?.avatar || assignedTo.avatar || '',
      };
    }

    const targetDeadline = deadline || dueDate;

    const newTask = await TeamTask.create({
      team: team._id,
      organization: team.organization || null,
      title: title.trim(),
      description: description?.trim() || '',
      status: ['todo', 'in_progress', 'review', 'done'].includes(status) ? status : 'todo',
      priority: ['low', 'medium', 'high', 'urgent'].includes(priority) ? priority : 'medium',
      deadline: targetDeadline ? new Date(targetDeadline) : null,
      createdBy: req.userId,
      assignedTo: assigneeData,
      attachments: attachments || [],
      subtasks: subtasks || [],
      labels: labels || [],
      linkedNotes: linkedNotes || [],
      activityLog: [
        {
          action: 'created',
          user: req.user.name,
          details: `Created task "${title.trim()}"`,
          timestamp: new Date(),
        },
      ],
    });

    await logActivity({
      teamId: team._id,
      actor: req.user,
      action: 'created_task',
      details: `Created task "${newTask.title}"${assigneeData.email ? ` and assigned to ${assigneeData.name}` : ''}.`,
      targetTitle: newTask.title,
    });

    return res.status(201).json({ success: true, data: newTask, message: 'Task created successfully!' });
  } catch (err) {
    console.error('Create task error:', err);
    return res.status(500).json({ success: false, message: 'Failed to create task.' });
  }
});

// @route   PUT /api/teams/:teamId/tasks/:taskId
// @desc    Update task details (status, assignee, priority, deadline, attachments, subtasks, labels, linkedNotes)
router.put('/:teamId/tasks/:taskId', async (req, res) => {
  try {
    const { title, description, status, priority, deadline, dueDate, assignedTo, attachments, subtasks, labels, linkedNotes, timeSpentMinutes } = req.body;
    const task = await TeamTask.findOne({ _id: req.params.taskId, team: req.params.teamId });
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });

    const previousStatus = task.status;
    const previousAssigneeEmail = task.assignedTo?.email;

    if (title) task.title = title.trim();
    if (description !== undefined) task.description = description.trim();
    if (status && status !== task.status) {
      task.status = status;
      task.activityLog.push({
        action: 'status_change',
        user: req.user.name,
        details: `Moved to ${status.replace('_', ' ').toUpperCase()}`,
        timestamp: new Date(),
      });
    }
    if (priority) task.priority = priority;

    const targetDeadline = deadline !== undefined ? deadline : dueDate;
    if (targetDeadline !== undefined) task.deadline = targetDeadline ? new Date(targetDeadline) : null;

    if (assignedTo !== undefined) {
      task.assignedTo = assignedTo;
      if (assignedTo?.email !== previousAssigneeEmail) {
        task.activityLog.push({
          action: 'assignee_change',
          user: req.user.name,
          details: `Assigned to ${assignedTo?.name || 'Unassigned'}`,
          timestamp: new Date(),
        });
      }
    }
    if (attachments !== undefined) task.attachments = attachments;
    if (subtasks !== undefined) task.subtasks = subtasks;
    if (labels !== undefined) task.labels = labels;
    if (linkedNotes !== undefined) task.linkedNotes = linkedNotes;
    if (timeSpentMinutes !== undefined) task.timeSpentMinutes = Number(timeSpentMinutes);

    await task.save();

    // Log completion if changed to done
    if (status === 'done' && previousStatus !== 'done') {
      await logActivity({
        teamId: task.team,
        actor: req.user,
        action: 'completed_task',
        details: `Completed task "${task.title}".`,
        targetTitle: task.title,
      });
    }

    return res.json({ success: true, data: task, message: 'Task updated successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update task.' });
  }
});

// @route   POST /api/teams/:teamId/tasks/:taskId/log-time
// @desc    Log focus session time to a task
router.post('/:teamId/tasks/:taskId/log-time', async (req, res) => {
  try {
    const { minutes } = req.body;
    const mins = Math.max(1, Number(minutes) || 0);

    const task = await TeamTask.findOne({ _id: req.params.taskId, team: req.params.teamId });
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });

    task.timeSpentMinutes = (task.timeSpentMinutes || 0) + mins;
    task.activityLog.push({
      action: 'focus_time',
      user: req.user.name,
      details: `Logged ${mins}m deep work session ⏱️`,
      timestamp: new Date(),
    });

    await task.save();

    return res.json({ success: true, data: task, message: `Logged ${mins}m focus time.` });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to log focus time.' });
  }
});

// @route   POST /api/teams/:teamId/tasks/:taskId/link-note
// @desc    Link a team note / spec to a task
router.post('/:teamId/tasks/:taskId/link-note', async (req, res) => {
  try {
    const { noteId, title } = req.body;
    if (!noteId) return res.status(400).json({ success: false, message: 'noteId is required' });

    const task = await TeamTask.findOne({ _id: req.params.taskId, team: req.params.teamId });
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });

    const alreadyLinked = task.linkedNotes.some((n) => String(n.noteId) === String(noteId));
    if (!alreadyLinked) {
      task.linkedNotes.push({
        noteId,
        title: title || 'Linked Note',
        linkedAt: new Date(),
      });
      task.activityLog.push({
        action: 'note_linked',
        user: req.user.name,
        details: `Linked document "${title || 'Note'}" 📝`,
        timestamp: new Date(),
      });
      await task.save();
    }

    return res.json({ success: true, data: task, message: 'Note linked to task.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to link note.' });
  }
});

// @route   DELETE /api/teams/:teamId/tasks/:taskId
// @desc    Delete a task
router.delete('/:teamId/tasks/:taskId', async (req, res) => {
  try {
    const task = await TeamTask.findOneAndDelete({ _id: req.params.taskId, team: req.params.teamId });
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });

    await logActivity({
      teamId: req.params.teamId,
      actor: req.user,
      action: 'deleted_task',
      details: `Deleted task "${task.title}".`,
      targetTitle: task.title,
    });

    return res.json({ success: true, message: 'Task deleted successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to delete task.' });
  }
});

// @route   POST /api/teams/:teamId/tasks/:taskId/comments
// @desc    Add discussion comment to task
router.post('/:teamId/tasks/:taskId/comments', async (req, res) => {
  try {
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: 'Comment content cannot be empty.' });
    }

    const task = await TeamTask.findOne({ _id: req.params.taskId, team: req.params.teamId });
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });

    const newComment = {
      user: req.userId,
      name: req.user.name,
      avatar: req.user.avatar || '',
      content: content.trim(),
      createdAt: new Date(),
    };

    task.comments.push(newComment);
    task.activityLog.push({
      action: 'comment_added',
      user: req.user.name,
      details: `Commented: "${content.slice(0, 50)}${content.length > 50 ? '...' : ''}" 💬`,
      timestamp: new Date(),
    });
    await task.save();

    await logActivity({
      teamId: task.team,
      actor: req.user,
      action: 'commented_task',
      details: `Commented on task "${task.title}": "${content.slice(0, 60)}${content.length > 60 ? '...' : ''}"`,
      targetTitle: task.title,
    });

    return res.status(201).json({ success: true, data: task, message: 'Comment posted.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to add comment.' });
  }
});

// @route   DELETE /api/teams/:teamId/tasks/:taskId/comments/:commentId
// @desc    Delete comment
router.delete('/:teamId/tasks/:taskId/comments/:commentId', async (req, res) => {
  try {
    const task = await TeamTask.findOne({ _id: req.params.taskId, team: req.params.teamId });
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });

    task.comments.pull({ _id: req.params.commentId });
    await task.save();

    return res.json({ success: true, data: task, message: 'Comment deleted.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to delete comment.' });
  }
});

export default router;
