import mongoose from 'mongoose';

const activityLogSchema = new mongoose.Schema(
  {
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
      index: true,
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
      index: true,
    },
    actor: {
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
      name: {
        type: String,
        default: 'Team Member',
      },
      avatar: {
        type: String,
        default: '',
      },
    },
    action: {
      type: String,
      required: true,
      // e.g. 'created_task', 'assigned_task', 'completed_task', 'posted_announcement', 'invited_member', 'updated_role', 'transferred_member'
    },
    details: {
      type: String,
      required: true,
    },
    targetTitle: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// High-performance compound indexes for timeline auditing and feed queries
activityLogSchema.index({ team: 1, createdAt: -1 });
activityLogSchema.index({ organization: 1, createdAt: -1 });

export default mongoose.models.ActivityLog || mongoose.model('ActivityLog', activityLogSchema);
