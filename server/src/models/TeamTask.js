import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    avatar: {
      type: String,
      default: '',
    },
    content: {
      type: String,
      required: [true, 'Comment content cannot be empty'],
      maxlength: 2000,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const attachmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    url: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      default: 'file',
    },
    size: {
      type: Number,
      default: 0,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const subtaskSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    completed: {
      type: Boolean,
      default: false,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true }
);

const labelSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    color: { type: String, default: 'indigo' },
  },
  { _id: false }
);

const linkedNoteSchema = new mongoose.Schema(
  {
    noteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Note',
      required: true,
    },
    title: {
      type: String,
      default: 'Linked Note',
    },
    linkedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const activityLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
    },
    user: {
      type: String,
      default: 'Team Member',
    },
    details: {
      type: String,
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const teamTaskSchema = new mongoose.Schema(
  {
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
      index: true,
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Please provide a task title'],
      trim: true,
      maxlength: 200,
    },
    ticketKey: {
      type: String,
      default: '',
    },
    ticketNumber: {
      type: Number,
      default: 0,
    },
    issueType: {
      type: String,
      enum: ['task', 'feature', 'bug', 'epic'],
      default: 'task',
      index: true,
    },
    storyPoints: {
      type: Number,
      default: null,
    },
    sprintStatus: {
      type: String,
      enum: ['active', 'backlog', 'completed'],
      default: 'active',
      index: true,
    },
    sprintName: {
      type: String,
      default: 'Sprint 1',
    },
    epicTitle: {
      type: String,
      default: '',
      maxlength: 100,
    },
    milestone: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Milestone',
      default: null,
      index: true,
    },
    milestoneTitle: {
      type: String,
      default: '',
      trim: true,
    },
    recurring: {
      isRecurring: { type: Boolean, default: false },
      frequency: {
        type: String,
        enum: ['daily', 'weekly', 'biweekly', 'monthly'],
        default: 'weekly',
      },
      nextDueDate: { type: Date, default: null },
    },
    blockedBy: [
      {
        taskId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'TeamTask',
        },
        ticketKey: {
          type: String,
          default: '',
        },
        title: {
          type: String,
          default: '',
        },
      },
    ],
    description: {
      type: String,
      default: '',
      maxlength: 3000,
    },
    status: {
      type: String,
      default: 'todo',
      index: true,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
      index: true,
    },
    deadline: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTo: {
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      name: {
        type: String,
        default: 'Unassigned',
      },
      email: {
        type: String,
        default: '',
      },
      avatar: {
        type: String,
        default: '',
      },
    },
    attachments: [attachmentSchema],
    subtasks: [subtaskSchema],
    labels: [labelSchema],
    linkedNotes: [linkedNoteSchema],
    timeSpentMinutes: {
      type: Number,
      default: 0,
    },
    activityLog: [activityLogSchema],
    comments: [commentSchema],
  },
  {
    timestamps: true,
  }
);

teamTaskSchema.index({ team: 1, createdAt: -1 });
teamTaskSchema.index({ team: 1, deadline: 1 });
teamTaskSchema.index({ team: 1, status: 1 });
teamTaskSchema.index({ team: 1, sprintStatus: 1 });
teamTaskSchema.index({ 'assignedTo.user': 1, status: 1 });
teamTaskSchema.index({ organization: 1, createdAt: -1 });
teamTaskSchema.index({ ticketKey: 1 });

export default mongoose.models.TeamTask || mongoose.model('TeamTask', teamTaskSchema);
