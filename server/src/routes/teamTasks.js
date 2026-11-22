import express from 'express';
import mongoose from 'mongoose';
import TeamTask from '../models/TeamTask.js';
import Team from '../models/Team.js';
import { requireAuth } from '../middleware/auth.js';
import { logActivity } from './teams.js';
import { createNotification } from '../services/notificationService.js';

const router = express.Router();
router.use(requireAuth);

// Safe helper to generate a human-readable, clean project prefix (e.g., 'UI design' -> 'UID')
export const generateTeamPrefix = (teamName) => {
  if (!teamName || typeof teamName !== 'string') return 'TSK';
  const words = teamName.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const letters = (words[0][0] + words[1][0] + (words[2] ? words[2][0] : '')).toUpperCase();
    const clean = letters.replace(/[^A-Z0-9]/g, '');
    return clean.length >= 2 ? clean : 'TSK';
  }
  const clean = teamName.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return clean.slice(0, 3) || 'TSK';
};

// Middleware: Strictly verify team workspace exists and current user is an active member or owner
export const checkTeamMembership = async (req, res, next) => {
  const { teamId } = req.params;
  if (!teamId) return next();

  if (!mongoose.Types.ObjectId.isValid(teamId)) {
    return res.status(400).json({ success: false, message: 'Invalid team workspace ID format.' });
  }

  const userEmail = (req.user?.email || '').toLowerCase().trim();
  const team = await Team.findById(teamId);
  if (!team) {
    return res.status(404).json({ success: false, message: 'Team workspace not found.' });
  }

  const isOwner = team.owner?.toString() === req.userId;
  const isMember = (team.members || []).some(
    (m) => (m.user && m.user.toString() === req.userId) || m.email === userEmail
  );

  if (!isOwner && !isMember) {
    return res.status(403).json({ success: false, message: 'Access denied: You are not a member of this team workspace.' });
  }

  req.currentTeam = team;
  next();
};

// Helper: Circular task dependency detection (Graph DFS/BFS to prevent deadlock cycles)
export const hasCircularDependency = async (taskId, candidateBlockedBy = []) => {
  if (!candidateBlockedBy || candidateBlockedBy.length === 0) return false;
  const targetIdStr = taskId.toString();

  // Direct self-dependency check
  if (candidateBlockedBy.some((b) => b.taskId && b.taskId.toString() === targetIdStr)) {
    return true;
  }

  // BFS to check transitive dependencies across existing tasks
  const visited = new Set();
  const queue = candidateBlockedBy.map((b) => b.taskId?.toString()).filter(Boolean);

  while (queue.length > 0) {
    const currentDepId = queue.shift();
    if (currentDepId === targetIdStr) return true;
    if (visited.has(currentDepId)) continue;
    visited.add(currentDepId);

    if (mongoose.Types.ObjectId.isValid(currentDepId)) {
      const depTask = await TeamTask.findById(currentDepId).select('blockedBy').lean();
      if (depTask && Array.isArray(depTask.blockedBy)) {
        for (const parent of depTask.blockedBy) {
          if (parent.taskId) {
            const parentIdStr = parent.taskId.toString();
            if (parentIdStr === targetIdStr) return true;
            if (!visited.has(parentIdStr)) {
              queue.push(parentIdStr);
            }
          }
        }
      }
    }
  }

  return false;
};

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

    const formatted = tasks.map((task, idx) => {
      const prefix = generateTeamPrefix(task.team?.name);
      return {
        ...task,
        ticketKey: task.ticketKey || `${prefix}-${task.ticketNumber || idx + 1}`,
        issueType: task.issueType || 'task',
        sprintStatus: task.sprintStatus || 'active',
        sprintName: task.sprintName || 'Sprint 1',
        storyPoints: task.storyPoints !== undefined ? task.storyPoints : null,
        blockedBy: task.blockedBy || [],
      };
    });

    return res.json({ success: true, data: formatted });
  } catch (err) {
    console.error('Fetch all team tasks error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch team tasks.' });
  }
});

