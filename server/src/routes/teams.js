import express from 'express';
import Team from '../models/Team.js';
import User from '../models/User.js';
import TeamTask from '../models/TeamTask.js';
import ActivityLog from '../models/ActivityLog.js';
import Organization from '../models/Organization.js';
import Announcement from '../models/Announcement.js';
import { noteStore, milestoneStore, notificationStore } from '../services/storeService.js';
import { requireAuth } from '../middleware/auth.js';
import { cacheRoute, invalidateTeamCache, invalidateUserCache } from '../services/cacheService.js';
import milestonesRouter from './milestones.js';
import { notifyTeamMembers } from '../services/notificationService.js';

const router = express.Router();
router.use(requireAuth);
router.use('/:teamId/milestones', milestonesRouter);

// Helper to log team activity
export const logActivity = async ({ teamId, orgId, actor, action, details, targetTitle = '' }) => {
  try {
    await ActivityLog.create({
      team: teamId || null,
      organization: orgId || null,
      actor: {
        user: actor._id || actor.id,
        name: actor.name || 'Team Member',
        avatar: actor.avatar || '',
      },
      action,
      details,
      targetTitle,
    });
  } catch (err) {
    console.error('Failed to record activity log:', err);
  }
};

// @route   GET /api/teams
// @desc    Get all teams the current user belongs to or owns (Cached for 30s)
router.get('/', cacheRoute(30), async (req, res) => {
  try {
    const teams = await Team.find({
      $and: [
        { isArchived: { $ne: true } },
        {
          $or: [
            { owner: req.userId },
            { 'members.user': req.userId },
            { 'members.email': req.user.email.toLowerCase() },
          ],
        },
      ],
    }).sort({ updatedAt: -1 }).lean();

    return res.json({ success: true, data: teams });
  } catch (err) {
    console.error('Error fetching teams:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch teams' });
  }
});

// @route   POST /api/teams
// @desc    Create a new team workspace
router.post('/', async (req, res) => {
  try {
    const { name, description, icon, organizationId } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Team name is required.' });
    }

    const userPlan = req.user.plan || 'individual';

    // Verify plan capabilities:
    // Individual users get prompted to choose Team or Enterprise plan (both are 100% free)
    if (userPlan === 'individual') {
      // Auto-upgrade to team plan if they are creating a team!
      await User.findByIdAndUpdate(req.userId, { plan: 'team' });
      req.user.plan = 'team';
    } else if (userPlan === 'team') {
      // Team plan allows 1 team workspace
      const existingOwned = await Team.countDocuments({ owner: req.userId });
      if (existingOwned >= 1) {
        return res.status(400).json({
          success: false,
          message: 'The Team Plan includes 1 team workspace. To create multiple teams, switch to the Enterprise Plan (100% Free during Beta)!',
        });
      }
    }

    // Owner is automatically added as active Admin
    const ownerMember = {
      user: req.userId,
      email: req.user.email.toLowerCase(),
      name: req.user.name,
      avatar: req.user.avatar || '',
      role: 'Admin',
      status: 'active',
      joinedAt: new Date(),
    };

    const newTeam = await Team.create({
      name: name.trim(),
      description: description?.trim() || 'Team workspace for projects, tasks, and shared execution.',
      icon: icon || '👥',
      owner: req.userId,
      organization: organizationId || null,
      members: [ownerMember],
    });

    // If attached to an organization, link team in org
    if (organizationId) {
      await Organization.findByIdAndUpdate(organizationId, {
        $addToSet: { teams: newTeam._id },
      });
    }

    await logActivity({
      teamId: newTeam._id,
      orgId: organizationId || null,
      actor: req.user,
      action: 'created_team',
      details: `Created the "${newTeam.name}" team workspace.`,
      targetTitle: newTeam.name,
    });

    await invalidateUserCache(req.userId);
    await invalidateTeamCache(newTeam._id);

    return res.status(201).json({ success: true, data: newTeam, message: `Team "${newTeam.name}" created!` });
  } catch (err) {
    console.error('Create team error:', err);
    return res.status(500).json({ success: false, message: 'Failed to create team.' });
  }
});

