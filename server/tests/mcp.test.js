import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import jwt from 'jsonwebtoken';
import { createSeyalMcpRouter } from '../src/mcp/server.js';
import { createInMemoryOAuthStores } from '../src/mcp/auth/store.js';
import { SeyalApiClient } from '../src/mcp/services/seyalApiClient.js';

const TEST_OAUTH_SECRET = 'test_mcp_oauth_secret_at_least_32_chars_long';
const TEST_SEYAL_JWT_SECRET = 'test_seyal_backend_jwt_secret_key_32_chars';

function base64urlSha256(input) {
  return crypto.createHash('sha256').update(input).digest('base64url');
}

/**
 * Create a realistic mock Seyal Backend API server enforcing real user ownership & team memberships.
 */
function createMockSeyalBackend() {
  const app = express();
  app.use(express.json());

  const users = new Map([
    [
      'user_alice_1000000000001',
      {
        _id: 'user_alice_1000000000001',
        name: 'Alice Dev',
        email: 'alice@seyal.test',
        password: 'AlicePassword123!',
        plan: 'team',
        role: 'user',
      },
    ],
    [
      'user_bob_200000000000002',
      {
        _id: 'user_bob_200000000000002',
        name: 'Bob Other',
        email: 'bob@seyal.test',
        password: 'BobPassword123!',
        plan: 'individual',
        role: 'user',
      },
    ],
  ]);

  const teams = new Map([
    [
      '675000000000000000000001',
      {
        _id: '675000000000000000000001',
        name: 'Alice Engineering',
        description: 'Core engineering workspace',
        owner: 'user_alice_1000000000001',
        members: [{ user: 'user_alice_1000000000001', email: 'alice@seyal.test', role: 'Admin' }],
      },
    ],
  ]);

  const todos = [];
  const teamTasks = [];
  const notes = [];
  const reminders = [];
  const events = [];
  const habits = [];
  const focusSessions = [];
  let idSeq = 1;
  let forceBackendFailure = false;
  let forceBackendDelayMs = 0;

  const nextId = (prefix) => `${prefix}_${String(idSeq++).padStart(16, '0')}`;

  // Auth middleware mirroring server/src/middleware/auth.js
  const requireAuth = (req, res, next) => {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    try {
      const decoded = jwt.verify(auth.slice(7), TEST_SEYAL_JWT_SECRET);
      const user = users.get(decoded.id);
      if (!user) return res.status(401).json({ success: false, message: 'User not found' });
      req.user = user;
      req.userId = user._id;
      return next();
    } catch {
      return res.status(401).json({ success: false, message: 'Invalid or expired Seyal token' });
    }
  };

  app.use(async (_req, res, next) => {
    if (forceBackendDelayMs > 0) {
      await new Promise((r) => setTimeout(r, forceBackendDelayMs));
    }
    if (forceBackendFailure) {
      return res.status(500).json({ success: false, message: 'Simulated database outage' });
    }
    return next();
  });

  app.post('/api/auth/login', (req, res) => {
    const email = (req.body?.email || '').toLowerCase().trim();
    const password = req.body?.password || '';
    const user = Array.from(users.values()).find((u) => u.email === email);
    if (!user || user.password !== password) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }
    const token = jwt.sign({ id: user._id }, TEST_SEYAL_JWT_SECRET, { expiresIn: '1h' });
    const { password: _p, ...safeUser } = user;
    return res.json({ success: true, token, user: safeUser });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const { password: _p, ...safeUser } = req.user;
    res.json({ success: true, user: safeUser });
  });

  // Todos
  app.get('/api/todos', requireAuth, (req, res) => {
    const data = todos.filter((t) => t.userId === req.userId);
    res.json({ success: true, count: data.length, data });
  });
  app.post('/api/todos', requireAuth, (req, res) => {
    const todo = {
      _id: nextId('todo'),
      userId: req.userId,
      title: req.body.title,
      description: req.body.description || '',
      priority: req.body.priority || 'medium',
      category: req.body.category || 'General',
      dueDate: req.body.dueDate || null,
      tags: req.body.tags || [],
      isMyDay: Boolean(req.body.isMyDay),
      isImportant: Boolean(req.body.isImportant),
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString(),
    };
    todos.push(todo);
    res.status(201).json({ success: true, data: todo });
  });
  app.put('/api/todos/:id', requireAuth, (req, res) => {
    const todo = todos.find((t) => t._id === req.params.id);
    if (!todo) return res.status(404).json({ success: false, message: 'Todo not found' });
    if (todo.userId !== req.userId) return res.status(403).json({ success: false, message: 'Unauthorized' });
    Object.assign(todo, req.body);
    if (req.body.completed !== undefined) {
      todo.completedAt = req.body.completed ? new Date().toISOString() : null;
    }
    res.json({ success: true, data: todo });
  });
  app.delete('/api/todos/:id', requireAuth, (req, res) => {
    const idx = todos.findIndex((t) => t._id === req.params.id);
    if (idx === -1 || todos[idx].userId !== req.userId) {
      return res.status(404).json({ success: false, message: 'Todo not found' });
    }
    todos.splice(idx, 1);
    res.json({ success: true, message: 'Todo deleted successfully' });
  });

  // Teams & Team Tasks
  const hasTeamAccess = (team, user) =>
    team.owner === user._id || team.members.some((m) => m.user === user._id || m.email === user.email);

  app.get('/api/teams', requireAuth, (req, res) => {
    const data = Array.from(teams.values()).filter((t) => hasTeamAccess(t, req.user));
    res.json({ success: true, data });
  });
  app.get('/api/teams/:teamId', requireAuth, (req, res) => {
    const team = teams.get(req.params.teamId);
    if (!team) return res.status(404).json({ success: false, message: 'Team not found' });
    if (!hasTeamAccess(team, req.user)) {
      return res.status(403).json({ success: false, message: 'Access denied. You are not a member of this team.' });
    }
    res.json({ success: true, data: team });
  });
  app.get('/api/teams/tasks/all', requireAuth, (req, res) => {
    const accessibleIds = new Set(
      Array.from(teams.values())
        .filter((t) => hasTeamAccess(t, req.user))
        .map((t) => t._id)
    );
    const data = teamTasks.filter((t) => accessibleIds.has(t.team));
    res.json({ success: true, data });
  });
  app.get('/api/teams/:teamId/tasks', requireAuth, (req, res) => {
    const team = teams.get(req.params.teamId);
    if (!team) return res.status(404).json({ success: false, message: 'Team not found' });
    if (!hasTeamAccess(team, req.user)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    res.json({ success: true, data: teamTasks.filter((t) => t.team === team._id) });
  });
  app.post('/api/teams/:teamId/tasks', requireAuth, (req, res) => {
    const team = teams.get(req.params.teamId);
    if (!team) return res.status(404).json({ success: false, message: 'Team not found' });
    if (!hasTeamAccess(team, req.user)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    const task = {
      _id: nextId('ttask'),
      team: team._id,
      title: req.body.title,
      description: req.body.description || '',
      status: req.body.status || 'todo',
      priority: req.body.priority || 'medium',
      deadline: req.body.deadline || null,
      createdAt: new Date().toISOString(),
    };
    teamTasks.push(task);
    res.status(201).json({ success: true, data: task });
  });

  app.get('/api/organizations', requireAuth, (_req, res) => {
    res.json({ success: true, data: [] });
  });

  // Notes
  const canAccessNote = (note, user) => {
    if (note.userId === user._id) return { role: 'owner', canEdit: true, canDelete: true };
    if (note.team) {
      const team = teams.get(note.team);
      if (team && hasTeamAccess(team, user)) return { role: 'member', canEdit: true, canDelete: false };
    }
    return null;
  };
  app.get('/api/notes', requireAuth, (req, res) => {
    const accessible = notes.filter((n) => {
      if (!canAccessNote(n, req.user)) return false;
      if (req.query.teamId && n.team !== req.query.teamId) return false;
      if (req.query.space === 'personal' && n.team) return false;
      if (req.query.space === 'team' && !n.team) return false;
      return true;
    });
    res.json({ success: true, count: accessible.length, data: accessible });
  });
  app.post('/api/notes', requireAuth, (req, res) => {
    if (req.body.teamId) {
      const team = teams.get(req.body.teamId);
      if (!team || !hasTeamAccess(team, req.user)) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }
    }
    const note = {
      _id: nextId('note'),
      userId: req.userId,
      team: req.body.teamId || null,
      title: req.body.title || 'Untitled',
      content: req.body.content || '<p></p>',
      folder: req.body.folder || '',
      category: req.body.category || 'General',
      tags: req.body.tags || [],
      isPinned: Boolean(req.body.isPinned),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    notes.push(note);
    res.status(201).json({ success: true, data: { ...note, access: { role: 'owner', canEdit: true, canDelete: true } } });
  });
  app.get('/api/notes/:id', requireAuth, (req, res) => {
    const note = notes.find((n) => n._id === req.params.id);
    if (!note) return res.status(404).json({ success: false, message: 'Note not found' });
    const access = canAccessNote(note, req.user);
    if (!access) return res.status(403).json({ success: false, message: 'You do not have access to view this note.' });
    res.json({ success: true, data: { ...note, access } });
  });
  app.put('/api/notes/:id', requireAuth, (req, res) => {
    const note = notes.find((n) => n._id === req.params.id);
    if (!note) return res.status(404).json({ success: false, message: 'Note not found' });
    const access = canAccessNote(note, req.user);
    if (!access || !access.canEdit) return res.status(403).json({ success: false, message: 'Forbidden' });
    Object.assign(note, req.body, { updatedAt: new Date().toISOString() });
    res.json({ success: true, data: { ...note, access } });
  });
  app.delete('/api/notes/:id', requireAuth, (req, res) => {
    const idx = notes.findIndex((n) => n._id === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, message: 'Note not found' });
    const access = canAccessNote(notes[idx], req.user);
    if (!access || !access.canDelete) return res.status(403).json({ success: false, message: 'Forbidden' });
    notes.splice(idx, 1);
    res.json({ success: true, message: 'Note deleted' });
  });

  // Reminders
  app.get('/api/reminders', requireAuth, (req, res) => {
    res.json({ success: true, data: reminders.filter((r) => r.userId === req.userId) });
  });
  app.post('/api/reminders', requireAuth, (req, res) => {
    const reminder = {
      _id: nextId('rem'),
      userId: req.userId,
      title: req.body.title,
      notes: req.body.notes || '',
      datetime: req.body.datetime,
      priority: req.body.priority || 'medium',
      category: req.body.category || 'General',
      recurring: req.body.recurring || 'none',
      isCompleted: false,
      createdAt: new Date().toISOString(),
    };
    reminders.push(reminder);
    res.status(201).json({ success: true, data: reminder });
  });
  app.put('/api/reminders/:id', requireAuth, (req, res) => {
    const rem = reminders.find((r) => r._id === req.params.id);
    if (!rem || rem.userId !== req.userId) return res.status(404).json({ success: false, message: 'Reminder not found' });
    Object.assign(rem, req.body);
    res.json({ success: true, data: rem });
  });
  app.delete('/api/reminders/:id', requireAuth, (req, res) => {
    const idx = reminders.findIndex((r) => r._id === req.params.id);
    if (idx === -1 || reminders[idx].userId !== req.userId) return res.status(404).json({ success: false, message: 'Reminder not found' });
    reminders.splice(idx, 1);
    res.json({ success: true, message: 'Reminder deleted' });
  });

  // Calendar Events
  app.get('/api/events', requireAuth, (req, res) => {
    if (req.query.teamId) {
      const team = teams.get(req.query.teamId);
      if (!team || !hasTeamAccess(team, req.user)) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }
      return res.json({ success: true, data: events.filter((e) => e.team === req.query.teamId) });
    }
    res.json({ success: true, data: events.filter((e) => e.userId === req.userId) });
  });
  app.post('/api/events', requireAuth, (req, res) => {
    const ev = {
      _id: nextId('evt'),
      userId: req.userId,
      team: req.body.teamId || null,
      title: req.body.title,
      description: req.body.description || '',
      startDate: req.body.startDate,
      endDate: req.body.endDate,
      allDay: Boolean(req.body.allDay),
      category: req.body.category || 'Work',
      location: req.body.location || '',
      meetingType: req.body.meetingType || 'none',
      meetingUrl: req.body.meetingUrl || '',
      reminderMinutes: req.body.reminderMinutes ?? 15,
      attendees: [],
    };
    events.push(ev);
    res.status(201).json({ success: true, data: ev });
  });
  app.put('/api/events/:id', requireAuth, (req, res) => {
    const ev = events.find((e) => e._id === req.params.id);
    if (!ev || ev.userId !== req.userId) return res.status(404).json({ success: false, message: 'Event not found' });
    Object.assign(ev, req.body);
    res.json({ success: true, data: ev });
  });
  app.delete('/api/events/:id', requireAuth, (req, res) => {
    const idx = events.findIndex((e) => e._id === req.params.id);
    if (idx === -1 || events[idx].userId !== req.userId) return res.status(404).json({ success: false, message: 'Event not found' });
    events.splice(idx, 1);
    res.json({ success: true, message: 'Event deleted' });
  });

  // Habits
  app.get('/api/habits', requireAuth, (req, res) => {
    res.json({ success: true, data: habits.filter((h) => h.userId === req.userId) });
  });
  app.post('/api/habits', requireAuth, (req, res) => {
    const habit = {
      _id: nextId('hab'),
      userId: req.userId,
      name: req.body.name,
      description: req.body.description || '',
      frequency: req.body.frequency || 'daily',
      customDays: req.body.customDays || [0, 1, 2, 3, 4, 5, 6],
      targetDaysPerWeek: req.body.targetDaysPerWeek || 7,
      category: req.body.category || 'Personal',
      completedDates: [],
      streak: 0,
      bestStreak: 0,
    };
    habits.push(habit);
    res.status(201).json({ success: true, data: habit });
  });
  app.patch('/api/habits/:id/toggle-date', requireAuth, (req, res) => {
    const habit = habits.find((h) => h._id === req.params.id);
    if (!habit || habit.userId !== req.userId) return res.status(404).json({ success: false, message: 'Habit not found' });
    const d = req.body.date || new Date().toISOString().slice(0, 10);
    if (habit.completedDates.includes(d)) {
      habit.completedDates = habit.completedDates.filter((x) => x !== d);
    } else {
      habit.completedDates.push(d);
    }
    habit.streak = habit.completedDates.length;
    habit.bestStreak = Math.max(habit.bestStreak, habit.streak);
    res.json({ success: true, data: habit });
  });

  // Focus Sessions
  app.get('/api/focus', requireAuth, (req, res) => {
    res.json({ success: true, data: focusSessions.filter((s) => s.userId === req.userId) });
  });
  app.post('/api/focus/start', requireAuth, (req, res) => {
    const session = {
      _id: nextId('foc'),
      userId: req.userId,
      type: req.body.type || 'work',
      durationMinutes: 0,
      plannedDurationMinutes: req.body.plannedDurationMinutes || 25,
      startedAt: new Date().toISOString(),
      endedAt: null,
      completed: false,
      tag: req.body.tag || 'General',
      notes: req.body.notes || '',
      taskId: req.body.taskId || null,
      taskTitle: req.body.taskTitle || null,
      createdAt: new Date().toISOString(),
    };
    focusSessions.push(session);
    res.status(201).json({ success: true, data: session });
  });
  app.post('/api/focus/:id/end', requireAuth, (req, res) => {
    const session = focusSessions.find((s) => s._id === req.params.id);
    if (!session || session.userId !== req.userId) return res.status(404).json({ success: false, message: 'Not found' });
    session.completed = true;
    session.endedAt = new Date().toISOString();
    session.durationMinutes = req.body.durationMinutes || 25;
    res.json({ success: true, data: session });
  });

  // Analytics Overview
  app.get('/api/analytics/overview', requireAuth, (req, res) => {
    const userTodos = todos.filter((t) => t.userId === req.userId);
    const completed = userTodos.filter((t) => t.completed).length;
    const total = userTodos.length;
    const userHabits = habits.filter((h) => h.userId === req.userId);
    const userFocus = focusSessions.filter((s) => s.userId === req.userId && s.type === 'work');
    const weekMinutes = userFocus.reduce((sum, s) => sum + (s.durationMinutes || 0), 0);

    res.json({
      success: true,
      data: {
        score: 78,
        todos: {
          total,
          completed,
          pending: total - completed,
          completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
        },
        habits: {
          total: userHabits.length,
          completedToday: userHabits.filter((h) => h.completedDates.includes(new Date().toISOString().slice(0, 10))).length,
        },
        focus: {
          todayMinutes: weekMinutes,
          weekMinutes,
          totalSessions: userFocus.length,
        },
        counts: {
          notes: notes.filter((n) => n.userId === req.userId).length,
          reminders: reminders.filter((r) => r.userId === req.userId && !r.isCompleted).length,
          alarms: 0,
        },
        trends: [{ date: new Date().toISOString().slice(0, 10), day: 'Today', focusMinutes: weekMinutes, habitsCompleted: 0, todosCompleted: completed, score: 78 }],
      },
    });
  });

  return {
    app,
    setFailureMode: (enabled) => {
      forceBackendFailure = enabled;
    },
    setDelayMs: (ms) => {
      forceBackendDelayMs = ms;
    },
  };
}

