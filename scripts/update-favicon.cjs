const fs = require('fs');
const path = require('path');

const imgPath = path.join(__dirname, '..', 'client', 'public', 'logo.jpg');
const faviconPath = path.join(__dirname, '..', 'client', 'public', 'favicon.svg');

const img = fs.readFileSync(imgPath);
const b64 = img.toString('base64');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <rect width="128" height="128" rx="28" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
  <image href="data:image/jpeg;base64,${b64}" x="12" y="12" width="104" height="104" preserveAspectRatio="xMidYMid meet" />
</svg>
`;

fs.writeFileSync(faviconPath, svg);
console.log('Favicon updated successfully from logo.jpg');
