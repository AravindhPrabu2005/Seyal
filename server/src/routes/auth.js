import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { userStore, todoStore, habitStore, noteStore, reminderStore, alarmStore, eventStore, focusStore, deletionFeedbackStore, notificationStore, milestoneStore } from '../services/storeService.js';
import { requireAuth } from '../middleware/auth.js';
import { cacheRoute, invalidateUserCache, invalidateTeamCache } from '../services/cacheService.js';
import Team from '../models/Team.js';
import TeamTask from '../models/TeamTask.js';
import Announcement from '../models/Announcement.js';
import ActivityLog from '../models/ActivityLog.js';
import Organization from '../models/Organization.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'seyal_super_secret_jwt_token_key_productivity_2026';

const generateToken = (id) => {
  return jwt.sign({ id }, JWT_SECRET, { expiresIn: '30d' });
};

// Clear all user data endpoint (used for clean-slate reset)
export const clearUserData = async (userId) => {
  try {
    const idStr = userId.toString();
    await Promise.all([
      todoStore.deleteMany({ userId: idStr }),
      habitStore.deleteMany({ userId: idStr }),
      noteStore.deleteMany({ userId: idStr }),
      reminderStore.deleteMany({ userId: idStr }),
      alarmStore.deleteMany({ userId: idStr }),
      eventStore.deleteMany({ userId: idStr }),
      focusStore.deleteMany({ userId: idStr }),
      notificationStore.deleteMany({ recipient: idStr }),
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

// @route   POST /api/auth/demo
// @desc    Instant Demo Login (for frictionless evaluation & testing)
router.post('/demo', async (req, res) => {
  try {
    const demoEmail = 'demo@seyal.app';
    let user = await userStore.findOne({ email: demoEmail });
    if (!user) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash('DemoPassword123!', salt);
      user = await userStore.create({
        name: 'Demo Explorer',
        email: demoEmail,
        password: hashedPassword,
        plan: 'team',
        role: 'user',
        preferences: { theme: 'dark', notificationsEnabled: true },
      });
    }

    const token = generateToken(user._id || user.id);
    const userJson = { ...(user.toObject ? user.toObject() : user) };
    delete userJson.password;

    return res.json({
      success: true,
      token,
      user: userJson,
      message: 'Demo login successful! Welcome to Seyal.',
    });
  } catch (err) {
    console.error('Demo login error:', err);
    return res.status(500).json({ success: false, message: 'Demo login failed: ' + err.message });
  }
});

// @route   POST /api/auth/clear-data
// @desc    Clear all user data for current user (todos, notes, habits, etc.)
router.post('/clear-data', requireAuth, async (req, res) => {
  try {
    await clearUserData(req.userId);
    await invalidateUserCache(req.userId);
    return res.json({ success: true, message: 'All workspace data cleared successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to clear data.' });
  }
});

// @route   GET /api/auth/me
// @desc    Get current user profile (Cached for 60s)
router.get('/me', requireAuth, cacheRoute(60), async (req, res) => {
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
    await invalidateUserCache(req.userId);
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
    const { plan, keepTeamId } = req.body;
    if (!['individual', 'team', 'enterprise'].includes(plan)) {
      return res.status(400).json({ success: false, message: 'Invalid plan selected. Choose individual, team, or enterprise.' });
    }

    const currentUser = await userStore.findById(req.userId);
    const prevPlan = currentUser?.plan || 'individual';

    // 1. Controlled Downgrade: Enterprise -> Team (Consolidate multiple squads into 1 single team workspace)
    if (prevPlan === 'enterprise' && plan === 'team') {
      const ownedTeams = await Team.find({ owner: req.userId });
      const activeOwnedTeams = ownedTeams.filter((t) => !t.isArchived);

      if (activeOwnedTeams.length > 1) {
        if (!keepTeamId) {
          return res.status(400).json({
            success: false,
            requiresTeamSelection: true,
            ownedTeams: activeOwnedTeams.map((t) => ({
              id: t._id,
              name: t.name,
              icon: t.icon || '👥',
              memberCount: t.members?.length || 1,
            })),
            message: 'Your Enterprise account manages multiple team squads. Please select which single team to keep active on the Team Plan.',
          });
        }

        // Validate selected team
        const targetTeam = activeOwnedTeams.find((t) => t._id.toString() === keepTeamId.toString());
        if (!targetTeam) {
          return res.status(400).json({ success: false, message: 'Selected team workspace was not found in your organization.' });
        }

        // Keep target team standalone and unarchived; safely archive the remaining teams
        for (const t of ownedTeams) {
          if (t._id.toString() === keepTeamId.toString()) {
            await Team.findByIdAndUpdate(t._id, { organization: null, isArchived: false });
          } else {
            await Team.findByIdAndUpdate(t._id, { isArchived: true });
          }
        }
      } else if (activeOwnedTeams.length === 1) {
        // Only 1 team exists: Detach from org to standalone team workspace
        await Team.findByIdAndUpdate(activeOwnedTeams[0]._id, { organization: null, isArchived: false });
      }
    }

    // 2. Frictionless Upgrade: Team -> Enterprise (Existing team seamlessly becomes primary department)
    if (plan === 'enterprise') {
      const ownedTeams = await Team.find({ owner: req.userId });
      // Restore any previously archived teams upon returning to Enterprise
      for (const t of ownedTeams) {
        if (t.isArchived) {
          await Team.findByIdAndUpdate(t._id, { isArchived: false });
        }
      }

      // Check if user has an existing organization
      let userOrg = await Organization.findOne({ owner: req.userId });
      if (!userOrg) {
        const primaryTeamName = ownedTeams.length > 0 ? ownedTeams[0].name : '';
        const orgName = primaryTeamName ? `${primaryTeamName} Organization` : `${currentUser?.name || 'Enterprise'} Workspace`;
        userOrg = await Organization.create({
          name: orgName,
          description: 'Centralized enterprise organization orchestrating multiple squads.',
          icon: '🏢',
          owner: req.userId,
          admins: [req.userId],
          teams: ownedTeams.map((t) => t._id),
        });
      }

      // Ensure all user's teams are linked to this organization
      for (const t of ownedTeams) {
        await Team.findByIdAndUpdate(t._id, { organization: userOrg._id, isArchived: false });
        if (!userOrg.teams.some((tid) => tid.toString() === t._id.toString())) {
          userOrg.teams.push(t._id);
        }
      }
      await userOrg.save();
    }

    // 3. Update User Plan in store
    const updatedUser = await userStore.findByIdAndUpdate(req.userId, { plan }, { new: true });
    await invalidateUserCache(req.userId);
    const userJson = { ...(updatedUser.toObject ? updatedUser.toObject() : updatedUser) };
    delete userJson.password;

    const planTitles = {
      individual: 'Individual Plan',
      team: 'Team Plan (Single Team)',
      enterprise: 'Enterprise Plan (Multiple Teams)',
    };

    let transitionNote = '';
    if (prevPlan === 'team' && plan === 'enterprise') {
      transitionNote = ' Your existing team workspace is now linked as your primary organization department with zero data lost.';
    } else if (prevPlan === 'enterprise' && plan === 'team') {
      transitionNote = ' Single team workspace mode active.';
    }

    return res.json({
      success: true,
      user: userJson,
      message: `Switched to ${planTitles[plan] || plan}!${transitionNote}`,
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
    await invalidateUserCache(req.userId);

    return res.json({ success: true, message: 'Password changed successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to change password.' });
  }
});

// @route   DELETE /api/auth/account
// @desc    Permanently delete user account, cascade delete all personal & owned team data, record exit feedback
router.delete('/account', requireAuth, async (req, res) => {
  try {
    const userId = req.userId;
    const { reason, feedback } = req.body || {};

    const user = await userStore.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const idStr = userId.toString();

    // 1. Calculate user data volume summary before wiping
    const [allTodos, allHabits, allNotes, allReminders, allAlarms, allEvents, allFocus, ownedTeams] = await Promise.all([
      todoStore.find({ userId: idStr }),
      habitStore.find({ userId: idStr }),
      noteStore.find({ userId: idStr }),
      reminderStore.find({ userId: idStr }),
      alarmStore.find({ userId: idStr }),
      eventStore.find({ userId: idStr }),
      focusStore.find({ userId: idStr }),
      Team.find({ owner: userId }).lean().catch(() => []),
    ]);

    const dataSummary = {
      notesCount: (allNotes || []).length,
      todosCount: (allTodos || []).length,
      habitsCount: (allHabits || []).length,
      remindersCount: (allReminders || []).length,
      alarmsCount: (allAlarms || []).length,
      eventsCount: (allEvents || []).length,
      focusCount: (allFocus || []).length,
      teamsOwned: (ownedTeams || []).length,
    };

    // 2. Persist exit reason & feedback for Sales & Growth analytics
    try {
      await deletionFeedbackStore.create({
        userId: idStr,
        userName: user.name || 'Anonymous User',
        userEmail: user.email || '',
        userPlan: user.plan || 'individual',
        reason: reason || 'Other',
        feedback: feedback || '',
        dataSummary,
        createdAt: new Date(),
      });
    } catch (feedbackErr) {
      console.error('Error saving deletion feedback:', feedbackErr.message);
    }

    // 3. Cascade wipe all personal productivity items
    await Promise.all([
      todoStore.deleteMany({ userId: idStr }),
      habitStore.deleteMany({ userId: idStr }),
      reminderStore.deleteMany({ userId: idStr }),
      alarmStore.deleteMany({ userId: idStr }),
      eventStore.deleteMany({ userId: idStr }),
      focusStore.deleteMany({ userId: idStr }),
      noteStore.deleteMany({ userId: idStr }),
      notificationStore.deleteMany({ recipient: idStr }),
    ]);

    // 4. Cascade wipe or leave teams
    if (ownedTeams && ownedTeams.length > 0) {
      for (const t of ownedTeams) {
        try {
          await TeamTask.deleteMany({ team: t._id });
          await Announcement.deleteMany({ team: t._id });
          await ActivityLog.deleteMany({ team: t._id });
          await noteStore.deleteMany({ team: t._id });
          await milestoneStore.deleteMany({ team: t._id });
          await notificationStore.deleteMany({ team: t._id });
          await Organization.updateMany({ teams: t._id }, { $pull: { teams: t._id } }).catch(() => {});
          await Team.findByIdAndDelete(t._id);
          await invalidateTeamCache(t._id);
        } catch (teamErr) {
          console.error(`Error deleting owned team ${t._id}:`, teamErr.message);
        }
      }
    }

    // Remove user membership from any teams they don't own
    try {
      await Team.updateMany(
        { 'members.user': userId },
        { $pull: { members: { user: userId } } }
      );
    } catch (mErr) {}

    // Remove user from organizations or delete owned organizations
    try {
      await Organization.deleteMany({ owner: userId });
      await Organization.updateMany(
        { 'members.user': userId },
        { $pull: { members: { user: userId } } }
      );
    } catch (oErr) {}

    // 5. Delete the user account record
    await userStore.findByIdAndDelete(userId);

    // 6. Invalidate caches
    await invalidateUserCache(userId);

    return res.json({
      success: true,
      message: 'Account and all associated workspace data have been permanently deleted.',
    });
  } catch (error) {
    console.error('Account deletion error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete account. Please try again.' });
  }
});

export default router;
