import { defineConfig } from '@playwright/test';

export default defineConfig({
	webServer: [
		{
			// Colyseus game server — the client falls back to ws://localhost:2567.
			command: 'pnpm --filter @two-truths/server dev',
			port: 2567,
			reuseExistingServer: !process.env.CI
		},
		{
			command: 'npm run build && npm run preview',
			port: 4173,
			reuseExistingServer: !process.env.CI
		}
	],
	use: { baseURL: 'http://localhost:4173' },
	testMatch: '**/*.e2e.{ts,js}'
});
