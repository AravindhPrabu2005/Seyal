const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

async function processLogo() {
  const tmpDir = fs.mkdtempSync(os.tmpdir() + '/edge-crop-');
  const browserPath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const proc = spawn(browserPath, [
    '--headless=new',
    '--remote-debugging-port=9244',
    '--user-data-dir=' + tmpDir,
    'about:blank'
  ]);

  await new Promise(r => setTimeout(r, 1500));

  const jsonRes = await fetch('http://localhost:9244/json');
  const tabs = await jsonRes.json();
  const wsUrl = tabs[0].webSocketDebuggerUrl;

  const WebSocket = global.WebSocket || require('ws');
  const ws = new WebSocket(wsUrl);

  await new Promise((resolve) => {
    ws.addEventListener('open', resolve);
  });

  let id = 1;
  const send = (method, params = {}) => new Promise((resolve) => {
    const msgId = id++;
    const handler = (evt) => {
      const parsed = JSON.parse(evt.data);
      if (parsed.id === msgId) {
        ws.removeEventListener('message', handler);
        resolve(parsed.result);
      }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id: msgId, method, params }));
  });

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate', { url: 'http://localhost:3000' });
  await new Promise(r => setTimeout(r, 2000));

  // Execute in browser context: load /logo.jpg, crop tight bounding box, remove white bg
  const script = `
    (async () => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = '/logo.jpg?' + Date.now();
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
      });

      const w = img.naturalWidth;
      const h = img.naturalHeight;

      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);

      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;

      // Find bounding box of non-white pixels
      let minX = w, minY = h, maxX = 0, maxY = 0;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          // If not near-white
          if (r < 240 || g < 240 || b < 240) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      console.log('Bounding box:', { minX, minY, maxX, maxY, w, h });

      const cropW = maxX - minX + 1;
      const cropH = maxY - minY + 1;

      // Create cropped canvas with transparent background
      const cropCanvas = document.createElement('canvas');
      cropCanvas.width = cropW;
      cropCanvas.height = cropH;
      const cropCtx = cropCanvas.getContext('2d');

      const cropData = cropCtx.createImageData(cropW, cropH);

      for (let y = 0; y < cropH; y++) {
        for (let x = 0; x < cropW; x++) {
          const srcIdx = ((minY + y) * w + (minX + x)) * 4;
          const destIdx = (y * cropW + x) * 4;
          const r = data[srcIdx];
          const g = data[srcIdx + 1];
          const b = data[srcIdx + 2];

          // Check if white or near-white background
          if (r > 235 && g > 235 && b > 235) {
            // make transparent
            cropData.data[destIdx] = 0;
            cropData.data[destIdx + 1] = 0;
            cropData.data[destIdx + 2] = 0;
            cropData.data[destIdx + 3] = 0;
          } else {
            // Keep pixel with smooth alpha for anti-aliasing near edges
            cropData.data[destIdx] = r;
            cropData.data[destIdx + 1] = g;
            cropData.data[destIdx + 2] = b;
            cropData.data[destIdx + 3] = 255;
          }
        }
      }

      cropCtx.putImageData(cropData, 0, 0);

      // Now create a square canvas where the "S" fills 96% of the view box
      const squareSize = 512;
      const squareCanvas = document.createElement('canvas');
      squareCanvas.width = squareSize;
      squareCanvas.height = squareSize;
      const sCtx = squareCanvas.getContext('2d');

      // Calculate scaling to fill square canvas with minimal padding (2%)
      const scale = (squareSize * 0.96) / Math.max(cropW, cropH);
      const drawW = cropW * scale;
      const drawH = cropH * scale;
      const offX = (squareSize - drawW) / 2;
      const offY = (squareSize - drawH) / 2;

      sCtx.drawImage(cropCanvas, offX, offY, drawW, drawH);

      return {
        bbox: { minX, minY, maxX, maxY, cropW, cropH },
        croppedDataUrl: cropCanvas.toDataURL('image/png'),
        squareDataUrl: squareCanvas.toDataURL('image/png')
      };
    })()
  `;

  const evalRes = await send('Runtime.evaluate', {
    expression: script,
    awaitPromise: true,
    returnByValue: true
  });

  const res = evalRes.result?.value;
  console.log('Result bbox:', res?.bbox);

  if (res?.squareDataUrl) {
    const base64Data = res.squareDataUrl.replace(/^data:image\/png;base64,/, '');
    const pngBuffer = Buffer.from(base64Data, 'base64');

    // Write to client/public/logo.png
    const logoPngPath = path.join(__dirname, '..', 'client', 'public', 'logo.png');
    fs.writeFileSync(logoPngPath, pngBuffer);
    console.log('Saved cropped transparent logo.png:', pngBuffer.length, 'bytes');

    // Write SVG favicon with the tight square logo filling the entire viewBox without any background
    const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <image href="${res.squareDataUrl}" x="0" y="0" width="512" height="512" preserveAspectRatio="xMidYMid meet" />
</svg>
`;
    const faviconPath = path.join(__dirname, '..', 'client', 'public', 'favicon.svg');
    fs.writeFileSync(faviconPath, faviconSvg);
    console.log('Saved transparent edge-to-edge favicon.svg');
  } else {
    console.error('Failed to get squareDataUrl:', evalRes);
  }

  ws.close();
  proc.kill();
  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) {}
}

processLogo().catch(console.error);
