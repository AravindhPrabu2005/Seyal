import express from 'express';
import mongoose from 'mongoose';
import { milestoneStore } from '../services/storeService.js';
import TeamTask from '../models/TeamTask.js';
import Team from '../models/Team.js';
import { requireAuth } from '../middleware/auth.js';
import { logActivity } from './teams.js';
import { notifyTeamMembers } from '../services/notificationService.js';

const router = express.Router({ mergeParams: true });
router.use(requireAuth);

// Middleware: Strictly verify team membership for milestone access
const checkMilestoneTeamAccess = async (req, res, next) => {
  const teamId = req.params.teamId;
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

router.use(checkMilestoneTeamAccess);

// Helper to calculate progress for milestones
const attachMilestoneStats = async (milestones, teamId) => {
  const allTasks = await TeamTask.find({ team: teamId }).lean();

  return milestones.map((m) => {
    const mIdStr = m._id.toString();
    const tasksForM = allTasks.filter(
      (t) => (t.milestone && t.milestone.toString() === mIdStr) || t.milestoneTitle === m.title
    );

    const totalTasks = tasksForM.length;
    const completedTasks = tasksForM.filter((t) => t.status === 'done').length;
    const totalStoryPoints = tasksForM.reduce((sum, t) => sum + (Number(t.storyPoints) || 0), 0);
    const completedStoryPoints = tasksForM
      .filter((t) => t.status === 'done')
      .reduce((sum, t) => sum + (Number(t.storyPoints) || 0), 0);
    const progressPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    return {
      ...m,
      stats: {
        totalTasks,
        completedTasks,
        totalStoryPoints,
        completedStoryPoints,
        progressPercentage,
      },
    };
  });
};

// @route   GET /api/teams/:teamId/milestones
// @desc    Get all milestones with live aggregated progress
router.get('/', async (req, res) => {
  try {
    const teamId = req.params.teamId;
    const milestones = await milestoneStore.find({ team: teamId }, null, { sort: { targetDate: 1 } });
    const withStats = await attachMilestoneStats(milestones, teamId);
    return res.json({ success: true, data: withStats });
  } catch (err) {
    console.error('Fetch milestones error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch milestones.' });
  }
});

// @route   POST /api/teams/:teamId/milestones
// @desc    Create a new milestone
router.post('/', async (req, res) => {
  try {
    const teamId = req.params.teamId;
    const { title, description, targetDate, startDate, status, color } = req.body;

    if (!title || !targetDate) {
      return res.status(400).json({ success: false, message: 'Title and target delivery date are required.' });
    }

    const newMilestone = await milestoneStore.create({
      team: teamId,
      title: title.trim(),
      description: description ? description.trim() : '',
      targetDate: new Date(targetDate),
      startDate: startDate ? new Date(startDate) : new Date(),
      status: status || 'in_progress',
      color: color || '#6366f1',
      createdBy: req.userId,
    });

    logActivity({
      teamId,
      actor: req.user,
      action: 'created_milestone',
      details: `Created new project milestone "${title}"`,
      targetTitle: title,
    });

    notifyTeamMembers({
      teamId,
      excludeUserId: req.userId,
      sender: req.user,
      type: 'milestone_completed',
      title: '🎯 New Milestone Set',
      message: `${req.user?.name || 'A teammate'} created milestone "${title}" targeted for ${new Date(targetDate).toLocaleDateString()}`,
      link: `/todos?view=milestones`,
    });

    return res.status(201).json({ success: true, data: newMilestone });
  } catch (err) {
    console.error('Create milestone error:', err);
    return res.status(500).json({ success: false, message: 'Failed to create milestone.' });
  }
});

// @route   PUT /api/teams/:teamId/milestones/:id
// @desc    Update milestone
router.put('/:id', async (req, res) => {
  try {
    const { title, description, targetDate, startDate, status, color } = req.body;
    const updates = {};
    if (title) updates.title = title.trim();
    if (description !== undefined) updates.description = description.trim();
    if (targetDate) updates.targetDate = new Date(targetDate);
    if (startDate) updates.startDate = new Date(startDate);
    if (status) updates.status = status;
    if (color) updates.color = color;

    const updated = await milestoneStore.findByIdAndUpdate(req.params.id, updates);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Milestone not found.' });
    }

    // If milestone title changed, sync with linked tasks
    if (title) {
      await TeamTask.updateMany(
        { milestone: req.params.id },
        { milestoneTitle: title.trim() }
      );
    }

    if (status === 'completed') {
      notifyTeamMembers({
        teamId: req.params.teamId,
        excludeUserId: req.userId,
        sender: req.user,
        type: 'milestone_completed',
        title: '🎉 Milestone Completed!',
        message: `Milestone "${updated.title}" has been marked as completed!`,
        link: `/todos?view=milestones`,
      });
    }

    return res.json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update milestone.' });
  }
});

// @route   DELETE /api/teams/:teamId/milestones/:id
// @desc    Delete milestone and unlink tasks
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await milestoneStore.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Milestone not found.' });
    }

    // Unlink tasks
    await TeamTask.updateMany(
      { milestone: req.params.id },
      { milestone: null, milestoneTitle: '' }
    );

    return res.json({ success: true, message: 'Milestone deleted and tasks unlinked.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to delete milestone.' });
  }
});

export default router;
