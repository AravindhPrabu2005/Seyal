// Seyal Productivity Platform Backend API (AWS Lambda + Express)
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import compression from 'compression';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { connectDB, lastDbError } from './config/db.js';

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
import salesRoutes from './routes/sales.js';
import searchRoutes from './routes/search.js';
import notificationRoutes from './routes/notifications.js';
import { createSeyalMcpRouter } from './mcp/server.js';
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
import { startPushScheduler } from './services/pushService.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;

// Connect to Database (with intelligent fallback)
connectDB();

// Universal API Gateway Stage & Function Prefix Stripper
app.use((req, res, next) => {
  const prefixes = [
    '/default/Seyal_Server',
    '/default_stage/Seyal_Server',
    '/default_stage',
    '/default',
    '/Seyal_Server',
  ];
  for (const prefix of prefixes) {
    if (req.url === prefix || req.url === prefix + '/') {
      req.url = '/';
      break;
    }
    if (req.url.startsWith(prefix + '/')) {
      req.url = req.url.slice(prefix.length);
      break;
    }
  }

  const queryIndex = req.url.indexOf('?');
  const pathPart = queryIndex === -1 ? req.url : req.url.slice(0, queryIndex);
  const apiIndex = pathPart.indexOf('/api');
  if (apiIndex > 0) {
    req.url = req.url.slice(apiIndex);
  }
  next();
});

// Universal CORS Middleware (supports all web browsers, Vercel SPA, preflight OPTIONS)
app.use((req, res, next) => {
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Origin, X-Requested-With, Content-Type, Accept, Authorization, Mcp-Session-Id, MCP-Protocol-Version'
  );
  res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id, WWW-Authenticate');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  next();
});

app.use(cors({
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Origin', 'X-Requested-With', 'Content-Type', 'Accept', 'Authorization', 'Mcp-Session-Id', 'MCP-Protocol-Version'],
  exposedHeaders: ['Mcp-Session-Id', 'WWW-Authenticate'],
}));

app.options('*', (req, res) => {
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Origin, X-Requested-With, Content-Type, Accept, Authorization, Mcp-Session-Id, MCP-Protocol-Version'
  );
  res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id, WWW-Authenticate');
  return res.status(200).end();
});
// Gzip / Brotli compression for fast transfer and lower AWS egress costs
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// Ensure DB is connected before handling API or MCP/OAuth operations
app.use(async (req, res, next) => {
  const isMcpOrOAuth =
    req.url.startsWith('/mcp') ||
    req.url.startsWith('/authorize') ||
    req.url.startsWith('/token') ||
    req.url.startsWith('/register') ||
    req.url.startsWith('/revoke');
  if ((req.url.startsWith('/api') && req.url !== '/api/health') || isMcpOrOAuth) {
    await connectDB();
  }
  next();
});

// Health check and root status
app.get(['/api/health', '/health'], (req, res) => {
  res.json({
    status: 'online',
    product: 'Seyal - All-in-One Productivity Platform',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: mongoose.connection.readyState === 1 ? 'connected (Atlas)' : 'fallback/offline',
  });
});

app.get(['/', '/api'], (req, res) => {
  res.json({
    status: 'online',
    product: 'Seyal Productivity Platform API',
    version: '1.0.0',
    documentation: '/api/health',
    database: mongoose.connection.readyState === 1 ? 'connected (Atlas)' : 'fallback/offline',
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
app.use('/api/sales', salesRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/notifications', notificationRoutes);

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

// Catch-all 404 for unmatched API routes
app.all('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// Mount ChatGPT Remote MCP Server & OAuth 2.1 Endpoints
if (process.env.MCP_MOUNT_IN_APP !== 'false') {
  const { router: mcpRouter } = createSeyalMcpRouter({ inProcessApp: app });
  app.use(mcpRouter);
}

// Serve frontend dist if available
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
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

// Start Server (Only when run directly from CLI, e.g. "node src/index.js")
import { pathToFileURL } from 'url';
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
const isServerless =
  !!process.env.AWS_LAMBDA_FUNCTION_NAME ||
  !!process.env.LAMBDA_TASK_ROOT ||
  !!process.env.IS_SERVERLESS;

if (isDirectRun && !isServerless) {
  app.listen(PORT, () => {
    console.log(`🚀 [Seyal Server] Running smoothly on http://localhost:${PORT}`);
    startPushScheduler(15000);
  });
}

export default app;
