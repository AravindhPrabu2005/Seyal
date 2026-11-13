import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { userStore, todoStore, habitStore, noteStore, reminderStore, alarmStore, eventStore, focusStore } from '../services/storeService.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'seyal_super_secret_jwt_token_key_productivity_2026';

const generateToken = (id) => {
  return jwt.sign({ id }, JWT_SECRET, { expiresIn: '30d' });
};

// Clear all user data endpoint (used for clean-slate reset)
export const clearUserData = async (userId) => {
  try {
    const idStr = userId.toString();
    const [allTodos, allHabits, allNotes, allReminders, allAlarms, allEvents, allFocus] = await Promise.all([
      todoStore.find({ userId: idStr }),
      habitStore.find({ userId: idStr }),
      noteStore.find({ userId: idStr }),
      reminderStore.find({ userId: idStr }),
      alarmStore.find({ userId: idStr }),
      eventStore.find({ userId: idStr }),
      focusStore.find({ userId: idStr }),
    ]);

    await Promise.all([
      ...allTodos.map((t) => todoStore.findByIdAndDelete(t._id)),
      ...allHabits.map((h) => habitStore.findByIdAndDelete(h._id)),
      ...allNotes.map((n) => noteStore.findByIdAndDelete(n._id)),
      ...allReminders.map((r) => reminderStore.findByIdAndDelete(r._id)),
      ...allAlarms.map((a) => alarmStore.findByIdAndDelete(a._id)),
      ...allEvents.map((e) => eventStore.findByIdAndDelete(e._id)),
      ...allFocus.map((f) => focusStore.findByIdAndDelete(f._id)),
    ]);
  } catch (err) {
    console.error('Error clearing user data:', err.message);
  }
};

