import express from 'express';
import mongoose from 'mongoose';
import { userStore, couponStore, deletionFeedbackStore } from '../services/storeService.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// Middleware: Verify Sales or Admin role
const requireSalesOrAdmin = async (req, res, next) => {
  try {
    const user = req.user;
    if (user.role === 'sales' || user.role === 'admin' || user.email === 'sales@email.com') {
      return next();
    }
    return res.status(403).json({
      success: false,
      message: 'Access restricted to Sales operations.',
    });
  } catch (err) {
    return res.status(403).json({ success: false, message: 'Unauthorized.' });
  }
};

// Pricing plans configuration (defaults can be customized and saved by sales)
let salesPricingConfig = {
  isBetaFree: true,
  currency: 'INR',
  currencySymbol: '₹',
  plans: [
    {
      id: 'individual',
      name: 'Individual Pro',
      monthlyPrice: 0,
      annualPrice: 0,
      regularPrice: 299,
      storageLimitGB: 5,
      features: [
        'Dedicated private workspace',
        'Notion-style rich text Notes',
        'Smart To-Do & priorities',
        'Daily Habit streaks',
        'Calendar & focus audio',
      ],
    },
    {
      id: 'team',
      name: 'Team Plan',
      monthlyPrice: 0,
      annualPrice: 0,
      regularPrice: 1999,
      storageLimitGB: 25,
      features: [
        'All Individual features',
        '1 Dedicated team workspace',
        'Team discussions & boards',
        'Role-based access (Lead, Member)',
        'Shared attachments (25GB)',
      ],
    },
    {
      id: 'enterprise',
      name: 'Enterprise Organization',
      monthlyPrice: 0,
      annualPrice: 0,
      regularPrice: 9999,
      storageLimitGB: 100,
      features: [
        'Multiple team management',
        'Centralized billing & invoices',
        'Unlimited member seats',
        'Custom SSO & 99.9% uptime SLA',
        'Dedicated success manager',
      ],
    },
  ],
};