// @route   GET /api/teams/:teamId
// @desc    Get single team details with stats
router.get('/:teamId', async (req, res) => {
  try {
    const team = await Team.findById(req.params.teamId).populate('owner', 'name email avatar');
    if (!team) {
      return res.status(404).json({ success: false, message: 'Team not found' });
    }

    const isMember =
      team.owner._id.toString() === req.userId ||
      team.members.some((m) => m.user?.toString() === req.userId || m.email === req.user.email.toLowerCase());

    if (!isMember) {
      return res.status(403).json({ success: false, message: 'Access denied. You are not a member of this team.' });
    }

    const taskCount = await TeamTask.countDocuments({ team: team._id });
    const doneCount = await TeamTask.countDocuments({ team: team._id, status: 'done' });
    const inProgressCount = await TeamTask.countDocuments({ team: team._id, status: 'in_progress' });

    // Determine current user's role in this team
    let userRole = 'Member';
    if (team.owner._id.toString() === req.userId) {
      userRole = 'Admin';
    } else {
      const match = team.members.find(
        (m) => m.user?.toString() === req.userId || m.email === req.user.email.toLowerCase()
      );
      if (match) userRole = match.role;
    }

    return res.json({
      success: true,
      data: {
        ...team.toObject(),
        stats: {
          totalTasks: taskCount,
          completedTasks: doneCount,
          inProgressTasks: inProgressCount,
          velocityRate: taskCount > 0 ? Math.round((doneCount / taskCount) * 100) : 100,
        },
        userRole,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch team details.' });
  }
});

// @route   PUT /api/teams/:teamId
// @desc    Update team info
router.put('/:teamId', async (req, res) => {
  try {
    const { name, description, icon, settings } = req.body;
    const team = await Team.findById(req.params.teamId);
    if (!team) return res.status(404).json({ success: false, message: 'Team not found' });

    const isOwner = team.owner.toString() === req.userId;
    const member = team.members.find((m) => m.user?.toString() === req.userId);
    const isAdmin = isOwner || member?.role === 'Admin';

    if (!isAdmin) {
      return res.status(403).json({ success: false, message: 'Only Admins can update team settings.' });
    }

    if (name) team.name = name.trim();
    if (description !== undefined) team.description = description.trim();
    if (icon) team.icon = icon;
    if (settings) team.settings = { ...team.settings, ...settings };

    await team.save();

    await logActivity({
      teamId: team._id,
      actor: req.user,
      action: 'updated_team',
      details: `Updated team details for "${team.name}".`,
    });

    await invalidateTeamCache(team._id);
    await invalidateUserCache(req.userId);

    return res.json({ success: true, data: team, message: 'Team updated successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update team.' });
  }
});

// @route   POST /api/teams/:teamId/invite
// @desc    Invite team member through email with roles (Admin, Team Lead, Member)
router.post('/:teamId/invite', async (req, res) => {
  try {
    const { email, role, name } = req.body;
    if (!email || !email.includes('@')) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
    }

    const team = await Team.findById(req.params.teamId);
    if (!team) return res.status(404).json({ success: false, message: 'Team not found' });

    const normalizedEmail = email.toLowerCase().trim();

    // Check if already invited or a member
    const exists = team.members.find((m) => m.email === normalizedEmail);
    if (exists) {
      return res.status(400).json({ success: false, message: 'User with this email is already a team member or has a pending invitation.' });
    }

    // Check if user already has an account on Seyal
    const existingUser = await User.findOne({ email: normalizedEmail });

    const newMember = {
      user: existingUser ? existingUser._id : null,
      email: normalizedEmail,
      name: name?.trim() || existingUser?.name || normalizedEmail.split('@')[0],
      avatar: existingUser?.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(normalizedEmail)}`,
      role: ['Admin', 'Team Lead', 'Member'].includes(role) ? role : 'Member',
      status: existingUser ? 'active' : 'invited',
      joinedAt: new Date(),
    };

    team.members.push(newMember);
    await team.save();

    await logActivity({
      teamId: team._id,
      actor: req.user,
      action: 'invited_member',
      details: `Invited ${normalizedEmail} as "${newMember.role}".`,
      targetTitle: normalizedEmail,
    });

    return res.json({
      success: true,
      data: team,
      message: `Invited ${normalizedEmail} to "${team.name}" as ${newMember.role}!`,
    });
  } catch (err) {
    console.error('Invite member error:', err);
    return res.status(500).json({ success: false, message: 'Failed to invite team member.' });
  }
});

// @route   PATCH /api/teams/:teamId/members/:memberId
// @desc    Update team member role (Admin, Team Lead, Member)
router.patch('/:teamId/members/:memberId', async (req, res) => {
  try {
    const { role } = req.body;
    if (!['Admin', 'Team Lead', 'Member'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Role must be Admin, Team Lead, or Member.' });
    }

    const team = await Team.findById(req.params.teamId);
    if (!team) return res.status(404).json({ success: false, message: 'Team not found' });

    const isOwner = team.owner.toString() === req.userId;
    const callerMember = team.members.find((m) => m.user?.toString() === req.userId);
    const canManageRoles = isOwner || callerMember?.role === 'Admin';

    if (!canManageRoles) {
      return res.status(403).json({ success: false, message: 'Only Team Admins can change member roles.' });
    }

    const member = team.members.id(req.params.memberId);
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found in team.' });
    }

    const oldRole = member.role;
    member.role = role;
    await team.save();

    await logActivity({
      teamId: team._id,
      actor: req.user,
      action: 'updated_role',
      details: `Changed role of ${member.email} from ${oldRole} to ${role}.`,
      targetTitle: member.name || member.email,
    });

    return res.json({ success: true, data: team, message: `Updated ${member.name || member.email}'s role to "${role}".` });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update member role.' });
  }
});

