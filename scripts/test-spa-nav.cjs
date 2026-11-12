const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');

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
      res.on('end', () => resolve(JSON.parse(d).token));
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

async function testSpaNavigation() {
  const token = await getDemoToken();
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const port = 9260;
  const proc = spawn(edgePath, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--window-size=1440,900',
    '--user-data-dir=' + os.tmpdir() + '\\edge_spa_' + Date.now(),
    '--no-sandbox',
    '--disable-gpu',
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

  const ws = new WebSocket(list[0].webSocketDebuggerUrl);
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

  const errors = [];
  ws.addEventListener('message', (evt) => {
    const data = JSON.parse(evt.data);
    if (data.method === 'Runtime.exceptionThrown') {
      const exc = data.params.exceptionDetails;
      console.error('❌ EXCEPTION:', exc.text, exc.exception?.description || '');
      errors.push(exc);
    }
  });

  await send('Page.enable');
  await send('Runtime.enable');

  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      localStorage.setItem('seyal_token', ${JSON.stringify(token)});
      localStorage.setItem('seyal_theme', 'dark');
    `
  });

  console.log('Initial page load: http://localhost:3000/dashboard ...');
  await send('Page.navigate', { url: 'http://localhost:3000/dashboard' });
  await new Promise(r => setTimeout(r, 3000));

  const routes = [
    '/notes',
    '/todos',
    '/habits',
    '/calendar',
    '/alarms',
    '/focus',
    '/profile',
    '/team/dashboard',
    '/team/tasks',
    '/team/members',
    '/enterprise/dashboard'
  ];
  for (const route of routes) {
    console.log(`\nSPA Navigating to ${route} via window.history / React Router...`);
    const beforeCount = errors.length;

    await send('Runtime.evaluate', {
      expression: `
        (() => {
          const links = Array.from(document.querySelectorAll('a[href]'));
          const link = links.find(a => a.getAttribute('href') === '${route}');
          if (link) {
            link.click();
            return 'Clicked link for ' + '${route}';
          } else {
            window.location.assign('${route}');
            return 'Assigned location for ' + '${route}';
          }
        })()
      `
    });

    await new Promise(r => setTimeout(r, 2500));

    const check = await send('Runtime.evaluate', {
      expression: '({ url: window.location.pathname, text: document.body.innerText.replace(/\\s+/g, " ").slice(0, 100), len: document.body.innerHTML.length })',
      returnByValue: true
    });

    const val = check.result?.value;
    const hasError = errors.length > beforeCount;
    if (!hasError && val && val.len > 1000) {
      console.log(`✅ ${route.padEnd(16)} -> URL: ${val.url} | Content (${val.len} bytes): "${val.text.slice(0, 50)}..."`);
    } else {
      console.error(`❌ ${route.padEnd(16)} -> Details:`, JSON.stringify(val), 'hasError:', hasError);
    }
  }

  proc.kill();
  console.log(`\nTotal exceptions during entire session: ${errors.length}`);
  process.exit(errors.length === 0 ? 0 : 1);
}

testSpaNavigation().catch(console.error);