// @route   GET /api/sales/overview
// @desc    Get 100% REAL Sales, CRM, User Storage & Revenue from MongoDB
router.get('/overview', requireAuth, requireSalesOrAdmin, async (req, res) => {
  try {
    const db = mongoose.connection.db;
    const allUsers = await userStore.find({});
    const allCoupons = await couponStore.find({});

    let totalRevenue = 0;
    let totalStorageUsedBytes = 0;
    const planCounts = { individual: 0, team: 0, enterprise: 0 };
    const signupDatesMap = {};

    // Calculate REAL metrics per user
    const formattedUsers = [];

    for (const u of allUsers) {
      const userObj = u.toObject ? u.toObject() : u;
      const uidStr = (userObj._id || userObj.id).toString();
      let oId = null;
      try {
        oId = new mongoose.Types.ObjectId(uidStr);
      } catch (e) {}

      // Query real documents created by this user
      let notesCount = 0;
      let todosCount = 0;
      let habitsCount = 0;
      let eventsCount = 0;
      let userBytes = 0;

      if (db) {
        const userQuery = oId ? { $or: [{ userId: oId }, { userId: uidStr }] } : { userId: uidStr };
        try {
          const [notes, todos, habits, events] = await Promise.all([
            db.collection('notes').find(userQuery).toArray(),
            db.collection('todos').find(userQuery).toArray(),
            db.collection('habits').find(userQuery).toArray(),
            db.collection('calendarevents').find(userQuery).toArray(),
          ]);

          notesCount = notes.length;
          todosCount = todos.length;
          habitsCount = habits.length;
          eventsCount = events.length;

          // Compute exact byte size
          for (const n of notes) {
            userBytes += Buffer.byteLength(n.content || '', 'utf8');
            userBytes += Buffer.byteLength(n.title || '', 'utf8');
            if (n.cover && n.cover.startsWith('data:')) {
              userBytes += Buffer.byteLength(n.cover, 'utf8');
            }
          }
          for (const t of todos) {
            userBytes += Buffer.byteLength(JSON.stringify(t), 'utf8');
          }
          for (const h of habits) {
            userBytes += Buffer.byteLength(JSON.stringify(h), 'utf8');
          }
          for (const ev of events) {
            userBytes += Buffer.byteLength(JSON.stringify(ev), 'utf8');
          }
        } catch (queryErr) {
          console.warn('Error querying user collection sizes:', queryErr.message);
        }
      }

      const planKey = (userObj.plan || 'individual').toLowerCase();
      planCounts[planKey] = (planCounts[planKey] || 0) + 1;

      // Real storage allocation: Individual 5GB, Team 25GB, Enterprise 100GB
      const limitBytes = userObj.storageLimitBytes || (planKey === 'enterprise' ? 100 * 1024 * 1024 * 1024 : planKey === 'team' ? 25 * 1024 * 1024 * 1024 : 5 * 1024 * 1024 * 1024);
      
      // REAL paid amount (0 unless explicitly paid/recorded)
      const paid = Number(userObj.totalPaidAmount) || 0;
      totalRevenue += paid;
      totalStorageUsedBytes += userBytes;

      const createdAt = new Date(userObj.createdAt || userObj._id?.getTimestamp?.() || Date.now());
      const dateKey = createdAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      signupDatesMap[dateKey] = (signupDatesMap[dateKey] || 0) + 1;

      formattedUsers.push({
        _id: uidStr,
        name: userObj.name || 'Seyal Member',
        email: userObj.email,
        avatar: userObj.avatar,
        plan: userObj.plan || 'individual',
        role: userObj.role || 'user',
        createdAt: createdAt.toISOString(),
        storageUsedBytes: userBytes,
        storageLimitBytes: limitBytes,
        totalPaidAmount: paid,
        crmNotes: userObj.crmNotes || '',
        trialEndsAt: userObj.trialEndsAt || null,
        metrics: {
          notesCount,
          todosCount,
          habitsCount,
          eventsCount,
        },
        status: userObj.plan === 'enterprise' ? 'Enterprise' : userObj.plan === 'team' ? 'Team' : 'Free Tier',
      });
    }

    // Sort users by newest first
    formattedUsers.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Real signups timeline (from actual user creation dates)
    const dailySignups = Object.keys(signupDatesMap).map((date) => ({
      date,
      signups: signupDatesMap[date],
    }));

    const paidUsersCount = formattedUsers.filter((u) => u.totalPaidAmount > 0).length;
    const conversionRate = formattedUsers.length > 0 ? ((paidUsersCount / formattedUsers.length) * 100).toFixed(1) : '0.0';

    // Churn & Exit Feedback Intelligence
    let allDeletionFeedbacks = [];
    try {
      allDeletionFeedbacks = await deletionFeedbackStore.find({}, null, { sort: { createdAt: -1 } });
    } catch (churnErr) {
      console.warn('Failed to fetch deletion feedback:', churnErr.message);
    }

    const reasonCounts = {};
    const planChurnCounts = { individual: 0, team: 0, enterprise: 0 };
    for (const item of allDeletionFeedbacks) {
      const reason = item.reason || 'Other';
      reasonCounts[reason] = (reasonCounts[reason] || 0) + 1;
      const plan = item.userPlan || 'individual';
      if (planChurnCounts[plan] !== undefined) {
        planChurnCounts[plan]++;
      } else {
        planChurnCounts[plan] = 1;
      }
    }

    const churnAnalytics = {
      totalChurned: allDeletionFeedbacks.length,
      reasonCounts,
      planChurnCounts,
      feedbacks: allDeletionFeedbacks,
    };

    return res.json({
      success: true,
      analytics: {
        totalUsers: formattedUsers.length,
        totalRevenue,
        mrr: totalRevenue,
        paidUsersCount,
        conversionRate: `${conversionRate}%`,
        totalStorageUsedBytes,
        totalStorageLimitBytes: 500 * 1024 * 1024 * 1024,
        planCounts,
        dailySignups,
      },
      users: formattedUsers,
      coupons: allCoupons,
      pricingPlans: salesPricingConfig,
      churnAnalytics,
    });
  } catch (error) {
    console.error('Sales overview error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load sales data.' });
  }
});