// @route   GET /api/teams/:teamId/tasks
// @desc    Get all tasks for a specific team workspace
router.get('/:teamId/tasks', checkTeamMembership, async (req, res) => {
  try {
    const { status, priority, assignee, sprintStatus, issueType } = req.query;
    const query = { team: req.params.teamId };

    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (sprintStatus) query.sprintStatus = sprintStatus;
    if (issueType) query.issueType = issueType;
    if (assignee) query['assignedTo.email'] = assignee.toLowerCase();

    const team = req.currentTeam || (await Team.findById(req.params.teamId).select('name'));
    const prefix = generateTeamPrefix(team?.name);

    const tasks = await TeamTask.find(query).sort({ deadline: 1, createdAt: 1 }).lean();
    const formatted = tasks.map((task, idx) => ({
      ...task,
      ticketKey: task.ticketKey || `${prefix}-${task.ticketNumber || idx + 1}`,
      issueType: task.issueType || 'task',
      sprintStatus: task.sprintStatus || 'active',
      sprintName: task.sprintName || 'Sprint 1',
      storyPoints: task.storyPoints !== undefined ? task.storyPoints : null,
      blockedBy: task.blockedBy || [],
    }));

    return res.json({ success: true, data: formatted });
  } catch (err) {
    console.error('Fetch team tasks error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch team tasks.' });
  }
});

// @route   POST /api/teams/:teamId/tasks
// @desc    Create and assign task to team member
router.post('/:teamId/tasks', checkTeamMembership, async (req, res) => {
  try {
    const {
      title,
      description,
      status,
      priority,
      deadline,
      dueDate,
      assignedTo,
      attachments,
      subtasks,
      labels,
      linkedNotes,
      issueType,
      storyPoints,
      sprintStatus,
      sprintName,
      epicTitle,
      milestone,
      milestoneTitle,
      recurring,
      blockedBy,
    } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Task title is required.' });
    }

    const team = req.currentTeam || (await Team.findById(req.params.teamId));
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

    // Auto-generate project ticket key (e.g., UID-14)
    const prefix = generateTeamPrefix(team.name);
    const totalCount = await TeamTask.countDocuments({ team: team._id });
    const ticketNumber = totalCount + 1;
    const ticketKey = `${prefix}-${ticketNumber}`;

    const newTask = await TeamTask.create({
      team: team._id,
      organization: team.organization || null,
      title: title.trim(),
      description: description?.trim() || '',
      ticketKey,
      ticketNumber,
      issueType: ['task', 'feature', 'bug', 'epic'].includes(issueType) ? issueType : 'task',
      storyPoints: storyPoints !== undefined && storyPoints !== null && storyPoints !== '' ? Number(storyPoints) : null,
      sprintStatus: ['active', 'backlog', 'completed'].includes(sprintStatus) ? sprintStatus : 'active',
      sprintName: sprintName?.trim() || 'Sprint 1',
      epicTitle: epicTitle?.trim() || '',
      milestone: milestone || null,
      milestoneTitle: milestoneTitle?.trim() || '',
      recurring: recurring || { isRecurring: false },
      blockedBy: Array.isArray(blockedBy) ? blockedBy : [],
      status: status || 'todo',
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
          details: `Created ${issueType || 'task'} [${ticketKey}] "${title.trim()}"`,
          timestamp: new Date(),
        },
      ],
    });

    await logActivity({
      teamId: team._id,
      actor: req.user,
      action: 'created_task',
      details: `Created [${ticketKey}] "${newTask.title}"${assigneeData.email ? ` and assigned to ${assigneeData.name}` : ''}.`,
      targetTitle: newTask.title,
    });

    if (assigneeData.user && assigneeData.user.toString() !== req.userId) {
      createNotification({
        recipientId: assigneeData.user,
        sender: req.user,
        teamId: team._id,
        type: 'task_assigned',
        title: '📋 New Task Assigned',
        message: `${req.user.name} assigned you [${ticketKey}] "${newTask.title}"`,
        link: '/todos',
      }).catch(() => {});
    }

    return res.status(201).json({ success: true, data: newTask, message: 'Task created successfully!' });
  } catch (err) {
    console.error('Create task error:', err);
    return res.status(500).json({ success: false, message: 'Failed to create task.' });
  }
});

