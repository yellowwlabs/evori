import { execSync, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

// 1. Build renderer once and start watch mode
const watchProc = spawn(process.execPath, [path.join(__dirname, 'build-renderer.mjs'), '--watch'], {
  cwd: rootDir,
  stdio: 'inherit',
});

// 2. Compile Electron main & preload TypeScript
execSync('npx tsc -p tsconfig.node.json', { cwd: rootDir, stdio: 'inherit' });

// 3. Wait briefly until dist/index.html exists
const indexFile = path.join(rootDir, 'dist', 'index.html');
for (let i = 0; i < 40 && !fs.existsSync(indexFile); i++) {
  await new Promise((r) => setTimeout(r, 100));
}

// 4. Launch Electron with ELECTRON_RUN_AS_NODE cleared
const electronProc = spawn(process.execPath, [path.join(__dirname, 'run-electron.mjs')], {
  cwd: rootDir,
  stdio: 'inherit',
});

const cleanup = () => {
  try {
    watchProc.kill();
  } catch {}
  try {
    electronProc.kill();
  } catch {}
};

electronProc.on('exit', (code) => {
  cleanup();
  process.exit(code ?? 0);
});

process.on('SIGINT', () => {
  cleanup();
  process.exit(0);
});
