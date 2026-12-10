import { spawn } from 'node:child_process';

const children = [];
let shuttingDown = false;

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (child.exitCode !== null) continue;
    try {
      if (process.platform === 'win32') child.kill('SIGTERM');
      else process.kill(-child.pid, 'SIGTERM');
    } catch {
      // Already gone.
    }
  }
  process.exit(code);
}

function run(name, args) {
  const child = spawn('npm', args, {
    stdio: 'inherit',
    detached: process.platform !== 'win32',
  });
  child.on('error', (error) => {
    console.error(`[${name}] failed to start:`, error);
    shutdown(1);
  });
  child.on('exit', (code, signal) => {
    if (!shuttingDown && code) {
      console.error(`[${name}] exited with code ${code}${signal ? ` (${signal})` : ''}`);
      shutdown(code);
    }
  });
  children.push(child);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

run('backend', ['run', 'dev', '--workspace', 'backend']);
run('frontend', ['run', 'dev', '--workspace', 'frontend']);
