import { expect, test, type Page } from '@playwright/test';
import { etap, gleboka, minie, podrobGranice } from './podrobki';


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

for (const [rodzaj, kolor, wysokosc, minPierscien] of [
	[['Praca', 25], /^rgb\(245, 73, 61\)$/, undefined, 120],
	[['Przerwa', 10], /^rgb\(42, 19\d, 97\)$/, undefined, 140],
	[['Praca', 20], /^rgb\(245, 73, 61\)$/, 480, 80]
] as const) {
	test(`${rodzaj.join(' ')}${wysokosc ? ` na niskim ekranie` : ''}: duży pierścień z dużymi cyframi w środku`, async ({ page }) => {
		if (wysokosc) await page.setViewportSize({ width: 375, height: wysokosc });
		await podrobGranice(page, '2026-11-30T08:00:00', { bloki: false });
		await page.goto('');
		await etap(page, ...rodzaj);
		await minie(page, 1);
		await expect(page.getByRole('timer')).toHaveText(/^\d+:\d\d$/);
		await expect(page.getByRole('timer')).toBeVisible();
		await expect(page.locator('.postep')).toHaveCSS('stroke', kolor);

		const { pierscien, cyfry } = await ramki(page);
		expect(pierscien.width).toBeGreaterThanOrEqual(140);
		expect(pierscien.height).toBeGreaterThanOrEqual(minPierscien);
		expect(cyfry.rozmiarFontu).toBeGreaterThanOrEqual(32);
		expect(cyfry.width).toBeGreaterThanOrEqual(pierscien.width * (wysokosc ? 0.3 : 0.45));
		expect(cyfry.height).toBeGreaterThanOrEqual(28);
		expect(cyfry.left).toBeGreaterThan(pierscien.left);
		expect(cyfry.right).toBeLessThan(pierscien.right);
		expect(cyfry.top).toBeGreaterThan(pierscien.top);
		expect(cyfry.bottom).toBeLessThan(pierscien.bottom);
	});
}

test('iPhone 15: zegar etapu mniejszy niż połowa ekranu, ale cyfry największe na ekranie', async ({ page }) => {
	await page.setViewportSize({ width: 393, height: 852 });
	await podrobGranice(page, '2026-11-30T08:00:00', { bloki: false });
	await page.goto('');
	await etap(page, 'Praca', 25);
	await minie(page, 1);
	const { pierscien, cyfry } = await ramki(page);
	expect(pierscien.width).toBeGreaterThanOrEqual(300);
	expect(pierscien.height).toBeGreaterThanOrEqual(150);
	expect(pierscien.height).toBeLessThanOrEqual(230);
	expect(cyfry.rozmiarFontu).toBeGreaterThanOrEqual(44);
	const najwiekszyPozaZegarem = await page.evaluate(() =>
		Math.max(...[...document.querySelectorAll('#glowny .podsumowanie, #glowny .opis-paska, #glowny .przycisk')].map((e) => parseFloat(getComputedStyle(e).fontSize)))
	);
	expect(cyfry.rozmiarFontu).toBeGreaterThan(najwiekszyPozaZegarem * 1.3);
});

test('blade „wyłączone” segmenty widać za cyframi także po końcu animacji startu, bez etapu ich nie ma', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await expect(page.getByRole('timer')).toHaveText('—');
	expect(await page.getByRole('timer').evaluate((e) => getComputedStyle(e, '::before').display)).toBe('none');
	await gleboka(page);
	await minie(page, 11);
	await page.locator('.pierscien').evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
	const cyfry = page.getByRole('timer');
	await page.clock.pauseAt(new Date('2026-11-30T09:00:00+01:00'));
	const zSegmentami = await cyfry.screenshot();
	await page.addStyleTag({ content: '.cyfry::before { visibility: hidden; }' });
	expect((await cyfry.screenshot()).equals(zSegmentami)).toBe(false);
});
