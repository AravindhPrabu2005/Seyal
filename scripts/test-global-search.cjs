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

async function testGlobalSearch() {
  const token = await getDemoToken();
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const port = 9280;
  const proc = spawn(edgePath, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--window-size=1440,900',
    '--user-data-dir=' + os.tmpdir() + '\\edge_search_' + Date.now(),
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

  console.log('1. Loading /dashboard...');
  await send('Page.navigate', { url: 'http://localhost:3000/dashboard' });
  await new Promise(r => setTimeout(r, 3000));

  console.log('2. Clicking Topbar search button...');
  const openClick = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const btn = btns.find(b => b.innerText.includes('Search') || (b.title && b.title.includes('Search')));
        if (btn) {
          btn.click();
          return 'Search button clicked: ' + btn.title + ' | ' + btn.innerText;
        }
        return 'Search button NOT found. Found: ' + btns.map(b => b.title || b.innerText).join(' ; ');
      })()
    `
  });
  console.log('   Result:', openClick.result.value);
  await new Promise(r => setTimeout(r, 1000));

  console.log('3. Checking if Global Search Modal opened...');
  const checkModal = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const input = document.querySelector('input[placeholder*="Search notes, tasks"]');
        const items = document.querySelectorAll('[data-index]');
        return {
          hasInput: !!input,
          itemCount: items.length,
          firstItemTitle: items[0]?.querySelector('span')?.innerText || 'none'
        };
      })()
    `,
    returnByValue: true
  });
  console.log('   Modal state:', JSON.stringify(checkModal.result?.value));

  console.log('4. Simulating search query "stopwatch"...');
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const input = document.querySelector('input[placeholder*="Search notes, tasks"]');
        if (input) {
          const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          nativeSetter.call(input, 'stopwatch');
          input.dispatchEvent(new Event('input', { bubbles: true }));
          return 'Dispatched React input for stopwatch';
        }
        return 'Input not found';
      })()
    `
  });
  await new Promise(r => setTimeout(r, 600));

  const checkQuery = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const items = document.querySelectorAll('[data-index]');
        return {
          count: items.length,
          firstTitle: items[0]?.querySelector('span')?.innerText || 'none'
        };
      })()
    `,
    returnByValue: true
  });
  console.log('   Search results for "stopwatch":', JSON.stringify(checkQuery.result?.value));

  console.log('5. Pressing Enter to navigate to selected item...');
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await new Promise(r => setTimeout(r, 2000));

  const checkNav = await send('Runtime.evaluate', {
    expression: '({ pathname: window.location.pathname, search: window.location.search, text: document.body.innerText.replace(/\\s+/g, " ").slice(0, 100) })',
    returnByValue: true
  });
  console.log('   Navigation destination:', JSON.stringify(checkNav.result?.value));

  proc.kill();
  console.log('\nGlobal search verification finished with errors:', errors.length);
  const success = checkNav.result?.value?.pathname === '/focus' && checkNav.result?.value?.search?.includes('tab=stopwatch');
  process.exit(errors.length === 0 && success ? 0 : 1);
}

testGlobalSearch().catch(console.error);
