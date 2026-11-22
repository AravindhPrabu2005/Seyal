import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide your name'],
      trim: true,
      maxlength: 60,
    },
    email: {
      type: String,
      required: [true, 'Please provide an email address'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
    },
    password: {
      type: String,
      required: [true, 'Please provide a password'],
      minlength: 6,
    },
    avatar: {
      type: String,
      default: '',
    },
    coverImage: {
      type: String,
      default: '',
    },
    bio: {
      type: String,
      default: 'Productivity enthusiast using Seyal.',
    },
    timezone: {
      type: String,
      default: 'UTC',
    },
    plan: {
      type: String,
      enum: ['individual', 'team', 'enterprise'],
      default: 'individual',
    },
    role: {
      type: String,
      enum: ['user', 'sales', 'admin'],
      default: 'user',
    },
    storageUsedBytes: {
      type: Number,
      default: 0,
    },
    storageLimitBytes: {
      type: Number,
      default: 5368709120, // 5 GB default
    },
    totalPaidAmount: {
      type: Number,
      default: 0,
    },
    crmNotes: {
      type: String,
      default: '',
    },
    trialEndsAt: {
      type: Date,
      default: null,
    },
    preferences: {
      theme: {
        type: String,
        enum: ['dark', 'light', 'cyber', 'emerald', 'system'],
        default: 'dark',
      },
      soundEnabled: {
        type: Boolean,
        default: true,
      },
      soundVolume: {
        type: Number,
        default: 80,
      },
      pomodoroWorkTime: {
        type: Number,
        default: 25,
      },
      pomodoroShortBreak: {
        type: Number,
        default: 5,
      },
      pomodoroLongBreak: {
        type: Number,
        default: 15,
      },
      autoStartBreaks: {
        type: Boolean,
        default: false,
      },
      notificationsEnabled: {
        type: Boolean,
        default: true,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Performance Indexes for fast auth and admin lookups
userSchema.index({ plan: 1 });
userSchema.index({ role: 1 });

// Remove password from JSON serialization
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

export default mongoose.models.User || mongoose.model('User', userSchema);
