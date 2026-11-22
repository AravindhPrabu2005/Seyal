import mongoose from 'mongoose';

const organizationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide an organization name'],
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      default: 'Centralized enterprise organization on Seyal.',
      maxlength: 500,
    },
    icon: {
      type: String,
      default: '🏢',
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    admins: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    teams: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Team',
      },
    ],
    settings: {
      allowCrossTeamTransfers: {
        type: Boolean,
        default: true,
      },
      allowLeadAnnouncements: {
        type: Boolean,
        default: true,
      },
    },
  },
  {
    timestamps: true,
  }
);

// High-performance indexes for organization ownership and admin lookups
organizationSchema.index({ owner: 1 });
organizationSchema.index({ admins: 1 });

export default mongoose.models.Organization || mongoose.model('Organization', organizationSchema);
