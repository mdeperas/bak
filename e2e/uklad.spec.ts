import { expect, test, type Page } from '@playwright/test';
import { minie, podrobGranice } from './podrobki';

const przycisk = (page: Page, nazwa: string) => page.getByRole('button', { name: nazwa, exact: true });

async function ramki(page: Page) {
	return page.evaluate(() => {
		const ramka = (selektor: string) => {
			const e = document.querySelector(selektor)!;
			const { left, top, right, bottom, width, height } = e.getBoundingClientRect();
			return { left, top, right, bottom, width, height, rozmiarFontu: parseFloat(getComputedStyle(e).fontSize) };
		};
		return { pierscien: ramka('.pierscien svg'), cyfry: ramka('.cyfry') };
	});
}

for (const [rodzaj, kolor, wysokosc] of [
	['Praca 25', /^rgb\(\d{1,2}, 2\d\d, 2\d\d\)$/, undefined],
	['Przerwa 10', /^rgb\(143, 191, 163\)$/, undefined],
	['Praca 20', /^rgb\(\d{1,2}, 2\d\d, 2\d\d\)$/, 480]
] as const) {
	test(`${rodzaj}${wysokosc ? ` na niskim ekranie` : ''}: duży pierścień z dużymi cyframi w środku`, async ({ page }) => {
		if (wysokosc) await page.setViewportSize({ width: 375, height: wysokosc });
		await podrobGranice(page, '2026-11-30T08:00:00');
		await page.goto('');
		await przycisk(page, rodzaj).click();
		await minie(page, 1);
		await expect(page.getByRole('timer')).toHaveText(/^\d+:\d\d$/);
		await expect(page.getByRole('timer')).toBeVisible();
		await expect(page.locator('.postep')).toHaveCSS('stroke', kolor);

		const { pierscien, cyfry } = await ramki(page);
		expect(pierscien.width).toBeGreaterThanOrEqual(140);
		expect(pierscien.height).toBeGreaterThanOrEqual(140);
		expect(cyfry.rozmiarFontu).toBeGreaterThanOrEqual(32);
		expect(cyfry.width).toBeGreaterThanOrEqual(pierscien.width * 0.45);
		expect(cyfry.height).toBeGreaterThanOrEqual(28);
		expect(cyfry.left).toBeGreaterThan(pierscien.left);
		expect(cyfry.right).toBeLessThan(pierscien.right);
		expect(cyfry.top).toBeGreaterThan(pierscien.top);
		expect(cyfry.bottom).toBeLessThan(pierscien.bottom);
	});
}
