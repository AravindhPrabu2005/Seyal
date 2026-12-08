import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';

function base64urlSha256(input) {
  return crypto.createHash('sha256').update(input).digest('base64url');
}

test('Real Seyal Express App + Mounted MCP Server Integration', async (t) => {
  const testPort = 5058;
  process.env.PORT = String(testPort);
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'integration_test_jwt_secret_key_32_chars';
  process.env.MCP_OAUTH_SECRET = 'integration_test_mcp_oauth_secret_32_chars';
  process.env.MCP_PUBLIC_URL = `http://localhost:${testPort}`;
  process.env.SEYAL_API_BASE_URL = `http://127.0.0.1:${testPort}/api`;
  process.env.MONGODB_URI = 'mongodb://127.0.0.1:27099/seyal_test';
  process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS = '200';
  process.env.MONGODB_RETRY_COOLDOWN_MS = '60000';
  process.env.MCP_DISABLE_RATE_LIMIT = 'true';

  const { default: app } = await import('../src/index.js');
  const httpServer = http.createServer(app);
  await new Promise((resolve) => httpServer.listen(testPort, '127.0.0.1', resolve));

  const baseUrl = `http://localhost:${testPort}`;
  let userToken = '';

  t.after(async () => {
    if (userToken) {
      await fetch(`${baseUrl}/api/auth/account`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userToken}`,
        },
        body: JSON.stringify({ reason: 'Integration test cleanup' }),
      }).catch(() => {});
    }
    await new Promise((r) => httpServer.close(r));
  });

  // 1. Verify existing Seyal API health & registration
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.status, 'online');

  const email = `mcp_int_${Date.now()}@seyal.test`;
  const password = 'IntPassword123!';
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Integration User', email, password }),
  });
  assert.equal(regRes.status, 201);
  const regData = await regRes.json();
  assert.ok(regData.token);
  userToken = regData.token;

  // 2. Verify API Gateway stage prefix stripping still works and does NOT corrupt OAuth query strings
  const gwAuthRes = await fetch(
    `${baseUrl}/default/Seyal_Server/api/todos`,
    { headers: { Authorization: `Bearer ${userToken}` } }
  );
  assert.equal(gwAuthRes.status, 200);

  // 3. Full OAuth 2.1 + PKCE flow on the real mounted app
  const regClientRes = await fetch(`${baseUrl}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_name: 'ChatGPT Integration',
      redirect_uris: ['https://chatgpt.com/connector_platform_oauth_redirect'],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    }),
  });
  assert.equal(regClientRes.status, 201);
  const clientInfo = await regClientRes.json();

  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = base64urlSha256(codeVerifier);

  const authUrl = new URL(`${baseUrl}/authorize`);
  authUrl.searchParams.set('client_id', clientInfo.client_id);
  authUrl.searchParams.set('redirect_uri', 'https://chatgpt.com/connector_platform_oauth_redirect');
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('scope', 'seyal:read seyal:write seyal:workspaces');
  authUrl.searchParams.set('state', 'int_state');

  const formRes = await fetch(authUrl);
  assert.equal(formRes.status, 200);
  const html = await formRes.text();
  const csrfMatch = html.match(/name="csrf_token" value="([^"]+)"/);
  assert.ok(csrfMatch);

  const submitRes = await fetch(`${baseUrl}/authorize`, {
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
      state: 'int_state',
      csrf_token: csrfMatch[1],
      email,
      password,
      action: 'approve',
    }),
  });
  assert.equal(submitRes.status, 302);
  const code = new URL(submitRes.headers.get('location')).searchParams.get('code');
  assert.ok(code);

  const tokenRes = await fetch(`${baseUrl}/token`, {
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
  const { access_token: mcpToken } = await tokenRes.json();
  assert.ok(mcpToken);

  // 4. Execute real MCP tool calls hitting real Express routes + CollectionStore
  const callTool = async (name, args, id) => {
    const r = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        Authorization: `Bearer ${mcpToken}`,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id,
        method: 'tools/call',
        params: { name, arguments: args },
      }),
    });
    assert.equal(r.status, 200);
    const json = await r.json();
    return json.result;
  };

  const createdTask = await callTool(
    'create_task',
    { title: 'Real Express Task', priority: 'high', dueDate: '2026-12-12' },
    1
  );
  assert.equal(createdTask.isError, undefined);
  const createdId = createdTask.structuredContent.data.task.id;

  // Verify task actually exists in existing GET /api/todos
  const todosRes = await fetch(`${baseUrl}/api/todos`, {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  const todosJson = await todosRes.json();
  assert.ok(todosJson.data.some((item) => item._id === createdId && item.title === 'Real Express Task'));

  // Complete via MCP & verify focus start/end + analytics
  const completedTask = await callTool('complete_task', { taskId: createdId }, 2);
  assert.equal(completedTask.structuredContent.data.task.completed, true);

  const focusStart = await callTool('start_focus_session', { plannedDurationMinutes: 25, tag: 'Integration' }, 3);
  assert.equal(focusStart.structuredContent.data.session.completed, false);

  const focusEnd = await callTool('end_focus_session', { durationMinutes: 25 }, 4);
  assert.equal(focusEnd.structuredContent.data.session.completed, true);

  const overview = await callTool('get_productivity_overview', {}, 5);
  assert.equal(overview.structuredContent.data.todos.completed, 1);
  assert.equal(overview.structuredContent.data.focus.weekMinutes, 25);
});
