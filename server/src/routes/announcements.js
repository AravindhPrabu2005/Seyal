import express from 'express';
import Announcement from '../models/Announcement.js';
import Team from '../models/Team.js';
import Organization from '../models/Organization.js';
import { requireAuth } from '../middleware/auth.js';
import { logActivity } from './teams.js';

const router = express.Router();
router.use(requireAuth);

// @route   GET /api/announcements
// @desc    Get announcements for a team or organization
router.get('/', async (req, res) => {
  try {
    const { teamId, orgId } = req.query;
    const query = {};

    if (teamId) {
      query.$or = [{ team: teamId }, { scope: 'organization', organization: orgId }];
    } else if (orgId) {
      query.organization = orgId;
    }

    const announcements = await Announcement.find(query).sort({ isPinned: -1, createdAt: -1 });
    return res.json({ success: true, data: announcements });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to fetch announcements.' });
  }
});

// @route   POST /api/announcements
// @desc    Create an announcement (Team or Organization level)
router.post('/', async (req, res) => {
  try {
    const { title, content, scope, teamId, orgId, isPinned } = req.body;
    if (!title || !content) {
      return res.status(400).json({ success: false, message: 'Title and content are required.' });
    }

    // Role verification
    let authorRole = 'Team Lead';
    if (scope === 'organization' && orgId) {
      const org = await Organization.findById(orgId);
      if (!org) return res.status(404).json({ success: false, message: 'Organization not found' });
      const isOrgAdmin = org.owner.toString() === req.userId || org.admins.some((a) => a.toString() === req.userId);
      if (!isOrgAdmin) {
        return res.status(403).json({ success: false, message: 'Only Organization Admins can broadcast org-wide announcements.' });
      }
      authorRole = 'Org Admin';
    } else if (teamId) {
      const team = await Team.findById(teamId);
      if (!team) return res.status(404).json({ success: false, message: 'Team not found' });
      const member = team.members.find((m) => m.user?.toString() === req.userId);
      const isLeadOrAdmin = team.owner.toString() === req.userId || ['Admin', 'Team Lead'].includes(member?.role);
      if (!isLeadOrAdmin) {
        return res.status(403).json({ success: false, message: 'Only Team Leads and Admins can post team announcements.' });
      }
      authorRole = member?.role || 'Admin';
    }

    const newAnnouncement = await Announcement.create({
      title: title.trim(),
      content: content.trim(),
      scope: scope === 'organization' ? 'organization' : 'team',
      team: teamId || null,
      organization: orgId || null,
      author: {
        user: req.userId,
        name: req.user.name,
        avatar: req.user.avatar || '',
        role: authorRole,
      },
      isPinned: !!isPinned,
    });

    if (teamId) {
      await logActivity({
        teamId,
        actor: req.user,
        action: 'posted_announcement',
        details: `Posted announcement: "${newAnnouncement.title}".`,
        targetTitle: newAnnouncement.title,
      });
    }

    return res.status(201).json({ success: true, data: newAnnouncement, message: 'Announcement broadcasted!' });
  } catch (err) {
    console.error('Create announcement error:', err);
    return res.status(500).json({ success: false, message: 'Failed to create announcement.' });
  }
});

// @route   DELETE /api/announcements/:id
// @desc    Delete announcement
router.delete('/:id', async (req, res) => {
  try {
    const announcement = await Announcement.findById(req.params.id);
    if (!announcement) return res.status(404).json({ success: false, message: 'Announcement not found' });

    await Announcement.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: 'Announcement deleted.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to delete announcement.' });
  }
});

export default router;
