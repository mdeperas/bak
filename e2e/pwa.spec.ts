import { expect, test } from '@playwright/test';
import { etap, zMenu } from './podrobki';

test('po pierwszym wejściu strona działa offline, w Safari podpowiada instalację, stan zostaje', async ({ page, context }) => {
	await page.clock.setFixedTime(new Date('2026-11-30T09:00:00+01:00'));
	await page.goto('');
	await expect(page.getByText('Udostępnij → Do ekranu początkowego', { exact: false })).toBeVisible();
	const ikona = await page.locator('link[rel="icon"]').getAttribute('href');
	expect((await page.request.get(ikona!)).headers()['content-type']).toBe('image/png');
	await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
	await etap(page, 'Praca', 25);
	await context.setOffline(true);
	await page.reload();
	await expect(page.locator('.nazwa')).toHaveText('Głęboka');
	await zMenu(page, 'Tydzień');
	await expect(page.getByText(/^Wersja \S+ · (\d\d\.\d\d\.\d{4} \d\d:\d\d|dev)$/)).toBeVisible();
});
