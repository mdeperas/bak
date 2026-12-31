import { expect, test } from '@playwright/test';
import { podrobGranice } from './podrobki';

const podpowiedz = 'Instalacja: Udostępnij → Do ekranu początkowego';

test('w Safari podpowiedź instalacji jest widoczna', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await expect(page.getByText(podpowiedz)).toBeVisible();
});

test('w apce z ekranu początkowego podpowiedzi instalacji nie ma', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { configurable: true, value: true }));
	await page.goto('');
	await expect(page.locator('#menu-przycisk')).toBeVisible();
	await expect(page.getByText(podpowiedz)).toBeHidden();
});
