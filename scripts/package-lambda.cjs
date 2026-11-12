const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const serverDir = path.resolve(__dirname, '../server');
const buildDir = path.resolve(serverDir, 'lambda-build');
const zipFile = path.resolve(serverDir, 'seyal-lambda.zip');

console.log('📦 Packaging Seyal Backend for AWS Lambda...');

// Clean previous build
if (fs.existsSync(buildDir)) {
  fs.rmSync(buildDir, { recursive: true, force: true });
}
if (fs.existsSync(zipFile)) {
  fs.rmSync(zipFile, { force: true });
}

fs.mkdirSync(buildDir, { recursive: true });

// Copy essential files
const copyRecursive = (src, dest) => {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const file of fs.readdirSync(src)) {
      copyRecursive(path.join(src, file), path.join(dest, file));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
};

console.log('1. Copying source files (index.js, lambda.js, src/, package.json)...');
fs.copyFileSync(path.join(serverDir, 'index.js'), path.join(buildDir, 'index.js'));
fs.copyFileSync(path.join(serverDir, 'lambda.js'), path.join(buildDir, 'lambda.js'));
fs.copyFileSync(path.join(serverDir, 'package.json'), path.join(buildDir, 'package.json'));
if (fs.existsSync(path.join(serverDir, 'package-lock.json'))) {
  fs.copyFileSync(path.join(serverDir, 'package-lock.json'), path.join(buildDir, 'package-lock.json'));
}
copyRecursive(path.join(serverDir, 'src'), path.join(buildDir, 'src'));

console.log('2. Installing production dependencies in clean container...');
execSync('npm install --omit=dev --no-audit --no-fund', {
  cwd: buildDir,
  stdio: 'inherit',
});

console.log('3. Compressing into seyal-lambda.zip...');
// Use PowerShell Compress-Archive with literal single quotes to handle paths with spaces
const psPath = buildDir.replace(/'/g, "''");
const psDest = zipFile.replace(/'/g, "''");
const powershellCmd = `Compress-Archive -Path '${psPath}\\*' -DestinationPath '${psDest}' -Force`;
execSync(`powershell -NoProfile -Command "${powershellCmd}"`, { stdio: 'inherit' });

// Clean buildDir
fs.rmSync(buildDir, { recursive: true, force: true });

const stats = fs.statSync(zipFile);
const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
console.log(`\n🎉 Success! Created: ${zipFile} (${sizeMB} MB)`);
console.log('Ready to upload directly to AWS Lambda Console or via AWS CLI.');
