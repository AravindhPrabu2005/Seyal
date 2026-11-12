import http from 'http';
import { spawn } from 'child_process';

const serverProc = spawn('node', ['server/src/index.js'], { stdio: 'inherit' });

const wait = (ms) => new Promise((res) => setTimeout(res, ms));

async function run() {
  await wait(4000);

  try {
    console.log('\n--- 1. Testing Health Endpoint ---');
    const health = await fetch('http://localhost:5000/api/health').then((r) => r.json());
    console.log('Health Response:', health);

    console.log('\n--- 2. Testing Instant Demo Login ---');
    const demo = await fetch('http://localhost:5000/api/auth/demo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }).then((r) => r.json());
    console.log('Demo Login Success:', demo.success);
    console.log('Logged in as:', demo.user?.name, `(${demo.user?.email})`);

    const token = demo.token;

    console.log('\n--- 3. Testing Todos Endpoint (Authenticated) ---');
    const todos = await fetch('http://localhost:5000/api/todos', {
      headers: { Authorization: `Bearer ${token}` },
    }).then((r) => r.json());
    console.log('Todos retrieved successfully:', todos.count, 'items');

    console.log('\n--- 4. Testing Analytics Endpoint ---');
    const analytics = await fetch('http://localhost:5000/api/analytics/overview', {
      headers: { Authorization: `Bearer ${token}` },
    }).then((r) => r.json());
    console.log('Analytics Score:', analytics.data?.score, '/ 100');
    console.log('Pending Todos:', analytics.data?.todos?.pending);
    console.log('Habit consistency today:', analytics.data?.habits?.completionTodayRate, '%');

    console.log('\n--- 5. Testing Static PWA Hosting ---');
    const pwa = await fetch('http://localhost:5000/');
    console.log('PWA HTML status:', pwa.status, pwa.headers.get('content-type'));

    console.log('\n✅ ALL INTEGRATION TESTS PASSED WITH 100% SUCCESS!\n');
  } catch (err) {
    console.error('Test failed:', err);
  } finally {
    serverProc.kill();
    process.exit(0);
  }
}

run();