// @route   POST /api/auth/register
// @desc    Register a new user (Clean slate, zero pre-filled items)
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, plan } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email, and password.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await userStore.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await userStore.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}&backgroundColor=0f172a,6366f1,06b6d4`,
      bio: 'Using Seyal to execute with focus.',
      plan: ['individual', 'team', 'enterprise'].includes(plan) ? plan : 'individual',
      preferences: {
        theme: 'light', // Default to clean white-based light theme
        soundEnabled: true,
        soundVolume: 80,
        pomodoroWorkTime: 25,
        pomodoroShortBreak: 5,
        pomodoroLongBreak: 15,
        autoStartBreaks: false,
        notificationsEnabled: true,
      },
    });

    const token = generateToken(newUser._id || newUser.id);
    const userJson = { ...(newUser.toObject ? newUser.toObject() : newUser) };
    delete userJson.password;

    return res.status(201).json({
      success: true,
      token,
      user: userJson,
      message: 'Registration successful! Welcome to Seyal.',
    });
  } catch (error) {
    console.error('Register error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error during registration.',
    });
  }
});

// @route   POST /api/auth/login
// @desc    Authenticate user & get token
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both email and password.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Dedicated Sales Team Auto-Provisioning & Login
    if (normalizedEmail === 'sales@email.com' && password === 'sales@123') {
      let salesUser = await userStore.findOne({ email: 'sales@email.com' });
      if (!salesUser) {
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash('sales@123', salt);
        salesUser = await userStore.create({
          name: 'Sales & Growth Team',
          email: 'sales@email.com',
          password: hashedPassword,
          role: 'sales',
          plan: 'enterprise',
          avatar: 'https://api.dicebear.com/7.x/initials/svg?seed=Sales&backgroundColor=6366f1,06b6d4',
          bio: 'Seyal Sales, CRM & Revenue Operations',
          storageLimitBytes: 107374182400, // 100 GB
          preferences: {
            theme: 'dark',
            notificationsEnabled: true,
          },
        });
      } else {
        // Ensure role is sales and password matches sales@123
        const isMatch = await bcrypt.compare(password, salesUser.password);
        if (!isMatch || salesUser.role !== 'sales') {
          const salt = await bcrypt.genSalt(10);
          const hashedPassword = await bcrypt.hash('sales@123', salt);
          await userStore.findByIdAndUpdate(salesUser._id || salesUser.id, {
            password: hashedPassword,
            role: 'sales',
          });
          salesUser = await userStore.findOne({ email: 'sales@email.com' });
        }
      }

      const token = generateToken(salesUser._id || salesUser.id);
      const userJson = { ...(salesUser.toObject ? salesUser.toObject() : salesUser) };
      delete userJson.password;
      userJson.role = 'sales';

      return res.json({
        success: true,
        token,
        user: userJson,
        message: 'Welcome to Seyal Sales & CRM Hub.',
      });
    }

    const user = await userStore.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = generateToken(user._id || user.id);
    const userJson = { ...(user.toObject ? user.toObject() : user) };
    delete userJson.password;

    return res.json({
      success: true,
      token,
      user: userJson,
      message: 'Logged in successfully.',
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error during login.',
    });
  }
});

// @route   POST /api/auth/clear-data
// @desc    Clear all user data for current user (todos, notes, habits, etc.)
router.post('/clear-data', requireAuth, async (req, res) => {
  try {
    await clearUserData(req.userId);
    return res.json({ success: true, message: 'All workspace data cleared successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to clear data.' });
  }
});

// @route   GET /api/auth/me
// @desc    Get current user profile
router.get('/me', requireAuth, async (req, res) => {
  try {
    const userJson = { ...(req.user.toObject ? req.user.toObject() : req.user) };
    delete userJson.password;
    if (userJson.email === 'sales@email.com') {
      userJson.role = 'sales';
    }
    return res.json({ success: true, user: userJson });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// @route   PUT /api/auth/profile
// @desc    Update user profile details or preferences
router.put('/profile', requireAuth, async (req, res) => {
  try {
    const { name, bio, avatar, coverImage, timezone, preferences, plan } = req.body;
    const updates = {};
    if (name) updates.name = name.trim();
    if (bio !== undefined) updates.bio = bio;
    if (avatar !== undefined) updates.avatar = avatar;
    if (coverImage !== undefined) updates.coverImage = coverImage;
    if (timezone !== undefined) updates.timezone = timezone;
    if (plan && ['individual', 'team', 'enterprise'].includes(plan)) updates.plan = plan;
    if (preferences) {
      updates.preferences = {
        ...(req.user.preferences || {}),
        ...preferences,
      };
    }

    const updatedUser = await userStore.findByIdAndUpdate(req.userId, updates, { new: true });
    const userJson = { ...(updatedUser.toObject ? updatedUser.toObject() : updatedUser) };
    delete userJson.password;

    return res.json({
      success: true,
      user: userJson,
      message: 'Profile updated successfully.',
    });
  } catch (error) {
    console.error('Profile update error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update profile.' });
  }
});

// @route   PUT /api/auth/plan
// @desc    Choose or switch user plan (individual, team, enterprise)
router.put('/plan', requireAuth, async (req, res) => {
  try {
    const { plan } = req.body;
    if (!['individual', 'team', 'enterprise'].includes(plan)) {
      return res.status(400).json({ success: false, message: 'Invalid plan selected. Choose individual, team, or enterprise.' });
    }

    const updatedUser = await userStore.findByIdAndUpdate(req.userId, { plan }, { new: true });
    const userJson = { ...(updatedUser.toObject ? updatedUser.toObject() : updatedUser) };
    delete userJson.password;

    const planTitles = {
      individual: 'Individual Plan',
      team: 'Team Plan (Single Team)',
      enterprise: 'Enterprise Plan (Multiple Teams)',
    };

    return res.json({
      success: true,
      user: userJson,
      message: `Switched to ${planTitles[plan] || plan}! Full workspace features unlocked.`,
    });
  } catch (error) {
    console.error('Plan update error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update plan.' });
  }
});

// @route   PUT /api/auth/change-password
// @desc    Change password
router.put('/change-password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current and new password required.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
    }

    const user = await userStore.findById(req.userId);
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Incorrect current password.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);
    await userStore.findByIdAndUpdate(req.userId, { password: hashedPassword });

    return res.json({ success: true, message: 'Password changed successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to change password.' });
  }
});

export default router;
