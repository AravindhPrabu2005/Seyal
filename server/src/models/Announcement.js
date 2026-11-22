import mongoose from 'mongoose';

const announcementSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please provide an announcement title'],
      trim: true,
      maxlength: 200,
    },
    content: {
      type: String,
      required: [true, 'Please provide announcement content'],
      maxlength: 5000,
    },
    scope: {
      type: String,
      enum: ['team', 'organization'],
      default: 'team',
    },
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
    author: {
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
      role: {
        type: String,
        default: 'Team Lead',
      },
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// High-performance compound indexes for team and organization broadcasts
announcementSchema.index({ team: 1, createdAt: -1 });
announcementSchema.index({ organization: 1, createdAt: -1 });

export default mongoose.models.Announcement || mongoose.model('Announcement', announcementSchema);
