import { expect, test } from '@playwright/test';
import { etap, minie, nagranie, podrobGranice } from './podrobki';

test('„Przerwy” w „Dziś” z zakresem 1:30–2:10: ✓ w zakresie, powyżej bursztyn, nadwyżka i jeden ton raz dziennie', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const cel = page.locator('.suma-dnia[data-rodzaj="przerwa"]');
	const suma = page.locator('.suma-dnia[data-rodzaj="przerwa"]');
	const tony = async () => (await nagranie(page)).sygnaly.filter((s) => s === 'ostrzezenie').length;
	await expect(cel).toHaveText('Przerwy 1:30–2:10 0:00');
	await expect(suma).toHaveAttribute('data-limit', 'ponizej');

	await etap(page, 'Przerwa', 10);
	await minie(page, 42);
	await expect(cel).toHaveText('Przerwy 1:30–2:10 0:42');
	await minie(page, 50);
	await expect(cel).toHaveText('Przerwy 1:30–2:10 1:32 ✓');
	await expect(suma).toHaveAttribute('data-limit', 'wZakresie');
	expect(await tony()).toBe(0);

	await minie(page, 43);
	await expect(cel).toHaveText(/^\s*Przerwy 1:30–2:10\s+2:15 \+5:0\d\s*$/);
	await expect(suma).toHaveAttribute('data-limit', 'powyzej');
	await expect(page.locator('.znak-przerw')).toHaveCSS('color', 'rgb(255, 201, 41)');
	expect(await tony()).toBe(1);
	await minie(page, 5);
	expect(await tony()).toBe(1);

	await page.reload();
	await minie(page, 1);
	await expect(suma).toHaveAttribute('data-limit', 'powyzej');
	expect(await tony()).toBe(0);
	expect(await page.evaluate(() => localStorage.getItem('bak.przerwy.ton'))).toBe('2026-11-30');
});
