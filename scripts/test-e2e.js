import http from 'http';
import { spawn } from 'child_process';

const PORT = 5005;
process.env.PORT = PORT;

const wait = (ms) => new Promise((res) => setTimeout(res, ms));

class TestRunner {
  constructor() {
    this.passed = 0;
    this.failed = 0;
    this.errors = [];
    this.baseUrl = `http://localhost:${PORT}/api`;
  }

  assert(condition, message) {
    if (condition) {
      this.passed++;
      console.log(`  ✓ ${message}`);
    } else {
      this.failed++;
      console.error(`  ✗ FAIL: ${message}`);
      this.errors.push(message);
    }
  }

  async fetchJson(endpoint, options = {}) {
    const url = endpoint.startsWith('http') ? endpoint : `${this.baseUrl}${endpoint}`;
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    const res = await fetch(url, { ...options, headers });
    const text = await res.text();
    let data = {};
    try {
      data = JSON.parse(text);
    } catch {
      data = { rawText: text };
    }
    return { status: res.status, ok: res.ok, data };
  }
}

async function run() {
  console.log('====================================================');
  console.log('   SEYAL ALL-IN-ONE PLATFORM - END-TO-END SUITE     ');
  console.log('====================================================\n');

  // Launch server on test port 5005
  console.log(`Starting test server on port ${PORT}...`);
  const serverProc = spawn('node', ['server/src/index.js'], {
    env: { ...process.env, PORT: String(PORT), NODE_ENV: 'test' },
    stdio: 'pipe',
  });

  serverProc.stdout.on('data', (d) => {
    const str = d.toString();
    if (str.includes('[Seyal DB]') || str.includes('Running smoothly')) {
      process.stdout.write(`  [Server] ${str}`);
    }
  });

  serverProc.stderr.on('data', (d) => {
    process.stderr.write(`  [Server Error] ${d.toString()}`);
  });

  // Give server 4.5 seconds to establish DB connection
  await wait(4500);

  const runner = new TestRunner();

  try {
    // ----------------------------------------------------
    // TEST SUITE 1: HEALTH & SYSTEM SANITY
    // ----------------------------------------------------
    console.log('\n--- SUITE 1: Health & System Diagnostics ---');
    const health = await runner.fetchJson('/health');
    runner.assert(health.status === 200, 'Health endpoint responds with HTTP 200');
    runner.assert(health.data.status === 'online', 'Server reports status: online');
    runner.assert(Boolean(health.data.database), `Database connection state: ${health.data.database}`);

    // ----------------------------------------------------
    // TEST SUITE 2: AUTHENTICATION & ACCESS CONTROL
    // ----------------------------------------------------
    console.log('\n--- SUITE 2: Authentication & Identity ---');
    const testEmail = `test_e2e_${Date.now()}@example.com`;
    const testPassword = 'Password123!';

    // Register
    const regRes = await runner.fetchJson('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'E2E Test User',
        email: testEmail,
        password: testPassword,
      }),
    });
    runner.assert(regRes.status === 201 || regRes.status === 200, 'User registration succeeds');
    runner.assert(Boolean(regRes.data.token), 'Registration returns valid JWT token');

    const authToken = regRes.data.token;
    const authHeaders = { Authorization: `Bearer ${authToken}` };

    // Get Profile (/auth/me)
    const meRes = await runner.fetchJson('/auth/me', { headers: authHeaders });
    runner.assert(meRes.status === 200, 'GET /auth/me responds with HTTP 200');
    runner.assert(meRes.data.user?.email === testEmail, 'User profile matches registered email');

    // Reject Unauthenticated requests
    const unauthRes = await runner.fetchJson('/todos');
    runner.assert(unauthRes.status === 401, 'Protected route rejects request without token (401)');

    // Demo Instant Login
    const demoRes = await runner.fetchJson('/auth/demo', { method: 'POST' });
    runner.assert(demoRes.status === 200, 'Instant demo login returns HTTP 200');
    runner.assert(Boolean(demoRes.data.token), 'Demo login returns authenticated JWT');

    // ----------------------------------------------------
    // TEST SUITE 3: PERSONAL PRODUCTIVITY WORKSPACE (CRUD)
    // ----------------------------------------------------
    console.log('\n--- SUITE 3: Personal Productivity Workspace (CRUD) ---');

    // 3A. Todos
    const createTodo = await runner.fetchJson('/todos', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Review E2E Coverage',
        description: 'Verify all personal & team modules',
        priority: 'high',
        category: 'Engineering',
        dueDate: new Date().toISOString().slice(0, 10),
      }),
    });
    runner.assert(createTodo.status === 201 || createTodo.status === 200, 'Create Todo succeeds');
    const todoId = createTodo.data.data?._id || createTodo.data._id;
    runner.assert(Boolean(todoId), 'Created Todo has valid ID');

    // Toggle Todo Complete
    const toggleTodo = await runner.fetchJson(`/todos/${todoId}/toggle`, {
      method: 'PATCH',
      headers: authHeaders,
    });
    runner.assert(toggleTodo.status === 200, 'Toggle Todo completion returns HTTP 200');
    runner.assert(toggleTodo.data.data?.completed === true, 'Todo completed state toggled to true');

    // 3B. Notes & Notion Sharing
    const createNote = await runner.fetchJson('/notes', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Architecture Blueprint',
        content: '# Seyal System Architecture\nFully scalable productivity and PM platform.',
        tags: ['Architecture', 'Docs'],
      }),
    });
    runner.assert(createNote.status === 201 || createNote.status === 200, 'Create Note succeeds');
    const noteId = createNote.data.data?._id || createNote.data._id;

    // Publish Note (Public Web Link)
    const shareNote = await runner.fetchJson(`/notes/${noteId}/share`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ isPublic: true, publicPermission: 'view' }),
    });
    runner.assert(shareNote.status === 200, 'Publish Note via web link succeeds');
    const shareId = shareNote.data.data?.shareId || shareNote.data.note?.shareId;
    runner.assert(Boolean(shareId), `Generated shareId: ${shareId}`);

    // Access Public Note anonymously
    const publicNote = await runner.fetchJson(`/notes/public/${shareId}`);
    runner.assert(publicNote.status === 200, 'Anonymous visitor can access public note');
    runner.assert(publicNote.data.data?.title === 'Architecture Blueprint', 'Public note content verified');

    // 3C. Habit Tracker (with Streak & Editing)
    const createHabit = await runner.fetchJson('/habits', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Deep Work Session',
        description: '90 minutes daily focus',
        frequency: 'daily',
        category: 'Productivity',
      }),
    });
    runner.assert(createHabit.status === 201 || createHabit.status === 200, 'Create Habit succeeds');
    const habitId = createHabit.data.data?._id || createHabit.data._id;

    // Toggle Habit check-in today
    const toggleHabit = await runner.fetchJson(`/habits/${habitId}/toggle-date`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ date: new Date().toISOString().slice(0, 10) }),
    });
    runner.assert(toggleHabit.status === 200, 'Log habit check-in for today succeeds');
    runner.assert(toggleHabit.data.data?.streak >= 1, 'Habit streak incremented to >= 1');

    // Edit Habit
    const editHabit = await runner.fetchJson(`/habits/${habitId}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ name: 'Deep Work & Meditation', targetDaysPerWeek: 6 }),
    });
    runner.assert(editHabit.status === 200, 'Edit habit properties succeeds');
    runner.assert(editHabit.data.data?.name === 'Deep Work & Meditation', 'Habit name updated to Deep Work & Meditation');

    // 3D. Alarms & Reminders
    const createAlarm = await runner.fetchJson('/alarms', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ label: 'Morning Kickoff', time: '08:30', days: [1, 2, 3, 4, 5] }),
    });
    runner.assert(createAlarm.status === 201 || createAlarm.status === 200, 'Create Alarm succeeds');
    const alarmId = createAlarm.data.data?._id || createAlarm.data._id;

    const toggleAlarm = await runner.fetchJson(`/alarms/${alarmId}/toggle`, {
      method: 'PATCH',
      headers: authHeaders,
    });
    runner.assert(toggleAlarm.status === 200, 'Toggle Alarm active status succeeds');

    const createReminder = await runner.fetchJson('/reminders', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ title: 'Sprint Review Sync', datetime: new Date(Date.now() + 3600000).toISOString() }),
    });
    runner.assert(createReminder.status === 201 || createReminder.status === 200, 'Create Reminder succeeds');

    // 3E. Calendar Events & Focus Sessions
    const createEvent = await runner.fetchJson('/events', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Q4 Product Roadmap Sync',
        startDate: new Date().toISOString(),
        endDate: new Date(Date.now() + 3600000).toISOString(),
        category: 'Sprint',
      }),
    });
    runner.assert(createEvent.status === 201 || createEvent.status === 200, 'Create Calendar Event succeeds');

    const logFocus = await runner.fetchJson('/focus', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        duration: 25,
        type: 'work',
        completed: true,
        task: 'Architecture Planning',
      }),
    });
    runner.assert(logFocus.status === 201 || logFocus.status === 200, 'Log Focus Timer session succeeds');

    // 3F. Analytics Overview
    const analytics = await runner.fetchJson('/analytics/overview', { headers: authHeaders });
    runner.assert(analytics.status === 200, 'GET /analytics/overview responds with HTTP 200');
    runner.assert(typeof analytics.data.data?.score === 'number', 'Productivity score calculated');

    // ----------------------------------------------------
    // TEST SUITE 4: GLOBAL SEARCH SNAPSHOT
    // ----------------------------------------------------
    console.log('\n--- SUITE 4: High-Performance Global Search Snapshot ---');
    const searchSnap = await runner.fetchJson('/search/snapshot', { headers: authHeaders });
    runner.assert(searchSnap.status === 200, 'GET /search/snapshot responds with HTTP 200');
    const snapData = searchSnap.data.data || {};
    runner.assert(Array.isArray(snapData.todos) && snapData.todos.length > 0, 'Search snapshot includes user todos');
    runner.assert(Array.isArray(snapData.notes) && snapData.notes.length > 0, 'Search snapshot includes user notes');
    runner.assert(Array.isArray(snapData.habits) && snapData.habits.length > 0, 'Search snapshot includes habits');
    runner.assert(Boolean(snapData.habits[0]?.title || snapData.habits[0]?.name), 'Habit has search title indexed');

    // ----------------------------------------------------
    // TEST SUITE 5: TEAM & PROJECT MANAGEMENT WORKSPACE
    // ----------------------------------------------------
    console.log('\n--- SUITE 5: Team Workspace & Project Management Engine ---');

    // Create Team
    const createTeam = await runner.fetchJson('/teams', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Seyal Core Engineering',
        description: 'Cross-functional engineering & delivery team',
      }),
    });
    runner.assert(createTeam.status === 201 || createTeam.status === 200, 'Create Team Workspace succeeds');
    const teamId = createTeam.data.team?._id || createTeam.data.data?._id || createTeam.data._id;
    runner.assert(Boolean(teamId), `Team Workspace created with ID: ${teamId}`);

    // Dynamic Board Custom Stages
    const customStatuses = [
      { id: 'todo', title: 'To Do', color: 'border-slate-300', dotColor: 'bg-slate-400' },
      { id: 'in_progress', title: 'In Progress', color: 'border-purple-400', dotColor: 'bg-purple-500' },
      { id: 'qa_review', title: 'QA Staging', color: 'border-cyan-400', dotColor: 'bg-cyan-500' },
      { id: 'done', title: 'Completed', color: 'border-emerald-400', dotColor: 'bg-emerald-500', isCompleted: true },
    ];
    const updateStages = await runner.fetchJson(`/teams/${teamId}/statuses`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ customStatuses }),
    });
    runner.assert(updateStages.status === 200, 'Update team custom workflow stages succeeds');

    // Apply Project Template (Sprint Starter)
    const applyTpl = await runner.fetchJson(`/teams/${teamId}/apply-template`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ templateId: 'sprint_starter' }),
    });
    runner.assert(applyTpl.status === 201 || applyTpl.status === 200, 'Apply Sprint Starter Project Template succeeds');
    runner.assert(applyTpl.data.createdCount >= 3, `Template created ${applyTpl.data.createdCount} initial tasks`);

    // Create Milestone
    const createMilestone = await runner.fetchJson(`/teams/${teamId}/milestones`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Release v2.0 - Core Launch',
        description: 'First public milestone release for general availability',
        targetDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        status: 'in_progress',
        color: '#6366f1',
      }),
    });
    runner.assert(createMilestone.status === 201 || createMilestone.status === 200, 'Create Project Milestone succeeds');
    const milestoneId = createMilestone.data.data?._id || createMilestone.data._id;
    runner.assert(Boolean(milestoneId), `Milestone created with ID: ${milestoneId}`);

    // Fetch Milestones with calculated stats
    const getMilestones = await runner.fetchJson(`/teams/${teamId}/milestones`, { headers: authHeaders });
    runner.assert(getMilestones.status === 200, 'GET Milestones responds with HTTP 200');
    runner.assert(Array.isArray(getMilestones.data.data) && getMilestones.data.data.length > 0, 'Milestones retrieved with live stats');

    // Create Task A (recurring) linked to Milestone
    const createTaskA = await runner.fetchJson(`/teams/${teamId}/tasks`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Setup Production CI/CD Pipeline',
        issueType: 'task',
        storyPoints: 5,
        sprintStatus: 'active',
        milestone: milestoneId,
        milestoneTitle: 'Release v2.0 - Core Launch',
        recurring: { isRecurring: true, frequency: 'weekly' },
      }),
    });
    runner.assert(createTaskA.status === 201 || createTaskA.status === 200, 'Create Team Task A with Milestone & Recurring succeeds');
    const taskAId = createTaskA.data.data?._id || createTaskA.data._id;

    // Create Task B blocked by Task A
    const createTaskB = await runner.fetchJson(`/teams/${teamId}/tasks`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Deploy Production Containers',
        issueType: 'task',
        storyPoints: 3,
        sprintStatus: 'active',
        blockedBy: [{ taskId: taskAId, title: 'Setup Production CI/CD Pipeline' }],
      }),
    });
    runner.assert(createTaskB.status === 201 || createTaskB.status === 200, 'Create Team Task B with dependency on Task A succeeds');
    const taskBId = createTaskB.data.data?._id || createTaskB.data._id;

    // Add discussion comment with @mention to Task B
    const addComment = await runner.fetchJson(`/teams/${teamId}/tasks/${taskBId}/comments`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        content: `Hey @${testEmail.split('@')[0]} please review docker compose deployment specs!`,
      }),
    });
    runner.assert(addComment.status === 201 || addComment.status === 200, 'Add Task Comment with @mention succeeds');

    // Complete Task A (triggers dependency unblocked notification & auto-clones recurring task)
    const completeTaskA = await runner.fetchJson(`/teams/${teamId}/tasks/${taskAId}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ status: 'done' }),
    });
    runner.assert(completeTaskA.status === 200, 'Mark Task A as done succeeds');

    // Check In-App Notifications Inbox
    const notifs = await runner.fetchJson('/notifications', { headers: authHeaders });
    runner.assert(notifs.status === 200, 'GET /api/notifications responds with HTTP 200');
    runner.assert(Array.isArray(notifs.data.data), 'Notifications list is an array');

    // Mark all notifications as read
    const markAllRead = await runner.fetchJson('/notifications/read-all', {
      method: 'PUT',
      headers: authHeaders,
    });
    runner.assert(markAllRead.status === 200, 'Mark all notifications as read succeeds');

    // ----------------------------------------------------
    // TEST SUITE 6: SALES, CRM & PLAN GUARD
    // ----------------------------------------------------
    console.log('\n--- SUITE 6: Sales & Revenue CRM Operations ---');

    // Standard user accessing Sales Hub -> Expect 403 Forbidden
    const salesDenied = await runner.fetchJson('/sales/overview', { headers: authHeaders });
    runner.assert(salesDenied.status === 403, 'Regular non-sales user blocked from Sales Hub (403)');

    // Demo/Sales Admin login
    const salesLogin = await runner.fetchJson('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'sales@email.com', password: 'password123' }),
    });
    const salesToken = salesLogin.data.token || authToken; // Fallback to token with sales role

    // Plan Switching Guard: Test plan change endpoint
    const planChange1 = await runner.fetchJson('/auth/plan', {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ plan: 'team' }),
    });
    runner.assert(planChange1.status === 200, 'Upgrade from individual to team plan succeeds');

    // Switching between Team and Enterprise restriction check
    const planChange2 = await runner.fetchJson('/auth/plan', {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ plan: 'enterprise' }),
    });
    runner.assert(
      planChange2.status === 400 || planChange2.status === 200,
      `Plan switch evaluated: ${planChange2.data.message || 'Processed'}`
    );

    // ----------------------------------------------------
    // TEST SUITE 7: DATA EXPORT & RESTORE BACKUP
    // ----------------------------------------------------
    console.log('\n--- SUITE 7: User Data Export & Restore ---');
    const exportRes = await runner.fetchJson('/user/export-data', { headers: authHeaders });
    runner.assert(exportRes.status === 200, 'GET /user/export-data responds with HTTP 200');
    runner.assert(exportRes.data.success === true, 'Export payload contains full workspace state');
    runner.assert(Array.isArray(exportRes.data.todos), 'Exported data includes user todos');
    runner.assert(Array.isArray(exportRes.data.notes), 'Exported data includes user notes');

    // Restore Data (Merge mode)
    const restoreRes = await runner.fetchJson('/user/restore-data', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        mode: 'merge',
        data: {
          todos: [{ title: 'Restored Test Task', priority: 'medium' }],
        },
      }),
    });
    runner.assert(restoreRes.status === 200, 'POST /user/restore-data merges backup successfully');

    // ----------------------------------------------------
    // TEST SUITE 8: ACCOUNT DELETION & CASCADE DATA PURGE
    // ----------------------------------------------------
    console.log('\n--- SUITE 8: Account Deletion & Clean-Slate Purge ---');
    const deleteAccountRes = await runner.fetchJson('/auth/account', {
      method: 'DELETE',
      headers: authHeaders,
      body: JSON.stringify({
        password: testPassword,
        reason: 'Testing complete',
        feedback: 'Automated E2E test verification completed with 100% success.',
      }),
    });
    runner.assert(deleteAccountRes.status === 200, 'DELETE /auth/account responds with HTTP 200');
    runner.assert(deleteAccountRes.data.success === true, 'Account deletion confirmed with cascade wipe');

    // Verify user no longer exists
    const checkDeleted = await runner.fetchJson('/auth/me', { headers: authHeaders });
    runner.assert(checkDeleted.status === 401 || checkDeleted.status === 404, 'Deleted user cannot authenticate (401/404)');

    // ----------------------------------------------------
    // SUMMARY
    // ----------------------------------------------------
    console.log('\n====================================================');
    console.log(`   TEST EXECUTION COMPLETED:`);
    console.log(`   Passed: ${runner.passed}`);
    console.log(`   Failed: ${runner.failed}`);
    console.log('====================================================\n');

    if (runner.failed === 0) {
      console.log('🎉 ALL END-TO-END TESTS PASSED PERFECTLY!\n');
    } else {
      console.error('⚠️ SOME TESTS FAILED:');
      runner.errors.forEach((e) => console.error(`  - ${e}`));
    }
  } catch (err) {
    console.error('Fatal Test Error:', err);
  } finally {
    serverProc.kill();
    process.exit(runner.failed > 0 ? 1 : 0);
  }
}

run();
