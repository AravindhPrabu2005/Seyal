const fs = require('fs');
const b64 = fs.readFileSync('client/public/logo.png').toString('base64');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <rect width="128" height="128" rx="28" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
  <image href="data:image/png;base64,${b64}" x="10" y="10" width="108" height="108" preserveAspectRatio="xMidYMid meet" />
</svg>`;
fs.writeFileSync('client/public/favicon.svg', svg);
console.log('favicon.svg successfully generated');
