import mongoose from 'mongoose';

const alarmSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    label: {
      type: String,
      required: [true, 'Alarm label is required'],
      default: 'Alarm',
    },
    time: {
      type: String, // "07:30"
      required: [true, 'Time is required in HH:mm format'],
    },
    days: [
      {
        type: Number, // 0 = Sunday, 1 = Monday, etc.
      },
    ],
    isEnabled: {
      type: Boolean,
      default: true,
    },
    sound: {
      type: String,
      enum: ['chime', 'digital', 'bell', 'gentle'],
      default: 'bell',
    },
    snoozeCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// High-performance compound index for active alarms
alarmSchema.index({ userId: 1, isEnabled: 1 });

export default mongoose.models.Alarm || mongoose.model('Alarm', alarmSchema);
