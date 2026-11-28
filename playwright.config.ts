import { defineConfig } from '@playwright/test';

// Uses the installed Chrome (no browser download). Reduced motion makes the camera jump, so positions are stable.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  use: { channel: 'chrome', reducedMotion: 'reduce', baseURL: 'http://localhost:4173/' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: [
    { command: 'npx vite build --mode fixture && npx vite preview --mode fixture --port 4173 --strictPort --bypass-lock', url: 'http://localhost:4173/', reuseExistingServer: false, timeout: 120_000 },
    { command: 'npx vite build --mode empty && npx vite preview --mode empty --port 4174 --strictPort --bypass-lock', url: 'http://localhost:4174/', reuseExistingServer: false, timeout: 120_000 },
  ],
});