// @route   DELETE /api/teams/:teamId/members/:memberId
// @desc    Remove member from team
router.delete('/:teamId/members/:memberId', async (req, res) => {
  try {
    const team = await Team.findById(req.params.teamId);
    if (!team) return res.status(404).json({ success: false, message: 'Team not found' });

    const member = team.members.id(req.params.memberId);
    if (!member) return res.status(404).json({ success: false, message: 'Member not found.' });

    // Cannot remove team owner
    if (member.user && member.user.toString() === team.owner.toString()) {
      return res.status(400).json({ success: false, message: 'Cannot remove the team workspace owner.' });
    }

    const removedEmail = member.email;
    team.members.pull({ _id: req.params.memberId });
    await team.save();

    await logActivity({
      teamId: team._id,
      actor: req.user,
      action: 'removed_member',
      details: `Removed ${removedEmail} from team "${team.name}".`,
      targetTitle: removedEmail,
    });

    return res.json({ success: true, data: team, message: `Removed ${removedEmail} from team.` });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to remove member.' });
  }
});

// Helper to verify user belongs to team
const isTeamMemberOrOwner = (team, userId, userEmail = '') => {
  if (!team) return false;
  const uid = userId.toString();
  const email = (userEmail || '').toLowerCase().trim();
  return (
    team.owner?.toString() === uid ||
    (team.members || []).some(
      (m) => (m.user && m.user.toString() === uid) || (m.email && m.email.toLowerCase().trim() === email)
    )
  );
};