// @route   PUT /api/teams/:teamId/tasks/:taskId
// @desc    Update task details (status, assignee, priority, deadline, attachments, subtasks, labels, linkedNotes, issueType, storyPoints, sprintStatus, blockedBy)
router.put('/:teamId/tasks/:taskId', checkTeamMembership, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.taskId)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format.' });
    }

    const {
      title,
      description,
      status,
      priority,
      deadline,
      dueDate,
      assignedTo,
      attachments,
      subtasks,
      labels,
      linkedNotes,
      timeSpentMinutes,
      issueType,
      storyPoints,
      sprintStatus,
      sprintName,
      epicTitle,
      milestone,
      milestoneTitle,
      recurring,
      blockedBy,
    } = req.body;
    const task = await TeamTask.findOne({ _id: req.params.taskId, team: req.params.teamId });
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });

    const previousStatus = task.status;
    const previousAssigneeEmail = task.assignedTo?.email;

    if (title) task.title = title.trim();
    if (description !== undefined) task.description = description.trim();
    if (issueType && ['task', 'feature', 'bug', 'epic'].includes(issueType)) {
      task.issueType = issueType;
    }
    if (storyPoints !== undefined) {
      task.storyPoints = storyPoints === '' || storyPoints === null ? null : Number(storyPoints);
    }
    if (sprintStatus && ['active', 'backlog', 'completed'].includes(sprintStatus)) {
      task.sprintStatus = sprintStatus;
    }
    if (sprintName !== undefined) task.sprintName = sprintName.trim();
    if (epicTitle !== undefined) task.epicTitle = epicTitle.trim();
    if (milestone !== undefined) task.milestone = milestone || null;
    if (milestoneTitle !== undefined) task.milestoneTitle = milestoneTitle.trim();
    if (recurring !== undefined) task.recurring = recurring;
    
    // Circular Dependency Validation
    if (blockedBy !== undefined) {
      if (Array.isArray(blockedBy) && blockedBy.length > 0) {
        const hasCycle = await hasCircularDependency(req.params.taskId, blockedBy);
        if (hasCycle) {
          return res.status(400).json({
            success: false,
            message: 'Circular dependency detected: Cannot add a task dependency that directly or indirectly depends on this task.',
          });
        }
      }
      task.blockedBy = Array.isArray(blockedBy) ? blockedBy : [];
    }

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

        if (assignedTo?.user && assignedTo?.user.toString() !== req.userId) {
          createNotification({
            recipientId: assignedTo.user,
            sender: req.user,
            teamId: task.team,
            type: 'task_assigned',
            title: '📋 Task Reassigned to You',
            message: `${req.user.name} assigned [${task.ticketKey}] "${task.title}" to you`,
            link: '/todos',
          }).catch(() => {});
        }
      }
    }
    if (attachments !== undefined) task.attachments = attachments;
    if (subtasks !== undefined) task.subtasks = subtasks;
    if (labels !== undefined) task.labels = labels;
    if (linkedNotes !== undefined) task.linkedNotes = linkedNotes;
    if (timeSpentMinutes !== undefined) task.timeSpentMinutes = Number(timeSpentMinutes);

    await task.save();

    // Log completion if changed to done and automatically unblock dependent tasks
    if (status === 'done' && previousStatus !== 'done') {
      await logActivity({
        teamId: task.team,
        actor: req.user,
        action: 'completed_task',
        details: `Completed task "${task.title}".`,
        targetTitle: task.title,
      });

      // Automatically unblock tasks that were blocked by this completed task
      await TeamTask.updateMany(
        { team: task.team, 'blockedBy.taskId': task._id },
        {
          $pull: { blockedBy: { taskId: task._id } },
          $push: {
            activityLog: {
              action: 'auto_unblocked',
              user: 'Seyal Automation',
              details: `Automatically unblocked: blocker task [${task.ticketKey}] "${task.title}" was completed.`,
              timestamp: new Date(),
            },
          },
        }
      ).catch(() => {});

      // Notify users unblocked by this task
      TeamTask.find({ team: task.team, 'blockedBy.taskId': task._id }).then((blockedTasks) => {
        for (const bt of blockedTasks) {
          if (bt.assignedTo?.user && bt.assignedTo.user.toString() !== req.userId) {
            createNotification({
              recipientId: bt.assignedTo.user,
              sender: req.user,
              teamId: task.team,
              type: 'task_unblocked',
              title: '🚀 Dependency Unblocked',
              message: `[${task.ticketKey}] "${task.title}" is now Completed. Your task [${bt.ticketKey}] is unblocked!`,
              link: '/todos',
            }).catch(() => {});
          }
        }
      }).catch(() => {});

      // Auto-clone recurring task for next cycle
      if (task.recurring?.isRecurring) {
        (async () => {
          try {
            const teamDoc = await Team.findById(task.team).lean();
            const prefix = generateTeamPrefix(teamDoc?.name || 'TSK');
            const totalCount = await TeamTask.countDocuments({ team: task.team });
            const nextKey = `${prefix}-${totalCount + 1}`;
            const nextDate = new Date();
            const freq = task.recurring.frequency || 'weekly';
            if (freq === 'daily') nextDate.setDate(nextDate.getDate() + 1);
            else if (freq === 'biweekly') nextDate.setDate(nextDate.getDate() + 14);
            else if (freq === 'monthly') nextDate.setMonth(nextDate.getMonth() + 1);
            else nextDate.setDate(nextDate.getDate() + 7);

            await TeamTask.create({
              team: task.team,
              organization: task.organization,
              title: task.title,
              description: task.description,
              ticketKey: nextKey,
              ticketNumber: totalCount + 1,
              issueType: task.issueType,
              storyPoints: task.storyPoints,
              sprintStatus: 'active',
              sprintName: task.sprintName,
              epicTitle: task.epicTitle,
              milestone: task.milestone,
              milestoneTitle: task.milestoneTitle,
              recurring: { ...task.recurring, nextDueDate: nextDate },
              status: 'todo',
              priority: task.priority,
              deadline: nextDate,
              createdBy: req.userId,
              assignedTo: task.assignedTo,
              subtasks: (task.subtasks || []).map((s) => ({ ...s, completed: false, completedAt: null })),
              labels: task.labels || [],
              activityLog: [
                {
                  action: 'recurring_spawn',
                  user: 'Seyal Automation',
                  details: `Auto-spawned recurring ${freq} occurrence`,
                  timestamp: new Date(),
                },
              ],
            });
          } catch (rErr) {
            console.error('Error generating recurring task:', rErr.message);
          }
        })();
      }
    }

    return res.json({ success: true, data: task, message: 'Task updated successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update task.' });
  }
});

