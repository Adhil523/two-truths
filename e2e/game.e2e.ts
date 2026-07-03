import { expect, test, type Page } from '@playwright/test';

/** Reads a player's server-synced position from the client state mirror. */
async function positionOf(page: Page, name: string): Promise<{ x: number; y: number } | null> {
	return page.evaluate((playerName) => {
		const players = Object.values(window.__game?.players ?? {});
		const found = players.find((p) => p.name === playerName);
		return found ? { x: found.x, y: found.y } : null;
	}, name);
}

test('two players join one room and observe each other move', async ({ browser }) => {
	const contextA = await browser.newContext();
	const contextB = await browser.newContext();
	const pageA = await contextA.newPage();
	const pageB = await contextB.newPage();

	// ?name= auto-joins; the first joiner hosts.
	await pageA.goto('/game?name=HOST');
	await expect(pageA.getByText('PLAYERS 1/4')).toBeVisible();

	await pageB.goto('/game?name=GUEST');
	await expect(pageA.getByText('PLAYERS 2/4')).toBeVisible();
	await expect(pageA.getByText('GUEST', { exact: true })).toBeVisible();
	await expect(pageB.getByText('HOST', { exact: true })).toBeVisible();

	await pageA.getByRole('button', { name: 'Start round' }).click();
	await expect(pageA.locator('canvas')).toBeVisible();
	await expect(pageB.locator('canvas')).toBeVisible();

	// GUEST walks right; HOST's client must see the synced position change.
	const guestBefore = await positionOf(pageA, 'GUEST');
	expect(guestBefore).not.toBeNull();

	await pageB.keyboard.down('ArrowRight');
	await pageB.waitForTimeout(600);
	await pageB.keyboard.up('ArrowRight');

	await expect
		.poll(async () => (await positionOf(pageA, 'GUEST'))?.x ?? 0, { timeout: 5000 })
		.toBeGreaterThan((guestBefore?.x ?? 0) + 30);

	// And the other way round: HOST moves, GUEST's client sees it.
	const hostBefore = await positionOf(pageB, 'HOST');
	expect(hostBefore).not.toBeNull();

	await pageA.keyboard.down('ArrowRight');
	await pageA.waitForTimeout(600);
	await pageA.keyboard.up('ArrowRight');

	await expect
		.poll(async () => (await positionOf(pageB, 'HOST'))?.x ?? 0, { timeout: 5000 })
		.toBeGreaterThan((hostBefore?.x ?? 0) + 30);

	await contextA.close();
	await contextB.close();
});