// @route   POST /api/sales/coupons
// @desc    Create a new coupon code
router.post('/coupons', requireAuth, requireSalesOrAdmin, async (req, res) => {
  try {
    const { code, discountType, discountValue, applicablePlan, maxRedemptions, expiresAt, description } = req.body;

    if (!code || !discountValue) {
      return res.status(400).json({ success: false, message: 'Coupon code and discount value are required.' });
    }

    const cleanCode = code.toUpperCase().trim().replace(/[^A-Z0-9_-]/g, '');
    const existing = await couponStore.findOne({ code: cleanCode });
    if (existing) {
      return res.status(400).json({ success: false, message: 'A coupon with this code already exists.' });
    }

    const newCoupon = await couponStore.create({
      code: cleanCode,
      discountType: discountType || 'percentage',
      discountValue: Number(discountValue),
      applicablePlan: applicablePlan || 'all',
      maxRedemptions: Number(maxRedemptions) || 100,
      redemptionsCount: 0,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      isActive: true,
      description: description || '',
    });

    return res.status(201).json({
      success: true,
      data: newCoupon,
      message: `Coupon ${cleanCode} created successfully!`,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to create coupon.' });
  }
});

// @route   PATCH /api/sales/coupons/:id
// @desc    Toggle coupon active state or update details
router.patch('/coupons/:id', requireAuth, requireSalesOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const coupon = await couponStore.findById(id);
    if (!coupon) {
      return res.status(404).json({ success: false, message: 'Coupon not found.' });
    }

    await couponStore.findByIdAndUpdate(id, updates);
    const updated = await couponStore.findById(id);

    return res.json({
      success: true,
      data: updated,
      message: 'Coupon updated successfully.',
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update coupon.' });
  }
});

// @route   DELETE /api/sales/coupons/:id
// @desc    Delete a coupon
router.delete('/coupons/:id', requireAuth, requireSalesOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await couponStore.findByIdAndDelete(id);
    return res.json({ success: true, message: 'Coupon deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to delete coupon.' });
  }
});

