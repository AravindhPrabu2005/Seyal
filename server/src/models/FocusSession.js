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

export default mongoose.models.FocusSession || mongoose.model('FocusSession', focusSessionSchema);
