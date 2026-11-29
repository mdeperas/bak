import { expect, test } from '@playwright/test';

test('po pierwszym wejściu strona działa offline, w Safari podpowiada instalację, stan zostaje', async ({ page, context }) => {
	await page.goto('');
	await expect(page.getByText('Udostępnij → Do ekranu początkowego', { exact: false })).toBeVisible();
	const ikona = await page.locator('link[rel="icon"]').getAttribute('href');
	expect((await page.request.get(ikona!)).headers()['content-type']).toBe('image/png');
	await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
	await page.getByRole('button', { name: 'Praca 25', exact: true }).click();
	await context.setOffline(true);
	await page.reload();
	await expect(page.getByRole('button', { name: 'Praca 25', exact: true })).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: 'Tydzień', exact: true }).click();
	await expect(page.getByText(/^Wersja \S+ · (\d\d\.\d\d\.\d{4} \d\d:\d\d|dev)$/)).toBeVisible();
});
