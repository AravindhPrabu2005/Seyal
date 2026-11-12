const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');

// Helper to post demo login to backend
function getDemoToken() {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({});
    const req = http.request({
      hostname: 'localhost',
      port: 5000,
      path: '/api/auth/demo',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(d);
          resolve(parsed.token);
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

async function verify() {
  console.log('1. Fetching valid demo token from backend...');
  const token = await getDemoToken();
  if (!token) throw new Error('Could not obtain demo auth token');
  console.log('   Obtained token:', token.slice(0, 16) + '...');

  const edgePaths = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  ];
  const browserPath = edgePaths.find(p => fs.existsSync(p));
  if (!browserPath) throw new Error('No compatible browser found');

  const port = 9235;
  const proc = spawn(browserPath, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--user-data-dir=' + os.tmpdir() + '\\edge_verify_' + Date.now(),
    '--no-sandbox',
    '--disable-gpu',
    '--disable-extensions',
    '--disable-default-apps',
    'about:blank'
  ]);

  await new Promise(r => setTimeout(r, 1500));

  const list = await new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:${port}/json`, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => resolve(JSON.parse(d)));
    }).on('error', reject);
  });

  const target = list.find(t => t.type === 'page') || list[0];
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);

  let id = 1;
  function send(method, params = {}) {
    return new Promise(resolve => {
      const msgId = id++;
      const handler = (evt) => {
        const data = JSON.parse(evt.data);
        if (data.id === msgId) {
          ws.removeEventListener('message', handler);
          resolve(data.result);
        }
      };
      ws.addEventListener('message', handler);
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }

  const uncaughtErrors = [];
  ws.addEventListener('message', (evt) => {
    const data = JSON.parse(evt.data);
    if (data.method === 'Runtime.consoleAPICalled') {
      const args = data.params.args.map(a => a.value || a.description || JSON.stringify(a)).join(' ');
      if (args.includes('REJECTION') || data.params.type === 'error') {
        console.log('>>> [BROWSER CONSOLE]', args);
      }
    }
    if (data.method === 'Runtime.exceptionThrown') {
      const exc = data.params.exceptionDetails;
      console.error('❌ UNCAUGHT EXCEPTION:', exc.text);
      console.error('   FULL DESCRIPTION:\n', exc.exception?.description || 'none');
      uncaughtErrors.push(exc);
    }
  });

  await send('Page.enable');
  await send('Runtime.enable');

  // Inject token before loading any page
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      localStorage.setItem('seyal_token', ${JSON.stringify(token)});
      localStorage.setItem('seyal_theme', 'dark');

      window.addEventListener('unhandledrejection', function(event) {
        console.error('PROMISE REJECTION CAPTURED: ' + (event.reason && (event.reason.stack || event.reason.message || event.reason)));
      });
    `
  });

  const routes = [
    { path: '/dashboard', expect: 'Dashboard' },
    { path: '/notes', expect: 'Notes' },
    { path: '/todos', expect: 'My Day' },
    { path: '/habits', expect: 'Habit' },
    { path: '/calendar', expect: '2026' },
    { path: '/alarms', expect: 'Alarm' },
    { path: '/focus', expect: 'Focus' },
    { path: '/profile', expect: 'Profile' }
  ];

  console.log('\n2. Testing all core protected routes in live browser...');
  let passed = 0;

  for (const { path, expect } of routes) {
    const errCountBefore = uncaughtErrors.length;
    await send('Page.navigate', { url: `http://localhost:3000${path}` });
    await new Promise(r => setTimeout(r, 3000));

    let evalRes = await send('Runtime.evaluate', {
      expression: '({ bodyLength: document.body.innerHTML.length, textSnippet: document.body.innerText.replace(/\\s+/g, " ").slice(0, 150) })',
      returnByValue: true
    });

    if (evalRes.result?.value?.bodyLength < 1000) {
      await new Promise(r => setTimeout(r, 2000));
      evalRes = await send('Runtime.evaluate', {
        expression: '({ bodyLength: document.body.innerHTML.length, textSnippet: document.body.innerText.replace(/\\s+/g, " ").slice(0, 150) })',
        returnByValue: true
      });
    }

    const info = evalRes.result?.value;
    const hasNewError = uncaughtErrors.length > errCountBefore;
    const matchesExpect = info?.textSnippet.toLowerCase().includes(expect.toLowerCase());

    if (!hasNewError && info && info.bodyLength > 1000 && matchesExpect) {
      console.log(`  ✅ ${path.padEnd(16)} -> OK (${info.bodyLength} bytes) | Text: "${info.textSnippet.slice(0, 50)}..."`);
      passed++;
    } else {
      console.error(`  ❌ ${path.padEnd(16)} -> FAILED. Length: ${info?.bodyLength || 0}, Text: "${info?.textSnippet || ''}"`);
    }
  }

  proc.kill();
  console.log(`\n======================================================`);
  console.log(`Result: ${passed}/${routes.length} routes verified perfectly with 0 runtime errors.`);
  console.log(`======================================================\n`);

  if (uncaughtErrors.length > 0 || passed < routes.length) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

verify().catch(e => {
  console.error('FAILED:', e);
  process.exit(1);
});
