import { expect, test, type Page } from '@playwright/test';
import { etap, minie, podrobGranice, zMenu } from './podrobki';

const paski = (page: Page) => page.getByRole('list', { name: 'Bloki' }).getByRole('button');
const czasy = (page: Page) => page.locator('.czas-paska');

test('każdy pasek pokazuje czas, który został, stuknięcie przełącza wszystkie na zużyte i z powrotem', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await expect(czasy(page)).toHaveText(['1:30 zostało', '1:30 zostało', '1:30 zostało']);

	await etap(page, 'Praca', 30);
	await minie(page, 95);
	await zMenu(page, '+1,5 h extra blok');
	await expect(czasy(page)).toHaveText(['✓', '1:25 zostało', '1:30 zostało', '1:30 zostało']);
	await expect(paski(page).nth(1)).toHaveAccessibleName('Blok 2: w toku, 1:25 zostało');
	for (let i = 0; i < 4; i++) {
		const czas = czasy(page).nth(i);
		await expect(czas).toBeInViewport({ ratio: 1 });
		expect(await czas.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
		expect(parseFloat(await czas.evaluate((e) => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(12);
	}
	const tor = (await page.locator('.pasek-bloku').nth(1).locator('.tor').boundingBox())!;
	expect(tor.width).toBeGreaterThanOrEqual(200);

	await paski(page).nth(2).click();
	await expect(czasy(page)).toHaveText(['1:30 zużyte', '0:05 zużyte', '0:00 zużyte', '0:00 zużyte']);
	await expect(paski(page).nth(1)).toHaveAccessibleName('Blok 2: w toku, 0:05 zużyte');
	await minie(page, 10);
	await expect(czasy(page).nth(1)).toHaveText('0:15 zużyte');
	expect(await page.evaluate(() => localStorage.getItem('bak.stan'))).not.toContain('zuzyte');

	await paski(page).nth(0).click();
	await expect(czasy(page)).toHaveText(['✓', '1:15 zostało', '1:30 zostało', '1:30 zostało']);

	await paski(page).nth(3).focus();
	await page.keyboard.press('Enter');
	await expect(czasy(page).nth(3)).toHaveText('0:00 zużyte');

	await page.reload();
	await expect(czasy(page).nth(1)).toHaveText('1:15 zostało');
});

test('niski ekran 480 px: sam czas nad każdym z 6 pasków, nic nie przycięte, bez przewijania', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 480 });
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	for (let i = 0; i < 3; i++) await zMenu(page, '+1,5 h extra blok');
	await etap(page, 'Praca', 25);
	await minie(page, 95);
	await expect(czasy(page)).toHaveText(['✓', '1:25', '1:30', '1:30', '1:30', '1:30'], { useInnerText: true });
	for (let i = 0; i < 6; i++) {
		await expect(czasy(page).nth(i)).toBeInViewport({ ratio: 1 });
		expect(await czasy(page).nth(i).evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
	}
	expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
	await paski(page).first().click();
	await expect(czasy(page).nth(1)).toHaveText('0:05', { useInnerText: true });
	await expect(paski(page).nth(1)).toHaveAccessibleName('Blok 2: w toku, 0:05 zużyte');
});
