import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { connectDB } from './config/db.js';

// Route imports
import authRoutes from './routes/auth.js';
import todoRoutes from './routes/todos.js';
import noteRoutes from './routes/notes.js';
import reminderRoutes from './routes/reminders.js';
import alarmRoutes from './routes/alarms.js';
import habitRoutes from './routes/habits.js';
import eventRoutes from './routes/events.js';
import focusRoutes from './routes/focus.js';
import analyticsRoutes from './routes/analytics.js';
import uploadRoutes from './routes/upload.js';
import teamRoutes from './routes/teams.js';
import teamTasksRoutes from './routes/teamTasks.js';
import announcementRoutes from './routes/announcements.js';
import organizationRoutes from './routes/organizations.js';
import {
  userStore,
  todoStore,
  noteStore,
  reminderStore,
  alarmStore,
  habitStore,
  eventStore,
  focusStore,
} from './services/storeService.js';
import { requireAuth } from './middleware/auth.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to Database (with intelligent fallback)
connectDB();

// Middleware
app.use(cors({
  origin: true,
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    product: 'Seyal - All-in-One Productivity Platform',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/todos', todoRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/alarms', alarmRoutes);
app.use('/api/habits', habitRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/focus', focusRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/teams', teamTasksRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/organizations', organizationRoutes);

// Data Export & Reset (for Settings page)
app.get('/api/user/export-data', requireAuth, async (req, res) => {
  try {
    const userId = req.userId;
    const [user, todos, notes, reminders, alarms, habits, events, focusSessions] =
      await Promise.all([
        userStore.findById(userId),
        todoStore.find({ userId }),
        noteStore.find({ userId }),
        reminderStore.find({ userId }),
        alarmStore.find({ userId }),
        habitStore.find({ userId }),
        eventStore.find({ userId }),
        focusStore.find({ userId }),
      ]);

    res.json({
      success: true,
      exportedAt: new Date().toISOString(),
      user,
      todos,
      notes,
      reminders,
      alarms,
      habits,
      events,
      focusSessions,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Export failed' });
  }
});

// Workspace Data Restore (Import JSON Backup)
app.post('/api/user/restore-data', requireAuth, async (req, res) => {
  try {
    const userId = req.userId;
    const { data, mode = 'merge' } = req.body;

    if (!data || typeof data !== 'object') {
      return res.status(400).json({ success: false, message: 'Invalid backup data format' });
    }

    if (mode === 'replace') {
      const stores = [todoStore, noteStore, habitStore, eventStore, alarmStore, reminderStore];
      for (const st of stores) {
        const existing = await st.find({ userId });
        for (const item of existing) {
          if (item._id) await st.findByIdAndDelete(item._id);
        }
      }
    }

    const counts = { notes: 0, todos: 0, habits: 0, events: 0, alarms: 0, reminders: 0 };

    if (Array.isArray(data.notes)) {
      for (const item of data.notes) {
        const { _id, id, __v, ...rest } = item;
        await noteStore.create({ ...rest, userId });
        counts.notes++;
      }
    }

    if (Array.isArray(data.todos)) {
      for (const item of data.todos) {
        const { _id, id, __v, ...rest } = item;
        await todoStore.create({ ...rest, userId });
        counts.todos++;
      }
    }

    if (Array.isArray(data.habits)) {
      for (const item of data.habits) {
        const { _id, id, __v, ...rest } = item;
        await habitStore.create({ ...rest, userId });
        counts.habits++;
      }
    }

    if (Array.isArray(data.events)) {
      for (const item of data.events) {
        const { _id, id, __v, ...rest } = item;
        await eventStore.create({ ...rest, userId });
        counts.events++;
      }
    }

    if (Array.isArray(data.alarms)) {
      for (const item of data.alarms) {
        const { _id, id, __v, ...rest } = item;
        await alarmStore.create({ ...rest, userId });
        counts.alarms++;
      }
    }

    if (Array.isArray(data.reminders)) {
      for (const item of data.reminders) {
        const { _id, id, __v, ...rest } = item;
        await reminderStore.create({ ...rest, userId });
        counts.reminders++;
      }
    }

    res.json({
      success: true,
      message: `Successfully restored ${counts.notes} notes, ${counts.todos} tasks, ${counts.habits} habits, ${counts.events} events, ${counts.alarms} alarms, and ${counts.reminders} reminders.`,
      counts,
    });
  } catch (err) {
    console.error('Failed to restore data:', err);
    res.status(500).json({ success: false, message: 'Restore failed: ' + err.message });
  }
});

// Serve frontend dist if available
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api/')) {
      res.sendFile(path.join(clientDist, 'index.html'));
    }
  });
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err);
  res.status(500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

// Start Server (Only when run directly, not in serverless / AWS Lambda)
const isLambda = !!process.env.AWS_LAMBDA_FUNCTION_NAME || !!process.env.LAMBDA_TASK_ROOT;
if (!isLambda) {
  app.listen(PORT, () => {
    console.log(`🚀 [Seyal Server] Running smoothly on http://localhost:${PORT}`);
  });
}

export default app;
