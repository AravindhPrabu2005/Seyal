import mongoose from 'mongoose';

const deletionFeedbackSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    userName: {
      type: String,
      default: 'Anonymous User',
      trim: true,
    },
    userEmail: {
      type: String,
      default: '',
      trim: true,
      lowercase: true,
    },
    userPlan: {
      type: String,
      enum: ['individual', 'team', 'enterprise'],
      default: 'individual',
    },
    reason: {
      type: String,
      required: [true, 'Please provide a reason for account deletion'],
      trim: true,
    },
    feedback: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000,
    },
    dataSummary: {
      notesCount: { type: Number, default: 0 },
      todosCount: { type: Number, default: 0 },
      habitsCount: { type: Number, default: 0 },
      remindersCount: { type: Number, default: 0 },
      alarmsCount: { type: Number, default: 0 },
      eventsCount: { type: Number, default: 0 },
      focusCount: { type: Number, default: 0 },
      teamsOwned: { type: Number, default: 0 },
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for rapid sales analytics & churn filtering
deletionFeedbackSchema.index({ createdAt: -1, reason: 1 });
deletionFeedbackSchema.index({ userPlan: 1, createdAt: -1 });

export default mongoose.models.DeletionFeedback || mongoose.model('DeletionFeedback', deletionFeedbackSchema);
