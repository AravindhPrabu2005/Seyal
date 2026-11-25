import mongoose from 'mongoose';

const habitSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Habit name is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    frequency: {
      type: String,
      enum: ['daily', 'custom', 'weekly', 'monthly'],
      default: 'daily',
    },
    customDays: {
      type: [Number], // 0 for Sun, 1 for Mon, ..., 6 for Sat
      default: [0, 1, 2, 3, 4, 5, 6],
    },
    targetDaysPerWeek: {
      type: Number,
      default: 7,
      min: 1,
      max: 7,
    },
    color: {
      type: String,
      default: '#10b981', // emerald
    },
    icon: {
      type: String,
      default: 'check-circle',
    },
    completedDates: [
      {
        type: String, // format "YYYY-MM-DD"
      },
    ],
    streak: {
      type: Number,
      default: 0,
    },
    bestStreak: {
      type: Number,
      default: 0,
    },
    category: {
      type: String,
      default: 'Health',
    },
  },
  {
    timestamps: true,
  }
);

// High-performance compound index for habit streak tracking
habitSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.models.Habit || mongoose.model('Habit', habitSchema);
