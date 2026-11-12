const http = require('http');
const { spawn } = require('child_process');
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

async function run() {
  const token = await getDemoToken();
  const tmpDir = fs.mkdtempSync(os.tmpdir() + '/edge-habits-');
  const browserPath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const proc = spawn(browserPath, [
    '--headless=new',
    '--remote-debugging-port=9233',
    '--user-data-dir=' + tmpDir,
    'about:blank'
  ]);

  await new Promise(r => setTimeout(r, 1500));

  const jsonRes = await fetch('http://localhost:9233/json');
  const tabs = await jsonRes.json();
  const wsUrl = tabs[0].webSocketDebuggerUrl;

  const ws = new WebSocket(wsUrl);

  await new Promise(r => ws.on('open', r));

  let id = 1;
  const send = (method, params = {}) => new Promise((resolve) => {
    const msgId = id++;
    const handler = (data) => {
      const parsed = JSON.parse(data.toString());
      if (parsed.id === msgId) {
        ws.off('message', handler);
        resolve(parsed.result);
      }
    };
    ws.on('message', handler);
    ws.send(JSON.stringify({ id: msgId, method, params }));
  });

  ws.on('message', (d) => {
    const msg = JSON.parse(d.toString());
    if (msg.method === 'Runtime.consoleAPICalled') {
      console.log('Browser log:', msg.params.type, msg.params.args.map(a => a.value || a.description).join(' '));
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      console.error('Browser Exception:', msg.params.exceptionDetails);
    }
  });

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate', { url: 'http://localhost:3000/dashboard' });
  await new Promise(r => setTimeout(r, 2000));

  await send('Runtime.evaluate', {
    expression: `localStorage.setItem('seyal_token', '${token}'); location.href = '/habits';`
  });

  await new Promise(r => setTimeout(r, 2500));

  const evalRes = await send('Runtime.evaluate', {
    expression: `document.body.innerText`
  });

  console.log('Habits page text:', evalRes.result.value?.slice(0, 200));

  ws.close();
  proc.kill();
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) {}
}

run().catch(console.error);
