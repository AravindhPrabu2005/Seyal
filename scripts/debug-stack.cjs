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

async function findSource() {
  const token = await getDemoToken();
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const port = 9255;
  const proc = spawn(edgePath, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--user-data-dir=' + os.tmpdir() + '\\edge_debug_' + Date.now(),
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

  ws.addEventListener('message', (evt) => {
    const data = JSON.parse(evt.data);
    if (data.method === 'Runtime.consoleAPICalled') {
      const args = data.params.args.map(a => a.value || a.description || JSON.stringify(a)).join(' ');
      if (args.includes('id') || data.params.type === 'error') {
        console.log('>>> BROWSER ERROR/LOG:', args);
      }
    }
  });

  await send('Page.enable');
  await send('Runtime.enable');

  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      localStorage.setItem('seyal_token', ${JSON.stringify(token)});
      localStorage.setItem('seyal_theme', 'dark');

      window.addEventListener('unhandledrejection', function(event) {
        console.error('CAUGHT UNHANDLED REJECTION:', event.reason?.stack || event.reason?.message || event.reason);
      });
      window.addEventListener('error', function(event) {
        console.error('CAUGHT WINDOW ERROR:', event.error?.stack || event.message);
      });
    `
  });

  console.log('Navigating to /dashboard...');
  await send('Page.navigate', { url: 'http://localhost:3000/dashboard' });
  console.log('Waiting 15 seconds to let intervals trigger...');
  await new Promise(res => setTimeout(res, 15000));

  console.log('Navigating to /alarms...');
  await send('Page.navigate', { url: 'http://localhost:3000/alarms' });
  await new Promise(res => setTimeout(res, 4000));

  proc.kill();
  process.exit(0);
}

findSource().catch(console.error);
