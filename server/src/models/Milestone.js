import mongoose from 'mongoose';

const milestoneSchema = new mongoose.Schema(
  {
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Please provide a milestone title'],
      trim: true,
      maxlength: 150,
    },
    description: {
      type: String,
      default: '',
      maxlength: 1000,
    },
    targetDate: {
      type: Date,
      required: [true, 'Please provide a target delivery date'],
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['planning', 'in_progress', 'at_risk', 'completed', 'delayed'],
      default: 'in_progress',
      index: true,
    },
    color: {
      type: String,
      default: '#6366f1',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

milestoneSchema.index({ team: 1, targetDate: 1 });
milestoneSchema.index({ team: 1, status: 1 });

export default mongoose.models.Milestone || mongoose.model('Milestone', milestoneSchema);
