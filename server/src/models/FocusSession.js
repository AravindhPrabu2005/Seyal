import mongoose from 'mongoose';

const focusSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['work', 'shortBreak', 'longBreak'],
      default: 'work',
    },
    durationMinutes: {
      type: Number,
      required: true,
    },
    plannedDurationMinutes: {
      type: Number,
      default: null,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    completed: {
      type: Boolean,
      default: true,
    },
    tag: {
      type: String,
      default: 'General',
    },
    notes: {
      type: String,
      default: '',
    },
    taskId: {
      type: String,
      default: null,
    },
    taskTitle: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// High-performance compound indexes for focus analytics queries
focusSessionSchema.index({ userId: 1, createdAt: -1 });
focusSessionSchema.index({ userId: 1, type: 1, createdAt: -1 });

export default mongoose.models.FocusSession || mongoose.model('FocusSession', focusSessionSchema);