// @route   GET /api/teams/:teamId/analytics
// @desc    Team productivity velocity & task breakdown (Cached 30s with lean parallel aggregation)
router.get(
  '/:teamId/analytics',
  cacheRoute(30, (req) => `team_analytics:${req.params.teamId}:user:${req.userId}`),
  async (req, res) => {
    try {
      const teamId = req.params.teamId;

      // Parallel Lean Queries with minimal projections
      const [team, tasks] = await Promise.all([
        Team.findById(teamId, { name: 1, owner: 1, members: 1, customStatuses: 1 }).lean(),
        TeamTask.find(
          { team: teamId },
          { status: 1, priority: 1, 'assignedTo.email': 1, 'assignedTo.name': 1, 'assignedTo.avatar': 1, storyPoints: 1, timeSpentMinutes: 1, deadline: 1, createdAt: 1, completedAt: 1 }
        ).lean(),
      ]);

      if (!team) return res.status(404).json({ success: false, message: 'Team not found' });
      if (!isTeamMemberOrOwner(team, req.userId, req.user?.email)) {
        return res.status(403).json({ success: false, message: 'Access denied. You are not a member of this team.' });
      }

      const total = tasks.length;
      const completed = tasks.filter((t) => t.status === 'done').length;
      const inProgress = tasks.filter((t) => t.status === 'in_progress').length;
      const underReview = tasks.filter((t) => t.status === 'review').length;
      const todo = tasks.filter((t) => t.status === 'todo').length;

      // By priority
      const urgent = tasks.filter((t) => t.priority === 'urgent').length;
      const high = tasks.filter((t) => t.priority === 'high').length;
      const medium = tasks.filter((t) => t.priority === 'medium').length;
      const low = tasks.filter((t) => t.priority === 'low').length;

      // Story points velocity metrics
      const totalPoints = tasks.reduce((sum, t) => sum + (Number(t.storyPoints) || 0), 0);
      const completedPoints = tasks
        .filter((t) => t.status === 'done')
        .reduce((sum, t) => sum + (Number(t.storyPoints) || 0), 0);
      const pointsVelocityRate = totalPoints > 0 ? Math.round((completedPoints / totalPoints) * 100) : 100;

      // Time logged metrics
      const totalMinutesLogged = tasks.reduce((sum, t) => sum + (Number(t.timeSpentMinutes) || 0), 0);
      const totalHoursLogged = (totalMinutesLogged / 60).toFixed(1);

      // On-time delivery rate
      const completedWithDeadline = tasks.filter((t) => t.status === 'done' && t.deadline);
      const onTimeDeliveries = completedWithDeadline.filter((t) => {
        const finished = t.completedAt ? new Date(t.completedAt) : new Date(t.updatedAt || Date.now());
        return finished <= new Date(t.deadline);
      }).length;
      const onTimeRate = completedWithDeadline.length > 0
        ? Math.round((onTimeDeliveries / completedWithDeadline.length) * 100)
        : 100;

      // By Member contribution
      const memberStats = {};
      (team.members || []).forEach((m) => {
        memberStats[m.email] = {
          name: m.name || m.email,
          email: m.email,
          avatar: m.avatar,
          role: m.role || 'member',
          assigned: 0,
          completed: 0,
          pointsCompleted: 0,
          timeSpentMinutes: 0,
        };
      });

      tasks.forEach((t) => {
        const email = t.assignedTo?.email;
        if (email && memberStats[email]) {
          memberStats[email].assigned += 1;
          if (t.timeSpentMinutes) memberStats[email].timeSpentMinutes += Number(t.timeSpentMinutes);
          if (t.status === 'done') {
            memberStats[email].completed += 1;
            if (t.storyPoints) memberStats[email].pointsCompleted += Number(t.storyPoints);
          }
        }
      });

      return res.json({
        success: true,
        data: {
          totalTasks: total,
          completedTasks: completed,
          completionRate: total > 0 ? Math.round((completed / total) * 100) : 100,
          pointsVelocityRate,
          totalPoints,
          completedPoints,
          totalHoursLogged,
          onTimeRate,
          statusBreakdown: { todo, inProgress, underReview, completed },
          priorityBreakdown: { urgent, high, medium, low },
          memberContributions: Object.values(memberStats),
        },
      });
    } catch (err) {
      console.error('Error calculating team analytics:', err);
      return res.status(500).json({ success: false, message: 'Failed to calculate team analytics.' });
    }
  }
);

