import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:8080',
    trace: 'retain-on-failure',
    reducedMotion: 'reduce',
    // Tests start as a visitor who has already said no to cookies, so the
    // banner is out of the way and no tracking loads. tests/e2e/consent.spec.js
    // clears this to test the banner itself.
    storageState: {
      cookies: [],
      origins: [{
        origin: 'http://localhost:8080',
        localStorage: [{ name: 'pm_cookie_choice', value: JSON.stringify({ choice: 'rejected', at: Date.now() }) }],
      }],
    },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' } },
    { name: 'mobile',  use: { ...devices['iPhone 13'], reducedMotion: 'reduce' } },
  ],
  webServer: {
    command: 'npx http-server -p 8080 -c-1 .',
    url: 'http://localhost:8080',
    reuseExistingServer: true,
    timeout: 15000,
  },
});
