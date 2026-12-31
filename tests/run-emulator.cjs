const { spawnSync } = require('node:child_process');

const targets = {
  rules: {
    services: 'firestore',
    project: 'demo-apotek-aulia-rules',
    command: 'node tests/firestore-rules.test.cjs'
  },
  browser: {
    services: 'auth,firestore',
    project: 'demo-apotek-aulia-browser',
    command: 'npx playwright test'
  }
};

const target = targets[process.argv[2]];
if (!target) {
  console.error('Usage: node tests/run-emulator.cjs <rules|browser>');
  process.exit(2);
}

// Firebase CLI is intentionally invoked via npx so CI does not depend on a
// globally installed firebase-tools binary or a developer's local machine.
const command = `npx --yes firebase-tools emulators:exec --only ${target.services} --project ${target.project} "${target.command}"`;
const result = spawnSync(command, {
  env: { ...process.env, NO_UPDATE_NOTIFIER: '1' },
  encoding: 'utf8',
  maxBuffer: 16 * 1024 * 1024,
  shell: true
});
if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
if (result.status !== 0 && /Script exited successfully \\(code 0\\)/.test(result.stdout || '')) {
  console.error(`Firebase CLI exited ${result.status} after the emulator test process succeeded; treating the test result as successful.`);
  process.exit(0);
}
process.exit(result.status === null ? 1 : result.status);