/**
 * Helper to perform complete OAuth 2.1 + PKCE S256 login against the MCP server.
 */
async function performOAuthPkceLogin(mcpBaseUrl, { email, password }) {
  // 1. Dynamic client registration (RFC 7591)
  const regRes = await fetch(`${mcpBaseUrl}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_name: 'ChatGPT Test Client',
      redirect_uris: ['https://chatgpt.com/connector_platform_oauth_redirect'],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    }),
  });
  assert.equal(regRes.status, 201);
  const clientInfo = await regRes.json();
  assert.ok(clientInfo.client_id);

  // 2. Generate PKCE verifier & S256 challenge
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = base64urlSha256(codeVerifier);
  const state = 'state_xyz_123';

  // 3. GET /authorize to render login form & extract CSRF token
  const authUrl = new URL(`${mcpBaseUrl}/authorize`);
  authUrl.searchParams.set('client_id', clientInfo.client_id);
  authUrl.searchParams.set('redirect_uri', 'https://chatgpt.com/connector_platform_oauth_redirect');
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('scope', 'seyal:read seyal:write seyal:workspaces');
  authUrl.searchParams.set('state', state);

  const formRes = await fetch(authUrl);
  assert.equal(formRes.status, 200);
  const html = await formRes.text();
  const csrfMatch = html.match(/name="csrf_token" value="([^"]+)"/);
  assert.ok(csrfMatch, 'CSRF token must be rendered in authorize form');
  const csrfToken = csrfMatch[1];

  // 4. POST /authorize with Seyal credentials (capture 302 redirect without following)
  const submitRes = await fetch(`${mcpBaseUrl}/authorize`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientInfo.client_id,
      redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect',
      response_type: 'code',
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      scope: 'seyal:read seyal:write seyal:workspaces',
      state,
      csrf_token: csrfToken,
      email,
      password,
      action: 'approve',
    }),
  });
  assert.equal(submitRes.status, 302);
  const location = submitRes.headers.get('location');
  assert.ok(location);
  const redirectParsed = new URL(location);
  assert.equal(redirectParsed.searchParams.get('state'), state);
  const code = redirectParsed.searchParams.get('code');
  assert.ok(code);

  // 5. Exchange code + code_verifier at /token
  const tokenRes = await fetch(`${mcpBaseUrl}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientInfo.client_id,
      code,
      code_verifier: codeVerifier,
      redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect',
    }),
  });
  assert.equal(tokenRes.status, 200);
  const tokens = await tokenRes.json();
  assert.ok(tokens.access_token);
  assert.ok(tokens.refresh_token);

  return { clientInfo, tokens, code, codeVerifier };
}