// @route   GET /api/teams/:teamId/activities
// @desc    Member activity tracking stream
router.get('/:teamId/activities', async (req, res) => {
  try {
    const team = await Team.findById(req.params.teamId).select('owner members').lean();
    if (!team) return res.status(404).json({ success: false, message: 'Team not found' });
    if (!isTeamMemberOrOwner(team, req.userId, req.user?.email)) {
      return res.status(403).json({ success: false, message: 'Access denied. You are not a member of this team.' });
    }
    const logs = await ActivityLog.find({ team: req.params.teamId })
      .sort({ createdAt: -1 })
      .limit(50);
    return res.json({ success: true, data: logs });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch activity logs.' });
  }
});

// @route   PUT /api/teams/:teamId/statuses
// @desc    Customize workflow columns / statuses for this team board
router.put('/:teamId/statuses', async (req, res) => {
  try {
    const statuses = req.body.statuses || req.body.customStatuses;
    if (!Array.isArray(statuses) || statuses.length === 0) {
      return res.status(400).json({ success: false, message: 'Statuses must be a non-empty array.' });
    }

    const team = await Team.findById(req.params.teamId);
    if (!team) return res.status(404).json({ success: false, message: 'Team not found' });

    if (!team.settings) team.settings = {};
    team.settings.customStatuses = statuses;
    team.markModified('settings');
    await team.save();

    await invalidateTeamCache(team._id);

    await logActivity({
      teamId: team._id,
      actor: req.user,
      action: 'updated_workflow',
      details: `Updated custom board workflow stages (${statuses.map((s) => s.title).join(' → ')})`,
    });

    return res.json({ success: true, data: team.settings.customStatuses, message: 'Custom workflow columns saved.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update workflow statuses.' });
  }
});

