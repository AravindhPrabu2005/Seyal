import express from 'express';
import Organization from '../models/Organization.js';
import Team from '../models/Team.js';
import TeamTask from '../models/TeamTask.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { logActivity } from './teams.js';
import { cacheRoute, invalidateOrgCache, invalidateUserCache } from '../services/cacheService.js';

const router = express.Router();
router.use(requireAuth);

// @route   GET /api/organizations
// @desc    Get user's organization(s) (Cached for 30s)
router.get('/', cacheRoute(30), async (req, res) => {
  try {
    const orgs = await Organization.find({
      $or: [{ owner: req.userId }, { admins: req.userId }],
    }).populate('teams').lean();
    return res.json({ success: true, data: orgs });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch organizations' });
  }
});

// @route   POST /api/organizations
// @desc    Create or initialize an enterprise organization
router.post('/', async (req, res) => {
  try {
    const { name, description, icon } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Organization name is required.' });
    }

    // Auto-upgrade user plan to enterprise if they are creating an enterprise organization!
    await User.findByIdAndUpdate(req.userId, { plan: 'enterprise' });

    const newOrg = await Organization.create({
      name: name.trim(),
      description: description?.trim() || 'Centralized enterprise workspace for multiple squads on Seyal.',
      icon: icon || '🏢',
      owner: req.userId,
      admins: [req.userId],
      teams: [],
    });

    await invalidateUserCache(req.userId);
    await invalidateOrgCache(newOrg._id);

    return res.status(201).json({
      success: true,
      data: newOrg,
      message: `Enterprise Organization "${newOrg.name}" initialized!`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to create organization.' });
  }
});

// @route   GET /api/organizations/:orgId/overview
// @desc    Centralized organization dashboard (teams, total members, velocity, cross-team stats)
router.get('/:orgId/overview', async (req, res) => {
  try {
    const org = await Organization.findById(req.params.orgId).populate({
      path: 'teams',
      populate: { path: 'members.user', select: 'name email avatar' },
    });
    if (!org) return res.status(404).json({ success: false, message: 'Organization not found' });

    const uid = req.userId.toString();
    const userEmail = (req.user?.email || '').toLowerCase().trim();
    const isOrgAdmin =
      org.owner?.toString() === uid ||
      (org.admins || []).some((a) => a.toString() === uid);
    const isOrgTeamMember = (org.teams || []).some(
      (t) =>
        t.owner?.toString() === uid ||
        (t.members || []).some(
          (m) =>
            (m.user && (m.user._id || m.user).toString() === uid) ||
            (m.email && m.email.toLowerCase().trim() === userEmail)
        )
    );
    if (!isOrgAdmin && !isOrgTeamMember) {
      return res.status(403).json({ success: false, message: 'Access denied. You do not belong to this organization.' });
    }

    const teams = org.teams || [];
    const teamIds = teams.map((t) => t._id);

    // Fetch all tasks across all teams
    const allTasks = await TeamTask.find({ team: { $in: teamIds } });

    // Deduplicate members across teams
    const allMembersMap = new Map();
    teams.forEach((t) => {
      (t.members || []).forEach((m) => {
        if (!allMembersMap.has(m.email)) {
          allMembersMap.set(m.email, {
            email: m.email,
            name: m.name || m.email,
            avatar: m.avatar,
            role: m.role,
            teamsCount: 1,
            teams: [t.name],
          });
        } else {
          const existing = allMembersMap.get(m.email);
          existing.teamsCount += 1;
          existing.teams.push(t.name);
        }
      });
    });

    // Cross-team productivity comparison stats
    const crossTeamComparison = teams.map((team) => {
      const teamTasks = allTasks.filter((t) => t.team.toString() === team._id.toString());
      const total = teamTasks.length;
      const done = teamTasks.filter((t) => t.status === 'done').length;
      const inProgress = teamTasks.filter((t) => t.status === 'in_progress').length;
      const urgent = teamTasks.filter((t) => t.priority === 'urgent').length;

      return {
        teamId: team._id,
        teamName: team.name,
        icon: team.icon || '👥',
        memberCount: team.members?.length || 0,
        totalTasks: total,
        completedTasks: done,
        inProgressTasks: inProgress,
        urgentTasks: urgent,
        velocityRate: total > 0 ? Math.round((done / total) * 100) : 100,
      };
    });

    const totalTasksCount = allTasks.length;
    const completedTasksCount = allTasks.filter((t) => t.status === 'done').length;

    return res.json({
      success: true,
      data: {
        organization: org,
        teams,
        totalTeams: teams.length,
        totalUniqueMembers: allMembersMap.size,
        membersDirectory: Array.from(allMembersMap.values()),
        totalTasks: totalTasksCount,
        completedTasks: completedTasksCount,
        overallVelocity: totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 100,
        crossTeamComparison,
      },
    });
  } catch (err) {
    console.error('Org overview error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch organization overview.' });
  }
});

