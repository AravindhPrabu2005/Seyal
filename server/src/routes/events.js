import express from 'express';
import { eventStore } from '../services/storeService.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

// GET /api/events
router.get('/', async (req, res) => {
  try {
    const { teamId } = req.query;
    let query;
    if (teamId) {
      query = { team: teamId };
    } else {
      // Find events created by user OR where user is an attendee OR public team event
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
