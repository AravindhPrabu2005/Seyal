const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');

async function testPublicPages() {
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const port = 9270;
  const proc = spawn(edgePath, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--window-size=1440,900',
    '--user-data-dir=' + os.tmpdir() + '\\edge_pub_' + Date.now(),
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

  for (const page of ['/', '/pricing', '/auth']) {
    console.log('Testing public page:', page);
    await send('Page.navigate', { url: `http://localhost:3000${page}` });
    await new Promise(r => setTimeout(r, 2500));

    const evalRes = await send('Runtime.evaluate', {
      expression: '({ imgCount: document.querySelectorAll("img[src*=\'logo\']").length, text: document.body.innerText.replace(/\\s+/g, " ").slice(0, 100) })',
      returnByValue: true
    });
    console.log(`  Page ${page} -> Logo images rendered: ${evalRes.result?.value?.imgCount} | Text: "${evalRes.result?.value?.text?.slice(0, 50)}..."`);
  }

  proc.kill();
  console.log('Public pages verified with errors:', errors.length);
  process.exit(errors.length === 0 ? 0 : 1);
}

testPublicPages().catch(console.error);