// @route   POST /api/organizations/:orgId/teams
// @desc    Create a new team under the organization
router.post('/:orgId/teams', async (req, res) => {
  try {
    const { name, description, icon } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Team name is required.' });
    }

    const org = await Organization.findById(req.params.orgId);
    if (!org) return res.status(404).json({ success: false, message: 'Organization not found' });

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
      description: description?.trim() || `Department under ${org.name}.`,
      icon: icon || '👥',
      owner: req.userId,
      organization: org._id,
      members: [ownerMember],
    });

    org.teams.push(newTeam._id);
    await org.save();

    await logActivity({
      teamId: newTeam._id,
      orgId: org._id,
      actor: req.user,
      action: 'created_team',
      details: `Created new squad "${newTeam.name}" under ${org.name}.`,
      targetTitle: newTeam.name,
    });

    return res.status(201).json({ success: true, data: newTeam, message: `Squad "${newTeam.name}" created!` });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to add team to organization.' });
  }
});

// @route   POST /api/organizations/:orgId/transfer-member
// @desc    Transfer member between teams
router.post('/:orgId/transfer-member', async (req, res) => {
  try {
    const { fromTeamId, toTeamId, memberEmail, newRole } = req.body;
    if (!fromTeamId || !toTeamId || !memberEmail) {
      return res.status(400).json({ success: false, message: 'fromTeamId, toTeamId, and memberEmail are required.' });
    }

    const fromTeam = await Team.findById(fromTeamId);
    const toTeam = await Team.findById(toTeamId);
    if (!fromTeam || !toTeam) {
      return res.status(404).json({ success: false, message: 'Source or destination team not found.' });
    }

    const normalizedEmail = memberEmail.toLowerCase().trim();
    const sourceMember = fromTeam.members.find((m) => m.email === normalizedEmail);
    if (!sourceMember) {
      return res.status(404).json({ success: false, message: 'Member not found in source team.' });
    }

    // Check if destination already has member
    const existingInDest = toTeam.members.find((m) => m.email === normalizedEmail);
    if (!existingInDest) {
      toTeam.members.push({
        user: sourceMember.user,
        email: normalizedEmail,
        name: sourceMember.name,
        avatar: sourceMember.avatar,
        role: newRole || sourceMember.role || 'Member',
        status: sourceMember.status,
        joinedAt: new Date(),
      });
      await toTeam.save();
    }

    // Remove from source team
    fromTeam.members.pull({ _id: sourceMember._id });
    await fromTeam.save();

    await logActivity({
      teamId: toTeam._id,
      orgId: req.params.orgId,
      actor: req.user,
      action: 'transferred_member',
      details: `Transferred ${normalizedEmail} from "${fromTeam.name}" to "${toTeam.name}".`,
      targetTitle: normalizedEmail,
    });

    return res.json({
      success: true,
      message: `Transferred ${sourceMember.name || normalizedEmail} from "${fromTeam.name}" to "${toTeam.name}"!`,
    });
  } catch (err) {
    console.error('Transfer member error:', err);
    return res.status(500).json({ success: false, message: 'Failed to transfer member.' });
  }
});

// @route   POST /api/organizations/:orgId/assign-lead
// @desc    Appoint or invite a Team Lead / Manager to any squad under this enterprise org
router.post('/:orgId/assign-lead', async (req, res) => {
  try {
    const { teamId, email, name, role = 'Team Lead' } = req.body;
    if (!teamId || !email) {
      return res.status(400).json({ success: false, message: 'teamId and email are required.' });
    }

    const org = await Organization.findById(req.params.orgId);
    if (!org) return res.status(404).json({ success: false, message: 'Organization not found' });

    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ success: false, message: 'Squad/Team not found' });

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });

    const targetRole = ['Admin', 'Team Lead', 'Member'].includes(role) ? role : 'Team Lead';

    const existingMember = team.members.find((m) => m.email === normalizedEmail);
    if (existingMember) {
      existingMember.role = targetRole;
      if (name) existingMember.name = name.trim();
      if (existingUser && !existingMember.user) existingMember.user = existingUser._id;
    } else {
      team.members.push({
        user: existingUser ? existingUser._id : undefined,
        email: normalizedEmail,
        name: name?.trim() || existingUser?.name || normalizedEmail.split('@')[0],
        avatar: existingUser?.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(normalizedEmail)}`,
        role: targetRole,
        status: existingUser ? 'active' : 'invited',
        joinedAt: new Date(),
      });
    }

    await team.save();

    await logActivity({
      teamId: team._id,
      orgId: org._id,
      actor: req.user,
      action: 'appointed_lead',
      details: `Appointed ${normalizedEmail} as ${targetRole} for squad "${team.name}".`,
      targetTitle: team.name,
    });

    return res.json({
      success: true,
      data: team,
      message: `Appointed ${name || normalizedEmail} as ${targetRole} for "${team.name}"! 🎉`,
    });
  } catch (err) {
    console.error('Assign lead error:', err);
    return res.status(500).json({ success: false, message: 'Failed to appoint team lead/manager.' });
  }
});

// @route   PUT /api/organizations/:orgId/settings
// @desc    Update organization settings and permissions
router.put('/:orgId/settings', async (req, res) => {
  try {
    const { name, description, settings } = req.body;
    const org = await Organization.findById(req.params.orgId);
    if (!org) return res.status(404).json({ success: false, message: 'Organization not found' });

    if (name) org.name = name.trim();
    if (description !== undefined) org.description = description.trim();
    if (settings) org.settings = { ...org.settings, ...settings };

    await org.save();
    return res.json({ success: true, data: org, message: 'Organization settings updated.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update organization settings.' });
  }
});

export default router;
