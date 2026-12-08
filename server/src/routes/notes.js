import express from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { noteStore, userStore } from '../services/storeService.js';
import { requireAuth } from '../middleware/auth.js';
import { cacheRoute } from '../services/cacheService.js';
import Note from '../models/Note.js';
import Team from '../models/Team.js';
import { logActivity } from './teams.js';
import { isMongoActive } from '../storage/dataStore.js';

const router = express.Router();

/**
 * Access resolution helper - supports Owners, Direct Collaborators, and Team Members
 */
const getNoteAccess = async (note, userId, userEmail = '', userTeamMap = null) => {
  if (!note) return null;
  const ownerId = note.userId ? (note.userId._id || note.userId).toString() : '';
  const currentUserId = userId ? userId.toString() : '';
  const email = (userEmail || '').toLowerCase().trim();

  // Note owner has full permissions
  if (ownerId && ownerId === currentUserId) {
    return {
      isOwner: true,
      role: 'owner',
      canEdit: true,
      canShare: true,
      canDelete: true,
    };
  }

  // Check direct collaborators
  const collaborators = note.collaborators || [];
  const collaborator = collaborators.find(
    (c) =>
      (c.userId && (c.userId._id || c.userId).toString() === currentUserId) ||
      (c.email && c.email.toLowerCase().trim() === email)
  );

  if (collaborator) {
    return {
      isOwner: false,
      role: collaborator.role || 'edit',
      canEdit: collaborator.role === 'full' || collaborator.role === 'edit',
      canShare: collaborator.role === 'full',
      canDelete: false,
    };
  }

  // Check team access if note belongs to a team workspace
  if (note.team) {
    const noteTeamId = (note.team._id || note.team).toString();
    let team = userTeamMap ? userTeamMap.get(noteTeamId) : null;
    if (!team && isMongoActive && Team) {
      try {
        team = await Team.findById(noteTeamId);
      } catch (e) {}
    }

    if (team) {
      const isTeamOwner = (team.owner?._id || team.owner)?.toString() === currentUserId;
      const member = (team.members || []).find(
        (m) =>
          (m.user && (m.user._id || m.user).toString() === currentUserId) ||
          (m.email && m.email.toLowerCase().trim() === email)
      );

      if (isTeamOwner || member) {
        const isAdminOrLead = isTeamOwner || (member && (member.role === 'Admin' || member.role === 'Team Lead'));
        return {
          isOwner: false,
          isTeamMember: true,
          teamName: team.name,
          teamId: team._id,
          role: isAdminOrLead ? 'lead' : (member?.role || 'Member'),
          canEdit: true,
          canShare: true,
          canDelete: Boolean(isAdminOrLead),
        };
      }
    }
  }

  // Public link with edit permissions granted by owner
  if (note.isPublic && note.publicPermission === 'edit') {
    return {
      isOwner: false,
      role: 'editor',
      canEdit: true,
      canShare: false,
      canDelete: false,
      isPublicEditor: true,
    };
  }

  return null;
};