/**
 * Call an MCP JSON-RPC method over Streamable HTTP POST /mcp.
 */
async function callMcpJsonRpc(mcpBaseUrl, accessToken, method, params = {}, id = 1) {
  const res = await fetch(`${mcpBaseUrl}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id,
      method,
      params,
    }),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, headers: res.headers, body };
}

async function callMcpTool(mcpBaseUrl, accessToken, name, args = {}, id = 2) {
  const { status, body } = await callMcpJsonRpc(
    mcpBaseUrl,
    accessToken,
    'tools/call',
    { name, arguments: args },
    id
  );
  assert.equal(status, 200);
  return body.result;
}

test('Seyal ChatGPT MCP Integration Suite', async (t) => {
  process.env.JWT_SECRET = TEST_SEYAL_JWT_SECRET;
  process.env.MCP_OAUTH_SECRET = TEST_OAUTH_SECRET;

  const mockBackend = createMockSeyalBackend();
  const backendServer = http.createServer(mockBackend.app);
  await new Promise((resolve) => backendServer.listen(0, '127.0.0.1', resolve));
  const backendPort = backendServer.address().port;
  const backendBaseUrl = `http://127.0.0.1:${backendPort}/api`;

  const mcpApp = express();
  const mcpServer = http.createServer(mcpApp);
  await new Promise((resolve) => mcpServer.listen(0, '127.0.0.1', resolve));
  const mcpPort = mcpServer.address().port;
  const mcpBaseUrl = `http://127.0.0.1:${mcpPort}`;

  const stores = createInMemoryOAuthStores();
  const apiClient = new SeyalApiClient({
    baseUrl: backendBaseUrl,
    timeoutMs: 300,
    oauthSecret: TEST_OAUTH_SECRET,
  });

  const mcpBundle = createSeyalMcpRouter({
    apiClient,
    issuerUrl: new URL(mcpBaseUrl),
    resourceServerUrl: new URL(`${mcpBaseUrl}/mcp`),
    resourceMetadataUrl: `${mcpBaseUrl}/.well-known/oauth-protected-resource/mcp`,
    oauthSecret: TEST_OAUTH_SECRET,
    stores,
    disableRateLimit: true,
  });
  mcpApp.use(mcpBundle.router);

  t.after(async () => {
    await new Promise((r) => mcpServer.close(r));
    await new Promise((r) => backendServer.close(r));
  });

  let aliceAuth;
  let bobAuth;
  let aliceTaskId;
  let aliceNoteId;

  await t.test('1. OAuth 2.1 metadata discovery & PKCE authentication flow succeeds', async () => {
    // Unauthenticated /mcp returns 401 with WWW-Authenticate resource_metadata
    const unauth = await fetch(`${mcpBaseUrl}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }),
    });
    assert.equal(unauth.status, 401);
    const wwwAuth = unauth.headers.get('www-authenticate') || '';
    assert.match(wwwAuth, /resource_metadata=/);

    // Discovery metadata endpoints
    const prmRes = await fetch(`${mcpBaseUrl}/.well-known/oauth-protected-resource/mcp`);
    assert.equal(prmRes.status, 200);
    const prm = await prmRes.json();
    assert.equal(prm.resource, `${mcpBaseUrl}/mcp`);

    const asRes = await fetch(`${mcpBaseUrl}/.well-known/oauth-authorization-server`);
    assert.equal(asRes.status, 200);
    const asMeta = await asRes.json();
    assert.deepEqual(asMeta.code_challenge_methods_supported, ['S256']);
    assert.ok(asMeta.registration_endpoint);

    // Alice & Bob authenticate via full OAuth 2.1 + PKCE
    aliceAuth = await performOAuthPkceLogin(mcpBaseUrl, {
      email: 'alice@seyal.test',
      password: 'AlicePassword123!',
    });
    bobAuth = await performOAuthPkceLogin(mcpBaseUrl, {
      email: 'bob@seyal.test',
      password: 'BobPassword123!',
    });

    // Replay authorization code must fail
    const replayRes = await fetch(`${mcpBaseUrl}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: aliceAuth.clientInfo.client_id,
        code: aliceAuth.code,
        code_verifier: aliceAuth.codeVerifier,
      }),
    });
    assert.equal(replayRes.status, 400);

    // MCP initialize & tools/list succeed for authenticated Alice
    const init = await callMcpJsonRpc(mcpBaseUrl, aliceAuth.tokens.access_token, 'initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'test-client', version: '1.0.0' },
    });
    assert.equal(init.status, 200);
    assert.equal(init.body.result?.serverInfo?.name, 'seyal-pro-mcp');

    const toolsList = await callMcpJsonRpc(mcpBaseUrl, aliceAuth.tokens.access_token, 'tools/list', {});
    assert.equal(toolsList.status, 200);
    const toolNames = toolsList.body.result.tools.map((tool) => tool.name);
    for (const requiredTool of [
      'list_tasks',
      'create_task',
      'update_task',
      'complete_task',
      'delete_task',
      'list_notes',
      'create_note',
      'update_note',
      'delete_note',
      'search_notes',
      'list_reminders',
      'create_reminder',
      'update_reminder',
      'delete_reminder',
      'list_calendar_events',
      'create_calendar_event',
      'update_calendar_event',
      'delete_calendar_event',
      'list_habits',
      'create_habit',
      'update_habit',
      'toggle_habit_completion',
      'get_habit_statistics',
      'start_focus_session',
      'end_focus_session',
      'list_focus_sessions',
      'get_focus_statistics',
      'get_productivity_overview',
      'get_task_statistics',
      'get_weekly_productivity_report',
    ]) {
      assert.ok(toolNames.includes(requiredTool), `Expected tool ${requiredTool} to be registered`);
    }
  });

  await t.test('2. Expired, invalid, non-MCP, and revoked tokens are rejected with 401', async () => {
    const expiredToken = jwt.sign(
      {
        token_use: 'mcp_access',
        jti: 'expired-jti',
        sub: 'user_alice_1000000000001',
        client_id: aliceAuth.clientInfo.client_id,
        scope: 'seyal:read',
      },
      TEST_OAUTH_SECRET,
      { expiresIn: -10, issuer: `${mcpBaseUrl}/` }
    );
    const expRes = await callMcpJsonRpc(mcpBaseUrl, expiredToken, 'tools/list', {});
    assert.equal(expRes.status, 401);

    const invalidRes = await callMcpJsonRpc(mcpBaseUrl, 'not.a.valid.jwt', 'tools/list', {});
    assert.equal(invalidRes.status, 401);

    // Web session token without token_use: 'mcp_access' must be rejected
    const webToken = jwt.sign({ id: 'user_alice_1000000000001' }, TEST_OAUTH_SECRET, {
      expiresIn: '1h',
      issuer: `${mcpBaseUrl}/`,
    });
    const webRes = await callMcpJsonRpc(mcpBaseUrl, webToken, 'tools/list', {});
    assert.equal(webRes.status, 401);

    // Refresh token rotation & revocation test
    const refreshRes = await fetch(`${mcpBaseUrl}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: bobAuth.clientInfo.client_id,
        refresh_token: bobAuth.tokens.refresh_token,
      }),
    });
    assert.equal(refreshRes.status, 200);
    const rotated = await refreshRes.json();
    assert.notEqual(rotated.refresh_token, bobAuth.tokens.refresh_token);
    bobAuth.tokens = rotated;
  });

  await t.test('3 & 6 & 7. Creating, completing, and isolating tasks across users', async () => {
    const createRes = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'create_task', {
      title: 'Complete Java revision',
      description: 'Review collections and concurrency',
      priority: 'high',
      dueDate: '2026-12-10',
    });
    assert.equal(createRes.isError, undefined);
    aliceTaskId = createRes.structuredContent.data.task.id;
    assert.equal(createRes.structuredContent.data.task.title, 'Complete Java revision');
    assert.equal(createRes.structuredContent.data.task.status, 'pending');

    // Bob lists his own tasks -> must NOT see Alice's task
    const bobList = await callMcpTool(mcpBaseUrl, bobAuth.tokens.access_token, 'list_tasks', {
      workspace: 'personal',
      userId: 'user_alice_1000000000001', // Attempted parameter spoofing must be ignored
    });
    assert.equal(bobList.structuredContent.data.tasks.length, 0);

    // Bob tries to complete or delete Alice's task -> rejected!
    const bobComplete = await callMcpTool(mcpBaseUrl, bobAuth.tokens.access_token, 'complete_task', {
      taskId: aliceTaskId,
    });
    assert.equal(bobComplete.isError, true);
    assert.equal(bobComplete.structuredContent.error.code, 'AUTHORIZATION_ERROR');

    const bobDelete = await callMcpTool(mcpBaseUrl, bobAuth.tokens.access_token, 'delete_task', {
      taskId: aliceTaskId,
      confirm: true,
    });
    assert.equal(bobDelete.isError, true);

    // Alice completes her task
    const completeRes = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'complete_task', {
      taskId: aliceTaskId,
    });
    assert.equal(completeRes.isError, undefined);
    assert.equal(completeRes.structuredContent.data.task.completed, true);
    assert.equal(completeRes.structuredContent.data.task.status, 'completed');

    // Delete safeguard without confirm: true does not delete
    const unconfirmedDelete = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'delete_task', {
      taskId: aliceTaskId,
    });
    assert.equal(unconfirmedDelete.structuredContent.confirmationRequired, true);
  });

  await t.test('4. Creating, searching, and isolating notes across users', async () => {
    const createNote = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'create_note', {
      title: 'Project Ideas',
      content: '<p>Build remote MCP integration for Seyal Pro</p>',
      tags: ['mcp', 'ai'],
    });
    assert.equal(createNote.isError, undefined);
    aliceNoteId = createNote.structuredContent.data.note.id;

    // Bob cannot list, search, update, or delete Alice's private note
    const bobNotes = await callMcpTool(mcpBaseUrl, bobAuth.tokens.access_token, 'list_notes', {});
    assert.equal(bobNotes.structuredContent.data.notes.length, 0);

    const bobSearch = await callMcpTool(mcpBaseUrl, bobAuth.tokens.access_token, 'search_notes', {
      query: 'Seyal',
    });
    assert.equal(bobSearch.structuredContent.data.notes.length, 0);

    const bobUpdate = await callMcpTool(mcpBaseUrl, bobAuth.tokens.access_token, 'update_note', {
      noteId: aliceNoteId,
      title: 'Hacked Title',
    });
    assert.equal(bobUpdate.isError, true);
    assert.equal(bobUpdate.structuredContent.error.code, 'AUTHORIZATION_ERROR');

    const bobDelete = await callMcpTool(mcpBaseUrl, bobAuth.tokens.access_token, 'delete_note', {
      noteId: aliceNoteId,
      confirm: true,
    });
    assert.equal(bobDelete.isError, true);
    assert.equal(bobDelete.structuredContent.error.code, 'AUTHORIZATION_ERROR');

    // Alice can search her note
    const aliceSearch = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'search_notes', {
      query: 'MCP',
    });
    assert.equal(aliceSearch.structuredContent.data.notes.length, 1);
    assert.equal(aliceSearch.structuredContent.data.notes[0].title, 'Project Ideas');
  });

  await t.test('5. Unauthorized team workspace access is blocked', async () => {
    const teamId = '675000000000000000000001';

    // Alice (member) can create and list team tasks
    const aliceTeamCreate = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'create_task', {
      title: 'Deploy MCP Lambda',
      teamId,
      priority: 'urgent',
    });
    assert.equal(aliceTeamCreate.isError, undefined);

    const aliceTeamList = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'list_tasks', {
      workspace: 'team',
      teamId,
    });
    assert.equal(aliceTeamList.structuredContent.data.tasks.length, 1);

    // Bob (NOT a member) is blocked on team tasks, team notes, team events, and team stats
    const bobTeamList = await callMcpTool(mcpBaseUrl, bobAuth.tokens.access_token, 'list_tasks', {
      teamId,
    });
    assert.equal(bobTeamList.isError, true);
    assert.equal(bobTeamList.structuredContent.error.code, 'AUTHORIZATION_ERROR');

    const bobTeamCreate = await callMcpTool(mcpBaseUrl, bobAuth.tokens.access_token, 'create_task', {
      title: 'Unauthorized Task',
      teamId,
    });
    assert.equal(bobTeamCreate.isError, true);
    assert.equal(bobTeamCreate.structuredContent.error.code, 'AUTHORIZATION_ERROR');

    const bobTeamNotes = await callMcpTool(mcpBaseUrl, bobAuth.tokens.access_token, 'list_notes', {
      teamId,
    });
    assert.equal(bobTeamNotes.isError, true);
    assert.equal(bobTeamNotes.structuredContent.error.code, 'AUTHORIZATION_ERROR');

    const bobTeamEvents = await callMcpTool(mcpBaseUrl, bobAuth.tokens.access_token, 'list_calendar_events', {
      teamId,
    });
    assert.equal(bobTeamEvents.isError, true);
    assert.equal(bobTeamEvents.structuredContent.error.code, 'AUTHORIZATION_ERROR');
  });

  await t.test('8 & 9 & 10. Reminders, Calendar, Habits, Focus Sessions, and Analytics', async () => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    // Reminders
    const remCreate = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'create_reminder', {
      title: 'Team Standup Meeting',
      description: 'Daily sync',
      scheduledTime: `${tomorrow}T10:00:00.000Z`,
      priority: 'high',
    });
    assert.equal(remCreate.isError, undefined);
    const remList = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'list_reminders', {
      date: tomorrow,
      status: 'upcoming',
    });
    assert.equal(remList.structuredContent.data.reminders.length, 1);
    assert.equal(remList.structuredContent.data.reminders[0].title, 'Team Standup Meeting');

    // Calendar Events
    const evtCreate = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'create_calendar_event', {
      title: 'Architecture Review',
      startDate: `${tomorrow}T14:00:00.000Z`,
      endDate: `${tomorrow}T15:00:00.000Z`,
      meetingType: 'online',
    });
    assert.equal(evtCreate.isError, undefined);
    const evtList = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'list_calendar_events', {
      startDate: tomorrow,
      endDate: tomorrow,
    });
    assert.equal(evtList.structuredContent.data.events.length, 1);
    assert.equal(evtList.structuredContent.data.events[0].title, 'Architecture Review');

    // Habits
    const habCreate = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'create_habit', {
      name: 'Morning Reading',
      frequency: 'daily',
    });
    assert.equal(habCreate.isError, undefined);
    const habitId = habCreate.structuredContent.data.habit.id;

    const habToggle = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'toggle_habit_completion', {
      habitId,
      completed: true,
    });
    assert.equal(habToggle.structuredContent.data.completed, true);

    const habStats = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'get_habit_statistics', {
      days: 7,
    });
    assert.equal(habStats.structuredContent.data.totalHabits, 1);
    assert.equal(habStats.structuredContent.data.completedToday, 1);
    assert.equal(habStats.structuredContent.data.todayCompletionRatePercent, 100);

    // Focus Sessions
    const focStart = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'start_focus_session', {
      type: 'work',
      plannedDurationMinutes: 25,
      tag: 'Coding',
    });
    assert.equal(focStart.isError, undefined);
    const focEnd = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'end_focus_session', {
      durationMinutes: 25,
    });
    assert.equal(focEnd.structuredContent.data.session.completed, true);
    assert.equal(focEnd.structuredContent.data.session.durationMinutes, 25);

    const focStats = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'get_focus_statistics', {
      days: 7,
    });
    assert.equal(focStats.structuredContent.data.totalWorkMinutesAllTime, 25);

    // Analytics
    const overview = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'get_productivity_overview', {});
    assert.equal(overview.isError, undefined);
    assert.equal(overview.structuredContent.data.score, 78);

    const taskStats = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'get_task_statistics', {});
    assert.equal(taskStats.structuredContent.data.totalTasks, 1);
    assert.equal(taskStats.structuredContent.data.completedTasks, 1);

    const weeklyReport = await callMcpTool(
      mcpBaseUrl,
      aliceAuth.tokens.access_token,
      'get_weekly_productivity_report',
      {}
    );
    assert.equal(weeklyReport.isError, undefined);
    assert.equal(weeklyReport.structuredContent.data.focus.weeklyWorkMinutes, 25);
  });

  await t.test('11. Invalid tool inputs return clean validation errors', async () => {
    // SDK schema validation error (empty title)
    const emptyTitle = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'create_task', {
      title: '',
    });
    assert.equal(emptyTitle.isError, true);

    // Handler validation error (bad ID)
    const badId = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'complete_task', {
      taskId: 'bad id with spaces!',
    });
    assert.equal(badId.isError, true);
    assert.equal(badId.structuredContent.error.code, 'VALIDATION_ERROR');

    // Invalid date
    const badDate = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'create_reminder', {
      title: 'Test',
      scheduledTime: 'not-a-date',
    });
    assert.equal(badDate.isError, true);
    assert.equal(badDate.structuredContent.error.code, 'VALIDATION_ERROR');

    // endDate before startDate
    const badRange = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'list_calendar_events', {
      startDate: '2026-12-10',
      endDate: '2026-12-01',
    });
    assert.equal(badRange.isError, true);
    assert.equal(badRange.structuredContent.error.code, 'VALIDATION_ERROR');
  });

  await t.test('12. Backend API failures and timeouts are handled gracefully', async () => {
    mockBackend.setFailureMode(true);
    const errRes = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'list_tasks', {});
    assert.equal(errRes.isError, true);
    assert.equal(errRes.structuredContent.error.code, 'BACKEND_API_ERROR');
    mockBackend.setFailureMode(false);

    // Timeout simulation (apiClient timeout is 300ms)
    mockBackend.setDelayMs(450);
    const timeoutRes = await callMcpTool(mcpBaseUrl, aliceAuth.tokens.access_token, 'list_notes', {});
    assert.equal(timeoutRes.isError, true);
    assert.equal(timeoutRes.structuredContent.error.code, 'BACKEND_API_ERROR');
    assert.match(timeoutRes.structuredContent.error.message, /timed out/i);
    mockBackend.setDelayMs(0);
  });

  await t.test('13. Token revocation blocks subsequent MCP calls', async () => {
    const revokeRes = await fetch(`${mcpBaseUrl}/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: bobAuth.clientInfo.client_id,
        token: bobAuth.tokens.access_token,
        token_type_hint: 'access_token',
      }),
    });
    assert.equal(revokeRes.status, 200);

    const afterRevoke = await callMcpJsonRpc(mcpBaseUrl, bobAuth.tokens.access_token, 'tools/list', {});
    assert.equal(afterRevoke.status, 401);
  });
});
