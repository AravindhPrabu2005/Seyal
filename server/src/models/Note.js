import mongoose from 'mongoose';

const noteSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
      index: true,
    },
    title: {
      type: String,
      default: 'Untitled',
      trim: true,
    },
    content: {
      type: String,
      default: '',
    },
    icon: {
      type: String,
      default: '📝',
    },
    cover: {
      type: String,
      default: '',
    },
    folder: {
      type: String,
      default: '', // empty means unfiled / direct note
      trim: true,
    },
    category: {
      type: String,
      default: 'General',
    },
    color: {
      type: String,
      default: '#6366f1',
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
    isPublic: {
      type: Boolean,
      default: false,
      index: true,
    },
    publicPermission: {
      type: String,
      enum: ['view', 'edit'],
      default: 'view',
    },
    shareId: {
      type: String,
      default: null,
      index: true,
    },
    tags: [
      {
        type: String,
        trim: true,
      },
    ],
    collaborators: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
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
          enum: ['full', 'edit', 'view'], // 'full' (Full access), 'edit' (Can edit), 'view' (Can view)
          default: 'edit',
        },
        invitedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  {
    timestamps: true,
  }
);

// High-performance compound indexes for notes browsing, pinning, folders, and real-time collaboration
noteSchema.index({ userId: 1, updatedAt: -1 });
noteSchema.index({ userId: 1, isPinned: -1 });
noteSchema.index({ userId: 1, folder: 1 });
noteSchema.index({ team: 1, updatedAt: -1 });
noteSchema.index({ shareId: 1 }, { sparse: true });
noteSchema.index({ 'collaborators.email': 1 });

export default mongoose.models.Note || mongoose.model('Note', noteSchema);
