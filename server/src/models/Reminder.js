import mongoose from 'mongoose';

const reminderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Reminder title is required'],
      trim: true,
    },
    notes: {
      type: String,
      default: '',
    },
    datetime: {
      type: Date,
      required: [true, 'Reminder datetime is required'],
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    category: {
      type: String,
      default: 'General',
    },
    isCompleted: {
      type: Boolean,
      default: false,
    },
    recurring: {
      type: String,
      enum: ['none', 'daily', 'weekly', 'monthly'],
      default: 'none',
    },
    notifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// High-performance compound indexes for upcoming reminders & schedule
reminderSchema.index({ userId: 1, datetime: 1 });
reminderSchema.index({ userId: 1, isCompleted: 1 });

export default mongoose.models.Reminder || mongoose.model('Reminder', reminderSchema);