// @route   POST /api/teams/:teamId/apply-template
// @desc    Apply pre-built project & task template to team
router.post('/:teamId/apply-template', async (req, res) => {
  try {
    const { templateId } = req.body;
    const team = await Team.findById(req.params.teamId);
    if (!team) return res.status(404).json({ success: false, message: 'Team not found' });

    const PRESET_TEMPLATES = {
      sprint_starter: {
        name: 'Sprint Starter Kit',
        tasks: [
          { title: 'Sprint Planning & Goal Alignment', issueType: 'task', priority: 'high', storyPoints: 2, status: 'todo' },
          { title: 'Backlog Grooming & Task Estimation', issueType: 'task', priority: 'medium', storyPoints: 3, status: 'todo' },
          { title: 'Mid-Sprint Health Check & Blocker Removal', issueType: 'task', priority: 'medium', storyPoints: 1, status: 'todo' },
          { title: 'Sprint Review & Live Demo Preparation', issueType: 'task', priority: 'high', storyPoints: 2, status: 'todo' },
          { title: 'Sprint Retrospective & Continuous Improvement', issueType: 'task', priority: 'medium', storyPoints: 1, status: 'todo' },
        ],
      },
      feature_launch: {
        name: 'Feature Launch Workflow',
        tasks: [
          { title: 'Write PRD & Product Specifications', issueType: 'epic', priority: 'high', storyPoints: 3, status: 'todo' },
          { title: 'UI/UX Wireframes & Component Design', issueType: 'feature', priority: 'high', storyPoints: 5, status: 'todo' },
          { title: 'Backend REST API & Database Schema', issueType: 'feature', priority: 'urgent', storyPoints: 8, status: 'todo' },
          { title: 'Frontend UI Implementation & State Integration', issueType: 'feature', priority: 'high', storyPoints: 8, status: 'todo' },
          { title: 'QA Regression Testing & Bug Fixes', issueType: 'bug', priority: 'high', storyPoints: 5, status: 'todo' },
          { title: 'Documentation, Changelog & Production Deploy', issueType: 'task', priority: 'urgent', storyPoints: 3, status: 'todo' },
        ],
      },
      bug_triage: {
        name: 'Bug Triage & Hotfix Lifecycle',
        tasks: [
          { title: 'Reproduce Reported Issue with Steps & Logs', issueType: 'bug', priority: 'urgent', storyPoints: 2, status: 'todo' },
          { title: 'Root Cause Analysis & Architecture Impact', issueType: 'bug', priority: 'high', storyPoints: 3, status: 'todo' },
          { title: 'Write Unit & Integration Regression Test', issueType: 'task', priority: 'medium', storyPoints: 3, status: 'todo' },
          { title: 'Staging Environment Verification', issueType: 'task', priority: 'high', storyPoints: 2, status: 'todo' },
          { title: 'Hotfix Production Deployment & Monitoring', issueType: 'task', priority: 'urgent', storyPoints: 1, status: 'todo' },
        ],
      },
      onboarding: {
        name: 'New Teammate Onboarding',
        tasks: [
          { title: 'Grant System Access, Repos & API Keys', issueType: 'task', priority: 'urgent', storyPoints: 1, status: 'todo' },
          { title: 'Workspace Architecture & Codebase Walkthrough', issueType: 'task', priority: 'high', storyPoints: 2, status: 'todo' },
          { title: 'Assign First Good Issue / Starter Task', issueType: 'task', priority: 'medium', storyPoints: 3, status: 'todo' },
          { title: '30-Day Goal Setting & Milestone Alignment', issueType: 'task', priority: 'medium', storyPoints: 1, status: 'todo' },
        ],
      },
    };

    const selectedTemplate = PRESET_TEMPLATES[templateId] || PRESET_TEMPLATES.sprint_starter;

    const count = await TeamTask.countDocuments({ team: team._id });
    const prefix = team.name.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, '') || 'TSK';

    const createdTasks = await Promise.all(
      selectedTemplate.tasks.map((t, idx) => {
        const ticketNum = count + idx + 1;
        return TeamTask.create({
          team: team._id,
          organization: team.organization || null,
          title: t.title,
          ticketKey: `${prefix}-${ticketNum}`,
          ticketNumber: ticketNum,
          issueType: t.issueType,
          storyPoints: t.storyPoints,
          priority: t.priority,
          status: t.status,
          sprintStatus: 'active',
          sprintName: 'Sprint 1',
          createdBy: req.userId,
          activityLog: [
            {
              action: 'template_generated',
              user: req.user.name,
              details: `Generated from template "${selectedTemplate.name}"`,
              timestamp: new Date(),
            },
          ],
        });
      })
    );

    await logActivity({
      teamId: team._id,
      actor: req.user,
      action: 'applied_template',
      details: `Generated ${createdTasks.length} tasks from template "${selectedTemplate.name}"`,
    });

    return res.status(201).json({
      success: true,
      createdCount: createdTasks.length,
      data: createdTasks,
      message: `Created ${createdTasks.length} tasks from ${selectedTemplate.name}!`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to apply template.' });
  }
});

// @route   DELETE /api/teams/:teamId
// @desc    Delete team workspace (Owner only)
router.delete('/:teamId', async (req, res) => {
  try {
    const team = await Team.findById(req.params.teamId);
    if (!team) return res.status(404).json({ success: false, message: 'Team not found' });

    if (team.owner.toString() !== req.userId) {
      return res.status(403).json({ success: false, message: 'Only the team workspace owner can delete this workspace.' });
    }

    // Cascade wipe all data scoped to this team
    await Promise.all([
      TeamTask.deleteMany({ team: team._id }),
      ActivityLog.deleteMany({ team: team._id }),
      Announcement.deleteMany({ team: team._id }),
      noteStore.deleteMany({ team: team._id }),
      milestoneStore.deleteMany({ team: team._id }),
      notificationStore.deleteMany({ team: team._id }),
      Organization.updateMany({ teams: team._id }, { $pull: { teams: team._id } }),
    ]);

    await Team.findByIdAndDelete(team._id);

    // Invalidate caches
    await invalidateTeamCache(team._id);
    await invalidateUserCache(req.userId);
    if (Array.isArray(team.members)) {
      for (const m of team.members) {
        if (m.user) await invalidateUserCache(m.user.toString());
      }
    }

    return res.json({ success: true, message: `Team workspace "${team.name}" has been permanently deleted.` });
  } catch (err) {
    console.error('Error deleting team workspace:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete team workspace.' });
  }
});

export default router;
