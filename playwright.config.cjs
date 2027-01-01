const { defineConfig } = require('@playwright/test');
// Give each GitHub Actions run its own port so concurrent workflows cannot
// collide. Local runs keep the documented default unless overridden.
const runId = Number(process.env.GITHUB_RUN_ID || 0);
const runAttempt = Number(process.env.GITHUB_RUN_ATTEMPT || 1);
const defaultPort = runId
  ? 40000 + ((runId + runAttempt * 997) % 20000)
  : 43019;
const port = Number(process.env.PW_TEST_PORT || defaultPort);
const baseURL = `http://127.0.0.1:${port}`;

module.exports = defineConfig({
  testDir: './tests/browser',
  timeout: 30000,
  use: {
    baseURL,
    browserName: 'chromium',
    headless: true,
    viewport: { width: 1365, height: 900 }
  },
  webServer: {
    command: 'node tests/browser/static-server.cjs',
    url: `${baseURL}/`,
    reuseExistingServer: false,
    timeout: 15000
  },
  reporter: 'line'
});
