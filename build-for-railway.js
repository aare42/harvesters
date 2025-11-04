// Build script for Railway deployment
// This script builds the client and copies files to server/client folder
import { execSync } from 'child_process';
import { cpSync, mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('🔨 Building Harvesters for Railway...\n');

// 1. Build client TypeScript
console.log('📦 Building client TypeScript...');
try {
  execSync('npm run build', { stdio: 'inherit' });
  console.log('✅ Client TypeScript built\n');
} catch (error) {
  console.error('❌ Client build failed');
  process.exit(1);
}

// 2. Create server/client directory
const clientDir = join(__dirname, 'server', 'client');
if (!existsSync(clientDir)) {
  mkdirSync(clientDir, { recursive: true });
}

// 3. Copy necessary files to server/client
console.log('📋 Copying client files...');
const filesToCopy = [
  'game.html',
  'dist'
];

filesToCopy.forEach(file => {
  const src = join(__dirname, file);
  const dest = join(clientDir, file);

  if (existsSync(src)) {
    cpSync(src, dest, { recursive: true });
    console.log(`  ✓ ${file}`);
  }
});

console.log('\n✅ Client files copied to server/client\n');

// 4. Install server dependencies
console.log('📦 Installing server dependencies...');
try {
  execSync('cd server && npm install', { stdio: 'inherit' });
  console.log('✅ Server dependencies installed\n');
} catch (error) {
  console.error('❌ Server dependency installation failed');
  process.exit(1);
}

// 5. Build server TypeScript directly (not through npm script to avoid circular dependency)
console.log('📦 Building server TypeScript...');
try {
  execSync('cd server && npx tsc', { stdio: 'inherit' });
  console.log('✅ Server TypeScript built\n');
} catch (error) {
  console.error('❌ Server build failed');
  process.exit(1);
}

console.log('🎉 Build complete! Ready for Railway deployment.\n');
console.log('Next steps:');
console.log('  1. Push to GitHub');
console.log('  2. Connect Railway to your GitHub repo');
console.log('  3. Set root directory to "server"');
console.log('  4. Railway will deploy automatically!');
