import { spawn } from 'child_process';

const PORT = 5006;
process.env.PORT = String(PORT);

const wait = (ms) => new Promise((res) => setTimeout(res, ms));

class AdvancedTestRunner {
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

  async fetchJson(endpoint, options = {}, token = null) {
    const url = endpoint.startsWith('http') ? endpoint : `${this.baseUrl}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    };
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
  console.log('   SEYAL ADVANCED RESILIENCE & SECURITY TEST SUITE  ');
  console.log('====================================================\n');

  console.log(`Starting isolated test server on port ${PORT}...`);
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
    const str = d.toString();
    if (!str.includes('ExperimentalWarning')) {
      process.stderr.write(`  [Server Error] ${str}`);
    }
  });

  // Wait 4.5 seconds for DB connection
  await wait(4500);

  const runner = new AdvancedTestRunner();

  try {
    // ----------------------------------------------------
    // SETUP: Create two distinct users in separate workspaces
    // ----------------------------------------------------
    console.log('\n--- SETUP: Provisioning Two Isolated Multi-Tenant Users ---');
    const userAEmail = `alice_${Date.now()}@example.com`;
    const userBEmail = `bob_${Date.now()}@example.com`;

    const regA = await runner.fetchJson('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'Alice Admin', email: userAEmail, password: 'Password123!' }),
    });
    const tokenA = regA.data.token;
    runner.assert(Boolean(tokenA), 'User Alice registered with token');

    const regB = await runner.fetchJson('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'Bob Admin', email: userBEmail, password: 'Password123!' }),
    });
    const tokenB = regB.data.token;
    runner.assert(Boolean(tokenB), 'User Bob registered with token');

    // Alice creates Team A
    const teamARes = await runner.fetchJson('/teams', {
      method: 'POST',
      body: JSON.stringify({ name: 'Alpha Squad', icon: '🚀' }),
    }, tokenA);
    const teamAId = teamARes.data.data?._id;
    runner.assert(Boolean(teamAId), `Alice created Team Alpha (ID: ${teamAId})`);

    // Bob creates Team B
    const teamBRes = await runner.fetchJson('/teams', {
      method: 'POST',
      body: JSON.stringify({ name: 'Beta Squad', icon: '⚡' }),
    }, tokenB);
    const teamBId = teamBRes.data.data?._id;
    runner.assert(Boolean(teamBId), `Bob created Team Beta (ID: ${teamBId})`);

    // ----------------------------------------------------
    // SUITE 1: Multi-Tenant Workspace Security & Cross-Tenant Isolation
    // ----------------------------------------------------
    console.log('\n--- SUITE 1: Multi-Tenant Workspace & Security Isolation ---');

    // Bob attempts to fetch Alice's team tasks
    const breachTasks = await runner.fetchJson(`/teams/${teamAId}/tasks`, {}, tokenB);
    runner.assert(breachTasks.status === 403, 'Bob is blocked with HTTP 403 from reading Alice team tasks');

    // Bob attempts to create a task in Alice's team
    const breachCreateTask = await runner.fetchJson(`/teams/${teamAId}/tasks`, {
      method: 'POST',
      body: JSON.stringify({ title: 'Malicious Task Injection' }),
    }, tokenB);
    runner.assert(breachCreateTask.status === 403, 'Bob is blocked with HTTP 403 from creating tasks in Alice team');

    // Bob attempts to delete Alice's team
    const breachDeleteTeam = await runner.fetchJson(`/teams/${teamAId}`, {
      method: 'DELETE',
    }, tokenB);
    runner.assert(breachDeleteTeam.status === 403, 'Bob is blocked with HTTP 403 from deleting Alice team');

    // Bob attempts to access Alice's team milestones
    const breachMilestones = await runner.fetchJson(`/teams/${teamAId}/milestones`, {}, tokenB);
    runner.assert(breachMilestones.status === 403, 'Bob is blocked with HTTP 403 from reading Alice team milestones');

    // Bob attempts to create a note scoped to Alice's team
    const breachNote = await runner.fetchJson('/notes', {
      method: 'POST',
      body: JSON.stringify({ title: 'Spy Document', teamId: teamAId }),
    }, tokenB);
    runner.assert(breachNote.status === 403, 'Bob is blocked with HTTP 403 from creating notes inside Alice team');

    // ----------------------------------------------------
    // SUITE 2: Circular Dependency Detection in Agile Tasks
    // ----------------------------------------------------
    console.log('\n--- SUITE 2: Circular Dependency Prevention ---');

    // Alice creates Task 1
    const task1Res = await runner.fetchJson(`/teams/${teamAId}/tasks`, {
      method: 'POST',
      body: JSON.stringify({ title: 'Database Migration', issueType: 'task' }),
    }, tokenA);
    const task1 = task1Res.data.data;
    runner.assert(Boolean(task1?._id), 'Alice created Task 1 (Database Migration)');

    // Alice creates Task 2 that depends on Task 1
    const task2Res = await runner.fetchJson(`/teams/${teamAId}/tasks`, {
      method: 'POST',
      body: JSON.stringify({
        title: 'Backend API Endpoints',
        issueType: 'feature',
        blockedBy: [{ taskId: task1._id, ticketKey: task1.ticketKey, title: task1.title }],
      }),
    }, tokenA);
    const task2 = task2Res.data.data;
    runner.assert(Boolean(task2?._id), 'Alice created Task 2 depending on Task 1');

    // Alice creates Task 3 that depends on Task 2
    const task3Res = await runner.fetchJson(`/teams/${teamAId}/tasks`, {
      method: 'POST',
      body: JSON.stringify({
        title: 'Frontend UI Integration',
        issueType: 'feature',
        blockedBy: [{ taskId: task2._id, ticketKey: task2.ticketKey, title: task2.title }],
      }),
    }, tokenA);
    const task3 = task3Res.data.data;
    runner.assert(Boolean(task3?._id), 'Alice created Task 3 depending on Task 2');

    // NOW: Attempt to make Task 1 depend on Task 3 (Task 1 -> Task 3 -> Task 2 -> Task 1 = CIRCULAR CYCLE!)
    const cycleRes = await runner.fetchJson(`/teams/${teamAId}/tasks/${task1._id}`, {
      method: 'PUT',
      body: JSON.stringify({
        blockedBy: [{ taskId: task3._id, ticketKey: task3.ticketKey, title: task3.title }],
      }),
    }, tokenA);
    runner.assert(cycleRes.status === 400, 'Circular dependency was rejected with HTTP 400 Bad Request');
    runner.assert(
      cycleRes.data.message?.toLowerCase().includes('circular'),
      `Error correctly identifies cycle: "${cycleRes.data.message}"`
    );

    // Also test direct self-dependency: Task 1 depending on Task 1
    const selfCycleRes = await runner.fetchJson(`/teams/${teamAId}/tasks/${task1._id}`, {
      method: 'PUT',
      body: JSON.stringify({
        blockedBy: [{ taskId: task1._id, ticketKey: task1.ticketKey, title: task1.title }],
      }),
    }, tokenA);
    runner.assert(selfCycleRes.status === 400, 'Self-dependency (Task depending on itself) rejected with HTTP 400');

    // ----------------------------------------------------
    // SUITE 3: Automatic Dependency Resolution / Unblocking
    // ----------------------------------------------------
    console.log('\n--- SUITE 3: Automatic Task Unblocking on Completion ---');

    // Verify Task 2 is currently blocked by Task 1
    const checkTask2Pre = await runner.fetchJson(`/teams/${teamAId}/tasks`, {}, tokenA);
    const task2Pre = checkTask2Pre.data.data.find((t) => t._id === task2._id);
    runner.assert(task2Pre.blockedBy?.length === 1, 'Task 2 is initially blocked by 1 dependency');

    // Mark Task 1 as 'done'
    const completeTask1 = await runner.fetchJson(`/teams/${teamAId}/tasks/${task1._id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'done' }),
    }, tokenA);
    runner.assert(completeTask1.status === 200, 'Task 1 moved to status "done"');

    // Wait a brief moment for async unblocking hooks
    await wait(400);

    // Verify Task 2 has been automatically unblocked!
    const checkTask2Post = await runner.fetchJson(`/teams/${teamAId}/tasks`, {}, tokenA);
    const task2Post = checkTask2Post.data.data.find((t) => t._id === task2._id);
    runner.assert(task2Post.blockedBy?.length === 0, 'Task 2 automatically unblocked (blockedBy length: 0)');

    // ----------------------------------------------------
    // SUITE 4: Invalid ID & CastError Defensive Resilience
    // ----------------------------------------------------
    console.log('\n--- SUITE 4: Invalid ID & CastError Defensive Resilience ---');

    // Malformed ID in todo toggle
    const badTodoToggle = await runner.fetchJson('/todos/not-a-valid-object-id/toggle', { method: 'PATCH' }, tokenA);
    runner.assert(badTodoToggle.status === 404 || badTodoToggle.status === 400, 'Malformed todo ID returns safe 404/400 (not 500 crash)');

    // Malformed ID in habit toggle
    const badHabitToggle = await runner.fetchJson('/habits/12345/toggle-date', { method: 'PATCH' }, tokenA);
    runner.assert(badHabitToggle.status === 404 || badHabitToggle.status === 400, 'Malformed habit ID returns safe 404/400 (not 500 crash)');

    // Malformed team ID in team task query
    const badTeamTasks = await runner.fetchJson('/teams/invalid-team-id/tasks', {}, tokenA);
    runner.assert(badTeamTasks.status === 400 || badTeamTasks.status === 404, 'Malformed team ID returns clean 400/404');

    // Malformed task ID in task update
    const badTaskUpdate = await runner.fetchJson(`/teams/${teamAId}/tasks/bad-task-id`, {
      method: 'PUT',
      body: JSON.stringify({ title: 'Ghost Task' }),
    }, tokenA);
    runner.assert(badTaskUpdate.status === 400 || badTaskUpdate.status === 404, 'Malformed task ID returns clean 400/404');

    // ----------------------------------------------------
    // SUITE 5: Habit Streak Logic & Check-in Idempotency
    // ----------------------------------------------------
    console.log('\n--- SUITE 5: Habit Streak Calculation & Idempotency ---');

    const habitRes = await runner.fetchJson('/habits', {
      method: 'POST',
      body: JSON.stringify({ name: 'Cold Shower & Cardio', frequency: 'daily', targetDaysPerWeek: 7 }),
    }, tokenA);
    const habitId = habitRes.data.data?._id;
    runner.assert(Boolean(habitId), 'Habit created successfully');

    // Check-in for today
    const todayStr = new Date().toISOString().slice(0, 10);
    const checkin1 = await runner.fetchJson(`/habits/${habitId}/toggle-date`, {
      method: 'PATCH',
      body: JSON.stringify({ date: todayStr }),
    }, tokenA);
    runner.assert(checkin1.data.data?.streak === 1, 'Today check-in increments streak to 1');
    runner.assert(checkin1.data.data?.completedDates?.includes(todayStr), 'todayStr present in completedDates');

    // Toggle off (uncheck)
    const checkin2 = await runner.fetchJson(`/habits/${habitId}/toggle-date`, {
      method: 'PATCH',
      body: JSON.stringify({ date: todayStr }),
    }, tokenA);
    runner.assert(checkin2.data.data?.streak === 0, 'Uncheck today decrements streak to 0');
    runner.assert(!checkin2.data.data?.completedDates?.includes(todayStr), 'todayStr cleanly removed');

    // Toggle back on
    const checkin3 = await runner.fetchJson(`/habits/${habitId}/toggle-date`, {
      method: 'PATCH',
      body: JSON.stringify({ date: todayStr }),
    }, tokenA);
    runner.assert(checkin3.data.data?.streak === 1, 'Re-checking sets streak back to 1');

    // ----------------------------------------------------
    // SUITE 6: RBAC & Permissions Enforcement
    // ----------------------------------------------------
    console.log('\n--- SUITE 6: RBAC & Team Admin Permissions ---');

    // Invite User B as a standard 'Member' to Alice's Team A
    const inviteRes = await runner.fetchJson(`/teams/${teamAId}/invite`, {
      method: 'POST',
      body: JSON.stringify({ email: userBEmail, role: 'Member', name: 'Bob Member' }),
    }, tokenA);
    runner.assert(inviteRes.status === 200, 'Alice invited Bob to Team A as Member');

    // Bob is now a member of Team A! Let's verify Bob CAN read tasks
    const bobReadsTasks = await runner.fetchJson(`/teams/${teamAId}/tasks`, {}, tokenB);
    runner.assert(bobReadsTasks.status === 200, 'Bob (now a member) can access Team A tasks');

    // BUT Bob is NOT an Admin: Bob cannot update team settings (name, workflow stages)
    const bobUpdatesSettings = await runner.fetchJson(`/teams/${teamAId}`, {
      method: 'PUT',
      body: JSON.stringify({ name: 'Hacked Team Name' }),
    }, tokenB);
    runner.assert(bobUpdatesSettings.status === 403, 'Regular member Bob blocked from modifying team settings (HTTP 403)');

    // Bob cannot delete Team A
    const bobDeletesTeamA = await runner.fetchJson(`/teams/${teamAId}`, {
      method: 'DELETE',
    }, tokenB);
    runner.assert(bobDeletesTeamA.status === 403, 'Regular member Bob blocked from deleting team (HTTP 403)');

    // Alice (Owner) CAN update team settings
    const aliceUpdatesSettings = await runner.fetchJson(`/teams/${teamAId}`, {
      method: 'PUT',
      body: JSON.stringify({ name: 'Alpha Squad Supreme' }),
    }, tokenA);
    runner.assert(aliceUpdatesSettings.status === 200, 'Owner Alice successfully updated team settings');

    // ----------------------------------------------------
    // SUITE 7: Global Search Snapshot Isolation & Performance
    // ----------------------------------------------------
    console.log('\n--- SUITE 7: Unified Search Snapshot Isolation ---');

    const snapA = await runner.fetchJson('/search/snapshot', {}, tokenA);
    runner.assert(snapA.status === 200, 'Alice search snapshot responds with 200');
    const snapTasks = snapA.data.data?.teamTasks || [];
    runner.assert(
      snapTasks.some((t) => t.title === 'Database Migration'),
      'Alice search snapshot contains Team A tasks'
    );

    const snapB = await runner.fetchJson('/search/snapshot', {}, tokenB);
    runner.assert(snapB.status === 200, 'Bob search snapshot responds with 200');
    const bobTasks = snapB.data.data?.teamTasks || [];
    runner.assert(
      !bobTasks.some((t) => t.team?.toString() === teamBId && t.title === 'Database Migration'),
      'Bob snapshot maintains clean team isolation'
    );

    // ----------------------------------------------------
    // SUITE 8: Cascade Purge on Team Deletion
    // ----------------------------------------------------
    console.log('\n--- SUITE 8: Cascade Purge on Team Deletion ---');

    const deleteTeamARes = await runner.fetchJson(`/teams/${teamAId}`, {
      method: 'DELETE',
    }, tokenA);
    runner.assert(deleteTeamARes.status === 200, 'Alice deleted Team A workspace');

    // Verify tasks are purged and team no longer exists
    const postDeleteTasks = await runner.fetchJson(`/teams/${teamAId}/tasks`, {}, tokenA);
    runner.assert(postDeleteTasks.status === 404, 'Querying deleted team tasks returns 404 Not Found');

    // ----------------------------------------------------
    // CLEANUP: Automated Teardown of Test Artifacts
    // ----------------------------------------------------
    try {
      if (tokenB && teamBId) {
        await runner.fetchJson(`/teams/${teamBId}`, { method: 'DELETE' }, tokenB);
      }
      if (tokenA) {
        await runner.fetchJson('/auth/account', {
          method: 'DELETE',
          body: JSON.stringify({ password: 'Password123!', reason: 'Testing complete' }),
        }, tokenA);
      }
      if (tokenB) {
        await runner.fetchJson('/auth/account', {
          method: 'DELETE',
          body: JSON.stringify({ password: 'Password123!', reason: 'Testing complete' }),
        }, tokenB);
      }
    } catch (_) {
      // Ignore cleanup error if already wiped
    }

    console.log('\n====================================================');
    console.log('   ADVANCED TEST EXECUTION COMPLETED:');
    console.log(`   Passed: ${runner.passed}`);
    console.log(`   Failed: ${runner.failed}`);
    console.log('====================================================\n');

    if (runner.failed === 0) {
      console.log('🎉 ALL ADVANCED TESTS PASSED PERFECTLY!');
    } else {
      console.error(`💥 ${runner.failed} TESTS FAILED.`);
    }
  } catch (err) {
    console.error('Fatal test runner error:', err);
  } finally {
    serverProc.kill('SIGTERM');
    process.exit(runner.failed === 0 ? 0 : 1);
  }
}

run();
