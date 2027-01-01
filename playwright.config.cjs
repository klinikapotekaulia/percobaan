const { defineConfig } = require('@playwright/test');
const port = Number(process.env.PW_TEST_PORT || 43019);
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
