import mongoose from 'mongoose';

const todoSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Todo title is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    completed: {
      type: Boolean,
      default: false,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
    category: {
      type: String,
      default: 'General',
    },
    dueDate: {
      type: Date,
      default: null,
    },
    isMyDay: {
      type: Boolean,
      default: false,
    },
    isImportant: {
      type: Boolean,
      default: false,
    },
    reminderDate: {
      type: Date,
      default: null,
    },
    repeat: {
      type: String,
      enum: ['none', 'daily', 'weekdays', 'weekly', 'monthly', 'yearly'],
      default: 'none',
    },
    notes: {
      type: String,
      default: '',
    },
    subtasks: [
      {
        id: { type: String, required: true },
        text: { type: String, required: true },
        completed: { type: Boolean, default: false },
      },
    ],
    tags: [
      {
        type: String,
        trim: true,
      },
    ],
    focusMinutes: {
      type: Number,
      default: 0,
    },
    linkedNoteId: {
      type: String,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// High-performance compound indexes for user task filtering and sorting
todoSchema.index({ userId: 1, completed: 1 });
todoSchema.index({ userId: 1, isMyDay: 1 });
todoSchema.index({ userId: 1, dueDate: 1 });
todoSchema.index({ userId: 1, createdAt: -1 });
todoSchema.index({ userId: 1, priority: 1 });

export default mongoose.models.Todo || mongoose.model('Todo', todoSchema);