// PUBLIC ROUTE (Web link - open for anonymous visitors or logged-in users)
// GET /api/notes/public/:shareId (Cached for 60s)
router.get(
  '/public/:shareId',
  cacheRoute(60, (req) => `public_note:${req.params.shareId}:${req.headers.authorization ? 'auth' : 'anon'}`),
  async (req, res) => {
  try {
    const { shareId } = req.params;
    const note = await noteStore.findOne({ shareId, isPublic: true });

    if (!note) {
      return res.status(404).json({
        success: false,
        message: 'This note is either private or does not exist.',
      });
    }

    let authorName = 'Seyal User';
    try {
      const author = await userStore.findById(note.userId);
      if (author) {
        authorName = author.name;
      }
    } catch (e) {
      // ignore
    }

    // Check optional authentication to calculate the viewer's exact access level
    let access = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const secret = process.env.JWT_SECRET || 'seyal_super_secret_jwt_token_key_productivity_2026';
        const decoded = jwt.verify(token, secret);
        const authUser = await userStore.findById(decoded.id);
        if (authUser) {
          access = await getNoteAccess(note, authUser._id || authUser.id, authUser.email);
        }
      } catch (e) {
        // invalid or expired token, proceed as anonymous
      }
    }

    if (!access) {
      access = {
        isOwner: false,
        role: note.publicPermission === 'edit' ? 'editor' : 'viewer',
        canEdit: Boolean(note.publicPermission === 'edit'),
        canShare: false,
        canDelete: false,
        isPublicViewer: true,
      };
    }

    return res.json({
      success: true,
      data: {
        ...(note.toObject ? note.toObject() : note),
        authorName,
        access,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// All following routes require authentication
router.use(requireAuth);

// GET /api/notes (Returns user's personal notes or team workspace notes)
router.get('/', async (req, res) => {
  try {
    const currentUserId = req.userId.toString();
    const userEmail = (req.user?.email || '').toLowerCase().trim();
    const { teamId, space } = req.query;

    // Fetch user's teams to check team memberships & map access
    let userTeams = [];
    if (isMongoActive && Team) {
      try {
        userTeams = await Team.find({
          $or: [
            { owner: req.userId },
            { 'members.user': req.userId },
            { 'members.email': userEmail },
          ],
        }).lean();
      } catch (err) {}
    }
    const userTeamIds = userTeams.map((t) => t._id);
    const userTeamMap = new Map(userTeams.map((t) => [t._id.toString(), t]));

    let allNotes = [];
    if (isMongoActive && Note) {
      const userTeamIdStrings = userTeams.map((t) => t._id.toString());
      let query = {};
      if (space === 'team') {
        if (teamId) {
          if (!userTeamIdStrings.includes(teamId.toString())) {
            return res.status(403).json({ success: false, message: 'Access denied: You are not a member of this team.' });
          }
          query = { team: teamId };
        } else {
          query = { team: { $in: userTeamIds } };
        }
      } else if (space === 'personal') {
        query = {
          team: null,
          $or: [
            { userId: req.userId },
            { 'collaborators.email': userEmail },
            { 'collaborators.userId': req.userId },
          ],
        };
      } else if (teamId) {
        if (!userTeamIdStrings.includes(teamId.toString())) {
          return res.status(403).json({ success: false, message: 'Access denied: You are not a member of this team.' });
        }
        query = { team: teamId };
      } else {
        // Return both personal and team notes if space not specified
        query = {
          $or: [
            {
              team: null,
              $or: [
                { userId: req.userId },
                { 'collaborators.email': userEmail },
                { 'collaborators.userId': req.userId },
              ],
            },
            { team: { $in: userTeamIds } },
          ],
        };
      }

      allNotes = await Note.find(query)
        .populate('userId', 'name email avatar')
        .populate('team', 'name icon')
        .sort({ updatedAt: -1 })
        .lean();
    } else {
      const rawNotes = await noteStore.find();
      allNotes = rawNotes.filter((n) => {
        const ownerId = n.userId ? (n.userId._id || n.userId).toString() : '';
        const isOwner = ownerId === currentUserId;
        const isCollaborator = (n.collaborators || []).some(
          (c) =>
            (c.email && c.email.toLowerCase().trim() === userEmail) ||
            (c.userId && (c.userId._id || c.userId).toString() === currentUserId)
        );

        if (space === 'team' || teamId) {
          if (teamId) return n.team && n.team.toString() === teamId;
          return Boolean(n.team);
        }
        if (space === 'personal') {
          return !n.team && (isOwner || isCollaborator);
        }
        return (!n.team && (isOwner || isCollaborator)) || Boolean(n.team);
      });
    }

    // Attach access metadata to each note
    const notesWithAccess = await Promise.all(
      allNotes.map(async (n) => {
        const noteObj = n.toObject ? n.toObject() : { ...n };
        const access = await getNoteAccess(n, req.userId, userEmail, userTeamMap);

        const owner = n.userId && typeof n.userId === 'object' ? n.userId : null;
        return {
          ...noteObj,
          access,
          ownerInfo: owner ? { name: owner.name, email: owner.email, avatar: owner.avatar } : null,
        };
      })
    );

    return res.json({ success: true, count: notesWithAccess.length, data: notesWithAccess });
  } catch (error) {
    console.error('Fetch notes error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/notes (Create Note in Personal Space or Team Workspace)
router.post('/', async (req, res) => {
  try {
    const { title, content, icon, cover, folder, category, color, isPinned, tags, teamId } = req.body;

    if (teamId) {
      if (!mongoose.Types.ObjectId.isValid(teamId)) {
        return res.status(400).json({ success: false, message: 'Invalid team ID format.' });
      }
      const userEmail = (req.user?.email || '').toLowerCase().trim();
      const team = await Team.findById(teamId);
      if (!team) {
        return res.status(404).json({ success: false, message: 'Team workspace not found.' });
      }
      const isMember =
        team.owner?.toString() === req.userId ||
        (team.members || []).some(
          (m) => (m.user && m.user.toString() === req.userId) || m.email === userEmail
        );
      if (!isMember) {
        return res.status(403).json({ success: false, message: 'Access denied: You are not a member of this team workspace.' });
      }
    }

    const note = await noteStore.create({
      userId: req.userId,
      team: teamId || null,
      title: title?.trim() || 'Untitled',
      content: content || '<p></p>',
      icon: icon || '📝',
      cover: cover || '',
      folder: folder?.trim() || '',
      category: category || 'General',
      color: color || '#6366f1',
      isPinned: Boolean(isPinned),
      isPublic: false,
      shareId: null,
      collaborators: [],
      tags: tags || [],
    });

    let populatedNote = note;
    if (isMongoActive && Note) {
      populatedNote = await Note.findById(note._id)
        .populate('userId', 'name email avatar')
        .populate('team', 'name icon');
    }

    const noteObj = populatedNote.toObject ? populatedNote.toObject() : { ...populatedNote };
    noteObj.access = {
      isOwner: true,
      role: 'owner',
      canEdit: true,
      canShare: true,
      canDelete: true,
    };

    return res.status(201).json({ success: true, data: noteObj });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/notes/:id (Get Note by ID with Access Resolution)
router.get('/:id', async (req, res) => {
  try {
    const note = await noteStore.findById(req.params.id);
    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    const currentUserId = req.userId ? req.userId.toString() : '';
    const userEmail = (req.user?.email || '').toLowerCase().trim();

    let userTeams = [];
    if (isMongoActive && Team && req.userId) {
      try {
        userTeams = await Team.find({
          $or: [
            { owner: req.userId },
            { 'members.user': req.userId },
            { 'members.email': userEmail },
          ],
        });
      } catch (err) {}
    }
    const userTeamMap = new Map(userTeams.map((t) => [t._id.toString(), t]));

    const access = await getNoteAccess(note, req.userId, userEmail, userTeamMap);

    // If no access and not public, deny
    if (!access && !note.isPublic) {
      return res.status(403).json({
        success: false,
        message: 'You do not have access to view this note.',
      });
    }

    let populatedNote = note;
    if (isMongoActive && Note) {
      populatedNote = await Note.findById(req.params.id)
        .populate('userId', 'name email avatar')
        .populate('team', 'name icon');
    }

    const noteObj = populatedNote.toObject ? populatedNote.toObject() : { ...populatedNote };
    noteObj.access = access || {
      isOwner: false,
      role: 'view',
      canEdit: false,
      canShare: false,
      canDelete: false,
      isPublicViewer: true,
    };

    return res.json({ success: true, data: noteObj });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/notes/:id (Update Note - Allowed if Owner, Collaborator, or Team Member)
router.put('/:id', async (req, res) => {
  try {
    const note = await noteStore.findById(req.params.id);
    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    const access = await getNoteAccess(note, req.userId, req.user?.email);
    if (!access || !access.canEdit) {
      return res.status(403).json({
        success: false,
        message: 'You have view-only access and cannot edit this note.',
      });
    }

    // Do not allow overwriting userId or collaborators directly via simple PUT
    const updates = { ...req.body };
    delete updates.userId;
    delete updates.collaborators;

    const updated = await noteStore.findByIdAndUpdate(req.params.id, updates, { new: true });
    let populatedNote = updated;
    if (isMongoActive && Note) {
      populatedNote = await Note.findById(req.params.id)
        .populate('userId', 'name email avatar')
        .populate('team', 'name icon');
    }

    const noteObj = populatedNote.toObject ? populatedNote.toObject() : { ...populatedNote };
    noteObj.access = access;

    return res.json({ success: true, data: noteObj });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/notes/:id/team (Share Note with Whole Team or Move to Personal Space)
router.patch('/:id/team', async (req, res) => {
  try {
    const { teamId } = req.body;
    const note = await noteStore.findById(req.params.id);
    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    const access = await getNoteAccess(note, req.userId, req.user?.email);
    if (!access || !access.canShare) {
      return res.status(403).json({ success: false, message: 'Permission denied to modify team sharing' });
    }

    let targetTeam = null;
    if (teamId) {
      if (isMongoActive && Team) {
        targetTeam = await Team.findById(teamId);
      }
      if (!targetTeam) {
        return res.status(404).json({ success: false, message: 'Specified team not found' });
      }

      // Check if user is member/owner of target team
      const currentUserId = req.userId.toString();
      const userEmail = (req.user?.email || '').toLowerCase().trim();
      const isOwner = (targetTeam.owner?._id || targetTeam.owner)?.toString() === currentUserId;
      const isMember = (targetTeam.members || []).some(
        (m) =>
          (m.user && (m.user._id || m.user).toString() === currentUserId) ||
          (m.email && m.email.toLowerCase().trim() === userEmail)
      );

      if (!isOwner && !isMember) {
        return res.status(403).json({ success: false, message: 'You are not a member of this team' });
      }
    }

    const updated = await noteStore.findByIdAndUpdate(
      req.params.id,
      { team: teamId || null },
      { new: true }
    );

    let populatedNote = updated;
    if (isMongoActive && Note) {
      populatedNote = await Note.findById(req.params.id)
        .populate('userId', 'name email avatar')
        .populate('team', 'name icon');
    }

    const noteObj = populatedNote.toObject ? populatedNote.toObject() : { ...populatedNote };
    noteObj.access = await getNoteAccess(populatedNote, req.userId, req.user?.email);

    if (targetTeam) {
      await logActivity({
        teamId: targetTeam._id,
        orgId: targetTeam.organization || null,
        actor: req.user,
        action: 'shared_note',
        details: `Shared note "${note.title}" with the entire team workspace.`,
        targetTitle: note.title,
      });
    }

    return res.json({
      success: true,
      data: noteObj,
      message: targetTeam
        ? `Shared note with team "${targetTeam.name}"! All team members now have access.`
        : 'Note moved to your Personal Space (Private).',
    });
  } catch (error) {
    console.error('Share note with team error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/notes/:id/collaborators (Invite Collaborator)
router.post('/:id/collaborators', async (req, res) => {
  try {
    const { email, role = 'edit' } = req.body;
    if (!email || !email.trim()) {
      return res.status(400).json({ success: false, message: 'Email address is required' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const note = await noteStore.findById(req.params.id);
    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    const access = await getNoteAccess(note, req.userId, req.user?.email);
    if (!access || !access.canShare) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to invite collaborators to this note.',
      });
    }

    const ownerId = note.userId ? (note.userId._id || note.userId).toString() : '';
    if (normalizedEmail === (req.user?.email || '').toLowerCase().trim()) {
      return res.status(400).json({ success: false, message: 'You are already the owner of this note.' });
    }

    // Lookup user in Seyal to populate profile
    let invitedUser = null;
    try {
      invitedUser = await userStore.findOne({ email: normalizedEmail });
    } catch (e) {}

    const collaborators = Array.isArray(note.collaborators) ? [...note.collaborators] : [];
    const existingIndex = collaborators.findIndex(
      (c) => c.email && c.email.toLowerCase().trim() === normalizedEmail
    );

    const collaboratorData = {
      userId: invitedUser ? (invitedUser._id || invitedUser.id) : null,
      email: normalizedEmail,
      name: invitedUser?.name || normalizedEmail.split('@')[0],
      avatar: invitedUser?.avatar || '',
      role: ['full', 'edit', 'view'].includes(role) ? role : 'edit',
      invitedAt: new Date(),
    };

    if (existingIndex >= 0) {
      collaborators[existingIndex] = {
        ...collaborators[existingIndex],
        ...collaboratorData,
      };
    } else {
      collaborators.push(collaboratorData);
    }

    const updated = await noteStore.findByIdAndUpdate(
      req.params.id,
      { collaborators },
      { new: true }
    );

    const noteObj = updated.toObject ? updated.toObject() : { ...updated };
    noteObj.access = access;

    return res.json({
      success: true,
      data: noteObj,
      message: `Invited ${collaboratorData.name} with "${collaboratorData.role === 'full' ? 'Full access' : collaboratorData.role === 'edit' ? 'Can edit' : 'Can view'}" access!`,
    });
  } catch (error) {
    console.error('Invite collaborator error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/notes/:id/collaborators/:email (Update collaborator role)
router.patch('/:id/collaborators/:email', async (req, res) => {
  try {
    const { role } = req.body;
    const targetEmail = decodeURIComponent(req.params.email).toLowerCase().trim();

    const note = await noteStore.findById(req.params.id);
    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    const access = await getNoteAccess(note, req.userId, req.user?.email);
    if (!access || !access.canShare) {
      return res.status(403).json({ success: false, message: 'Permission denied' });
    }

    const collaborators = Array.isArray(note.collaborators) ? [...note.collaborators] : [];
    const index = collaborators.findIndex(
      (c) => c.email && c.email.toLowerCase().trim() === targetEmail
    );

    if (index === -1) {
      return res.status(404).json({ success: false, message: 'Collaborator not found on this note' });
    }

    collaborators[index].role = ['full', 'edit', 'view'].includes(role) ? role : 'edit';

    const updated = await noteStore.findByIdAndUpdate(
      req.params.id,
      { collaborators },
      { new: true }
    );

    const noteObj = updated.toObject ? updated.toObject() : { ...updated };
    noteObj.access = access;

    return res.json({ success: true, data: noteObj, message: 'Collaborator permissions updated' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/notes/:id/collaborators/:email (Remove collaborator access)
router.delete('/:id/collaborators/:email', async (req, res) => {
  try {
    const targetEmail = decodeURIComponent(req.params.email).toLowerCase().trim();
    const note = await noteStore.findById(req.params.id);
    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    const access = await getNoteAccess(note, req.userId, req.user?.email);
    const isSelfRemoval = (req.user?.email || '').toLowerCase().trim() === targetEmail;

    if (!access || (!access.canShare && !isSelfRemoval)) {
      return res.status(403).json({ success: false, message: 'Permission denied to remove collaborator' });
    }

    const collaborators = (note.collaborators || []).filter(
      (c) => c.email && c.email.toLowerCase().trim() !== targetEmail
    );

    const updated = await noteStore.findByIdAndUpdate(
      req.params.id,
      { collaborators },
      { new: true }
    );

    const noteObj = updated.toObject ? updated.toObject() : { ...updated };
    noteObj.access = access;

    return res.json({ success: true, data: noteObj, message: 'Collaborator access removed' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/notes/:id/pin - toggle pinned status
router.patch('/:id/pin', async (req, res) => {
  try {
    const note = await noteStore.findById(req.params.id);
    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    const access = await getNoteAccess(note, req.userId, req.user?.email);
    if (!access || !access.canEdit) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to pin or unpin this note.',
      });
    }

    const updated = await noteStore.findByIdAndUpdate(
      req.params.id,
      { isPinned: !note.isPinned },
      { new: true }
    );
    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/notes/:id/share - toggle public web link & permissions
router.patch('/:id/share', async (req, res) => {
  try {
    const { isPublic, publicPermission } = req.body;
    const note = await noteStore.findById(req.params.id);
    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    const access = await getNoteAccess(note, req.userId, req.user?.email);
    if (!access || !access.canShare) {
      return res.status(403).json({ success: false, message: 'Permission denied to publish note' });
    }

    let shareId = note.shareId;
    if (isPublic && !shareId) {
      shareId = 'n_' + crypto.randomBytes(6).toString('hex');
    }

    const updateFields = {
      isPublic: Boolean(isPublic),
      shareId: isPublic ? shareId : note.shareId,
    };
    if (publicPermission && ['view', 'edit'].includes(publicPermission)) {
      updateFields.publicPermission = publicPermission;
    }

    const updated = await noteStore.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true }
    );

    const noteObj = updated.toObject ? updated.toObject() : { ...updated };
    noteObj.access = access;

    return res.json({ success: true, data: noteObj });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/notes/:id (Delete note - Only Owner or Team Lead)
router.delete('/:id', async (req, res) => {
  try {
    const note = await noteStore.findById(req.params.id);
    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    const access = await getNoteAccess(note, req.userId, req.user?.email);
    if (!access || !access.canDelete) {
      return res.status(403).json({
        success: false,
        message: 'Only the note owner or team lead can permanently delete this note.',
      });
    }

    await noteStore.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: 'Note deleted permanently' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
