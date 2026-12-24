import { defineConfig, devices } from '@playwright/test'

const port = 4180
// Uses the Chrome already on this computer, with its real graphics card.
const chrome = {
  channel: 'chrome',
  launchOptions: { args: ['--enable-gpu', '--ignore-gpu-blocklist'] },
}

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // Every test draws 3D, and they all share one graphics card.
  workers: 3,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  timeout: 45_000,
  expect: { timeout: 20_000 },
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure', actionTimeout: 10_000 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], ...chrome }, testIgnore: /touch/ },
    { name: 'phone', use: { ...devices['Pixel 7'], ...chrome }, testMatch: /touch|page/ },
  ],
  webServer: {
    // The built site, the same files visitors get. Run `npm run build` first.
    command: `npm run preview -- --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
})
