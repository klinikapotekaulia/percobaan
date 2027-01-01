const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const {
  initializeTestEnvironment
} = require('@firebase/rules-unit-testing');
const { doc, setDoc, Timestamp } = require('firebase/firestore');

test('login sintetis dan dashboard berjalan pada emulator lokal', async ({ page }) => {
  const pageErrors = [];
  const consoleErrors = [];
  const blockedRemoteServices = [];
  let localFirestoreRequests = 0;
  const emulatorProject = 'demo-apotek-aulia-browser';
  const email = 'synthetic-owner@example.invalid';
  const password = 'Synthetic-only-2026!';
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  const env = await initializeTestEnvironment({
    projectId: emulatorProject,
    firestore: {
      host: '127.0.0.1',
    port: 8189,
      rules: fs.readFileSync(path.join(__dirname, '../../firestore.rules'), 'utf8')
    }
  });

  const runId = Number(process.env.GITHUB_RUN_ID || 0);
  const runAttempt = Number(process.env.GITHUB_RUN_ATTEMPT || 1);
  const defaultPort = runId
    ? 40000 + ((runId + runAttempt * 997) % 20000)
    : 43019;
  const browserPort = Number(process.env.PW_TEST_PORT || defaultPort);
  const localOrigins = new Set([
    `http://127.0.0.1:${browserPort}`,
    'http://127.0.0.1:8189',
    'ws://127.0.0.1:8189',
    'http://127.0.0.1:9199'
  ]);
  const localFirebaseBundles = {
    'firebase-app-compat.js': 'firebase-app-compat.js',
    'firebase-auth-compat.js': 'firebase-auth-compat.js',
    'firebase-firestore-compat.js': 'firebase-firestore-compat.js'
  };

  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:8189') localFirestoreRequests++;
    if (!localOrigins.has(url.origin)) {
      if (url.hostname === 'cdn.tailwindcss.com') {
        return route.fulfill({ status: 200, contentType: 'text/javascript', body: 'window.tailwind = window.tailwind || {};' });
      }
      const bundle = localFirebaseBundles[path.basename(url.pathname)];
      if (url.hostname === 'www.gstatic.com' && bundle) {
        return route.fulfill({
          status: 200,
          contentType: 'text/javascript',
          body: fs.readFileSync(path.join(__dirname, '../../node_modules/firebase', bundle))
        });
      }
      blockedRemoteServices.push(route.request().url());
      return route.abort();
    }
    return route.continue();
  });

  try {
    const signUp = await page.request.post(
      'http://127.0.0.1:9199/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key',
      { data: { email, password, returnSecureToken: true } }
    );
    expect(signUp.ok()).toBe(true);
    const syntheticAuth = await signUp.json();
    await env.withSecurityRulesDisabled(async context => {
      await setDoc(doc(context.firestore(), `users/${syntheticAuth.localId}`), {
        nama: 'Pemilik Sintetis',
        email,
        role: 'psa',
        status: 'aktif',
        tema: 'default',
        createdAt: Timestamp.now()
      });
    });

    await page.goto('/?firebaseEmulator=1');
    await expect(page.locator('#landing-overlay')).toBeVisible();
    await page.getByRole('button', { name: /login/i }).first().click();
    await expect(page.locator('#login-overlay')).toBeVisible();
    await page.locator('#login-email').fill(email);
    await page.locator('#login-pass').fill(password);
    await page.locator('#btn-login').click();

    await expect(page.locator('#login-overlay')).toHaveCount(0, { timeout: 15000 });
    await expect(page.locator('#user-name')).toHaveText('Pemilik Sintetis', { timeout: 15000 });
    expect(await page.evaluate(() => window.__AULIA_EMULATOR_MODE__)).toBe(true);
    expect(localFirestoreRequests).toBeGreaterThan(0);
    expect(blockedRemoteServices.some(url => /firestore\.googleapis\.com|identitytoolkit\.googleapis\.com/i.test(url))).toBe(false);
    expect(blockedRemoteServices.some(url => url.includes('klinikapotekaulia-61641'))).toBe(false);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors.filter(message => !message.includes('Failed to load resource: net::ERR_FAILED'))).toEqual([]);
  } finally {
    await env.cleanup();
    await page.request.get('/__shutdown').catch(() => {});
  }
});
