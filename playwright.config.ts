import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
	testDir: 'e2e',
	globalTimeout: (process.env.CI ? 15 : 5) * 60_000,
	use: { baseURL: `http://localhost:${port}/bak/`, timezoneId: 'Europe/Warsaw', locale: 'pl-PL' },
	projects: [
		{ name: 'iphone', use: { ...devices['iPhone 15'], browserName: 'webkit' } },
		{ name: 'uklad-chromium', testMatch: 'uklad.spec.ts', use: { ...devices['iPhone 15'], browserName: 'chromium' } }
	],
	webServer: { command: `npm run build && npx vite preview --port ${port} --strictPort --bypass-lock`, url: `http://localhost:${port}/bak/`, reuseExistingServer: false }
});