// @route   POST /api/teams/:teamId/tasks/:taskId/log-time
// @desc    Log focus session time to a task
router.post('/:teamId/tasks/:taskId/log-time', checkTeamMembership, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.taskId)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format.' });
    }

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
router.post('/:teamId/tasks/:taskId/link-note', checkTeamMembership, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.taskId)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format.' });
    }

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
router.delete('/:teamId/tasks/:taskId', checkTeamMembership, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.taskId)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format.' });
    }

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
router.post('/:teamId/tasks/:taskId/comments', checkTeamMembership, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.taskId)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format.' });
    }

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

    // Notify task assignee if not the commenter
    if (task.assignedTo?.user && task.assignedTo.user.toString() !== req.userId) {
      createNotification({
        recipientId: task.assignedTo.user,
        sender: req.user,
        teamId: task.team,
        type: 'task_comment',
        title: '💬 New Task Comment',
        message: `${req.user.name} commented on [${task.ticketKey}] "${task.title}": "${content.slice(0, 60)}"`,
        link: '/todos',
      }).catch(() => {});
    }

    // Notify task creator if different from commenter and assignee
    if (
      task.createdBy &&
      task.createdBy.toString() !== req.userId &&
      task.createdBy.toString() !== task.assignedTo?.user?.toString()
    ) {
      createNotification({
        recipientId: task.createdBy,
        sender: req.user,
        teamId: task.team,
        type: 'task_comment',
        title: '💬 New Task Comment',
        message: `${req.user.name} commented on task you created [${task.ticketKey}]: "${content.slice(0, 60)}"`,
        link: '/todos',
      }).catch(() => {});
    }

    return res.status(201).json({ success: true, data: task, message: 'Comment posted.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to add comment.' });
  }
});

// @route   DELETE /api/teams/:teamId/tasks/:taskId/comments/:commentId
// @desc    Delete comment
router.delete('/:teamId/tasks/:taskId/comments/:commentId', checkTeamMembership, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.taskId)) {
      return res.status(400).json({ success: false, message: 'Invalid task ID format.' });
    }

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