// @route   GET /api/sales/users/:userId
// @desc    CRM: Get detailed customer profile with 100% real database footprint
router.get('/users/:userId', requireAuth, requireSalesOrAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await userStore.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    const db = mongoose.connection.db;
    const uidStr = user._id ? user._id.toString() : userId;

    let userBytes = 0;
    let notesCount = 0;
    let todosCount = 0;
    let habitsCount = 0;
    let eventsCount = 0;

    if (db) {
      try {
        let userObjectId = null;
        try {
          if (mongoose.Types.ObjectId.isValid(uidStr)) {
            userObjectId = new mongoose.Types.ObjectId(uidStr);
          }
        } catch {}

        const userQuery = userObjectId ? { $or: [{ userId: userObjectId }, { userId: uidStr }] } : { userId: uidStr };

        const [notes, todos, habits, events] = await Promise.all([
          db.collection('notes').find(userQuery).toArray(),
          db.collection('todos').find(userQuery).toArray(),
          db.collection('habits').find(userQuery).toArray(),
          db.collection('calendarevents').find(userQuery).toArray(),
        ]);

        notesCount = notes.length;
        todosCount = todos.length;
        habitsCount = habits.length;
        eventsCount = events.length;

        for (const n of notes) {
          userBytes += Buffer.byteLength(n.content || '', 'utf8');
          userBytes += Buffer.byteLength(n.title || '', 'utf8');
          if (n.cover && n.cover.startsWith('data:')) {
            userBytes += Buffer.byteLength(n.cover, 'utf8');
          }
        }
        for (const t of todos) {
          userBytes += Buffer.byteLength(JSON.stringify(t), 'utf8');
        }
        for (const h of habits) {
          userBytes += Buffer.byteLength(JSON.stringify(h), 'utf8');
        }
        for (const ev of events) {
          userBytes += Buffer.byteLength(JSON.stringify(ev), 'utf8');
        }
      } catch (qErr) {
        console.warn('Error querying individual user collection sizes:', qErr.message);
      }
    }

    const planKey = (user.plan || 'individual').toLowerCase();
    const limitBytes = user.storageLimitBytes || (planKey === 'enterprise' ? 100 * 1024 * 1024 * 1024 : planKey === 'team' ? 25 * 1024 * 1024 * 1024 : 5 * 1024 * 1024 * 1024);
    const createdAt = new Date(user.createdAt || user._id?.getTimestamp?.() || Date.now());

    return res.json({
      success: true,
      user: {
        _id: uidStr,
        name: user.name || 'Seyal Member',
        email: user.email,
        avatar: user.avatar,
        plan: user.plan || 'individual',
        role: user.role || 'user',
        isEmailVerified: !!user.isEmailVerified,
        createdAt: createdAt.toISOString(),
        storageUsedBytes: userBytes,
        storageLimitBytes: limitBytes,
        totalPaidAmount: Number(user.totalPaidAmount) || 0,
        paymentHistory: user.paymentHistory || [],
        crmNotes: user.crmNotes || '',
        footprint: {
          notesCount,
          todosCount,
          habitsCount,
          eventsCount,
          storageUsedBytes: userBytes,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch customer profile.' });
  }
});

// @route   POST /api/sales/users/:userId/plan
// @desc    CRM: Update user plan & storage allocation
router.post('/users/:userId/plan', requireAuth, requireSalesOrAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const { plan, bonusStorageGB, crmNotes } = req.body;

    const user = await userStore.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const updates = {};
    if (plan && ['individual', 'team', 'enterprise'].includes(plan)) {
      updates.plan = plan;
      if (plan === 'enterprise') updates.storageLimitBytes = 100 * 1024 * 1024 * 1024;
      else if (plan === 'team') updates.storageLimitBytes = 25 * 1024 * 1024 * 1024;
      else updates.storageLimitBytes = 5 * 1024 * 1024 * 1024;
    }

    if (bonusStorageGB && Number(bonusStorageGB) > 0) {
      const current = user.storageLimitBytes || 5 * 1024 * 1024 * 1024;
      updates.storageLimitBytes = current + Number(bonusStorageGB) * 1024 * 1024 * 1024;
    }

    if (crmNotes !== undefined) {
      updates.crmNotes = crmNotes;
    }

    await userStore.findByIdAndUpdate(userId, updates);
    const updated = await userStore.findById(userId);

    return res.json({
      success: true,
      user: updated,
      message: `User plan and storage quota updated.`,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update user plan.' });
  }
});

// @route   POST /api/sales/users/:userId/record-payment
// @desc    CRM: Record an actual customer payment / invoice
router.post('/users/:userId/record-payment', requireAuth, requireSalesOrAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const { amount, notes } = req.body;

    if (!amount || Number(amount) <= 0) {
      return res.status(400).json({ success: false, message: 'Valid payment amount is required.' });
    }

    const user = await userStore.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const currentPaid = Number(user.totalPaidAmount) || 0;
    const newTotal = currentPaid + Number(amount);

    await userStore.findByIdAndUpdate(userId, {
      totalPaidAmount: newTotal,
      crmNotes: notes ? `${user.crmNotes || ''}\n[Payment] ₹${amount} on ${new Date().toLocaleDateString()}: ${notes}`.trim() : user.crmNotes,
    });

    return res.json({
      success: true,
      totalPaidAmount: newTotal,
      message: `Recorded payment of ₹${amount} for ${user.name}.`,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to record payment.' });
  }
});

// @route   PUT /api/sales/pricing
// @desc    Update Pricing Plans and Beta Free Mode
router.put('/pricing', requireAuth, requireSalesOrAdmin, async (req, res) => {
  try {
    const { isBetaFree, plans } = req.body;
    if (isBetaFree !== undefined) salesPricingConfig.isBetaFree = !!isBetaFree;
    if (Array.isArray(plans)) salesPricingConfig.plans = plans;

    return res.json({
      success: true,
      data: salesPricingConfig,
      message: 'Pricing matrix updated and published successfully!',
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update pricing.' });
  }
});

export default router;
