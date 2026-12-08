import express from 'express';
import mongoose from 'mongoose';
import { eventStore } from '../services/storeService.js';
import { requireAuth } from '../middleware/auth.js';
import Team from '../models/Team.js';
import { isMongoActive } from '../storage/dataStore.js';

const router = express.Router();
router.use(requireAuth);

const isUserTeamMember = async (teamId, userId, userEmail = '') => {
  if (!teamId) return true;
  if (!isMongoActive || !Team) return false;
  if (!mongoose.Types.ObjectId.isValid(teamId)) return false;
  const team = await Team.findById(teamId).lean();
  if (!team) return null;
  const uid = userId.toString();
  const email = (userEmail || '').toLowerCase().trim();
  return (
    team.owner?.toString() === uid ||
    (team.members || []).some(
      (m) => (m.user && m.user.toString() === uid) || (m.email && m.email.toLowerCase().trim() === email)
    )
  );
};

// GET /api/events
router.get('/', async (req, res) => {
  try {
    const { teamId } = req.query;
    let query;
    if (teamId) {
      const access = await isUserTeamMember(teamId, req.userId, req.user?.email);
      if (access === null) {
        return res.status(404).json({ success: false, message: 'Team workspace not found' });
      }
      if (!access) {
        return res.status(403).json({ success: false, message: 'Access denied: You are not a member of this team workspace.' });
      }
      query = { team: teamId };
    } else {
      // Find events created by user OR where user is an attendee
      query = {
        $or: [
          { userId: req.userId },
          { 'attendees.userId': req.userId },
          { 'attendees.email': req.user?.email },
        ],
      };
    }
    const events = await eventStore.find(query);
    return res.json({ success: true, count: events.length, data: events });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/events
router.post('/', async (req, res) => {
  try {
    const {
      title,
      description,
      startDate,
      endDate,
      allDay,
      category,
      color,
      location,
      teamId,
      noteId,
      meetingType,
      meetingUrl,
      roomLocation,
      agenda,
      attendees,
      reminderMinutes,
      alarmAtStart,
    } = req.body;

    if (!title || !startDate) {
      return res.status(400).json({ success: false, message: 'Title and start date are required' });
    }

    if (teamId) {
      const access = await isUserTeamMember(teamId, req.userId, req.user?.email);
      if (access === null) {
        return res.status(404).json({ success: false, message: 'Team workspace not found' });
      }
      if (!access) {
        return res.status(403).json({ success: false, message: 'Access denied: You are not a member of this team workspace.' });
      }
    }

    const event = await eventStore.create({
      userId: req.userId,
      team: teamId || null,
      title: title.trim(),
      description: description || '',
      startDate: new Date(startDate),
      endDate: endDate ? new Date(endDate) : new Date(new Date(startDate).getTime() + 60 * 60 * 1000),
      allDay: Boolean(allDay),
      category: category || (meetingType && meetingType !== 'none' ? 'Meeting' : 'Work'),
      color: color || (meetingType === 'online' ? '#06b6d4' : meetingType === 'offline' ? '#f59e0b' : '#6366f1'),
      location: location || roomLocation || '',
      noteId: noteId || null,
      meetingType: meetingType || 'none',
      meetingUrl: meetingUrl || '',
      roomLocation: roomLocation || '',
      agenda: agenda || [],
      attendees: attendees || [],
      reminderMinutes: Number(reminderMinutes) || 15,
      alarmAtStart: Boolean(alarmAtStart),
    });

    return res.status(201).json({ success: true, data: event });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/events/:id/rsvp - update attendee RSVP
router.patch('/:id/rsvp', async (req, res) => {
  try {
    const { rsvp } = req.body;
    if (!['going', 'tentative', 'declined'].includes(rsvp)) {
      return res.status(400).json({ success: false, message: 'Valid RSVP status required' });
    }

    const event = await eventStore.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    let attendees = [...(event.attendees || [])];
    const userIdx = attendees.findIndex(
      (a) => a.userId === req.userId || a.email === req.user?.email
    );

    if (userIdx !== -1) {
      attendees[userIdx].rsvp = rsvp;
    } else {
      attendees.push({
        userId: req.userId,
        name: req.user?.name || 'Team Member',
        email: req.user?.email || '',
        rsvp,
      });
    }

    const updated = await eventStore.findByIdAndUpdate(
      req.params.id,
      { attendees },
      { new: true }
    );
    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/events/:id
router.put('/:id', async (req, res) => {
  try {
    const event = await eventStore.findById(req.params.id);
    if (!event || event.userId.toString() !== req.userId) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    const updated = await eventStore.findByIdAndUpdate(req.params.id, req.body, { new: true });
    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/events/:id
router.delete('/:id', async (req, res) => {
  try {
    const event = await eventStore.findById(req.params.id);
    if (!event || event.userId.toString() !== req.userId) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    await eventStore.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: 'Event deleted' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
