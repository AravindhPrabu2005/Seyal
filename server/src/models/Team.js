import mongoose from 'mongoose';

const teamMemberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    name: {
      type: String,
      default: '',
    },
    avatar: {
      type: String,
      default: '',
    },
    role: {
      type: String,
      enum: ['Admin', 'Team Lead', 'Member'],
      default: 'Member',
    },
    status: {
      type: String,
      enum: ['active', 'invited'],
      default: 'invited',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide a team workspace name'],
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      default: 'Collaborative team workspace on Seyal.',
      maxlength: 500,
    },
    icon: {
      type: String,
      default: '👥',
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
    members: [teamMemberSchema],
    settings: {
      allowMemberInvites: {
        type: Boolean,
        default: true,
      },
      defaultTaskView: {
        type: String,
        enum: ['kanban', 'list'],
        default: 'kanban',
      },
      customStatuses: {
        type: Array,
        default: [
          { id: 'todo', title: 'To Do', color: 'slate', isCompleted: false },
          { id: 'in_progress', title: 'In Progress', color: 'amber', isCompleted: false },
          { id: 'review', title: 'Under Review', color: 'purple', isCompleted: false },
          { id: 'done', title: 'Completed', color: 'emerald', isCompleted: true },
        ],
      },
    },
  },
  {
    timestamps: true,
  }
);

// High-performance compound indexes for team membership, ownership, and organization grouping
teamSchema.index({ owner: 1, isArchived: 1 });
teamSchema.index({ 'members.user': 1, isArchived: 1 });
teamSchema.index({ 'members.email': 1, isArchived: 1 });
teamSchema.index({ organization: 1, isArchived: 1 });

export default mongoose.models.Team || mongoose.model('Team', teamSchema);
