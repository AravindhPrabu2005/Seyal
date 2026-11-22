import mongoose from 'mongoose';

const calendarEventSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Event title is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    allDay: {
      type: Boolean,
      default: false,
    },
    category: {
      type: String,
      default: 'Work',
    },
    color: {
      type: String,
      default: '#6366f1', // indigo
    },
    location: {
      type: String,
      default: '',
    },
    noteId: {
      type: String,
      default: null,
    },
    meetingType: {
      type: String,
      enum: ['none', 'online', 'offline'],
      default: 'none',
    },
    meetingUrl: {
      type: String,
      default: '',
    },
    roomLocation: {
      type: String,
      default: '',
    },
    agenda: [
      {
        type: String,
      },
    ],
    attendees: [
      {
        userId: { type: String },
        name: { type: String },
        email: { type: String },
        rsvp: {
          type: String,
          enum: ['going', 'tentative', 'declined', 'pending'],
          default: 'pending',
        },
      },
    ],
    reminderMinutes: {
      type: Number,
      default: 15,
    },
    alarmAtStart: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// High-performance compound indexes for personal and team calendar queries
calendarEventSchema.index({ userId: 1, startDate: 1, endDate: 1 });
calendarEventSchema.index({ team: 1, startDate: 1, endDate: 1 });

export default mongoose.models.CalendarEvent || mongoose.model('CalendarEvent', calendarEventSchema);
