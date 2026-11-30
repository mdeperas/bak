import { expect, test } from '@playwright/test';
import { podrobGranice } from './podrobki';

const NAZWA = 'Rytm pracy';

const wymiaryPng = (bajty: Buffer) => ({ szerokosc: bajty.readUInt32BE(16), wysokosc: bajty.readUInt32BE(20) });

test('tytuł, nagłówek i nazwa na ekranie początkowym to „Rytm pracy”', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await expect(page).toHaveTitle(NAZWA);
	await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', NAZWA);
	await expect(page.locator('.logo')).toHaveText(NAZWA);
	await expect(page.getByText(/\bBak\b/)).toHaveCount(0);
});

test('manifest nosi nową nazwę i wskazuje ikony, które istnieją w podanych rozmiarach', async ({ page }) => {
	await page.goto('');
	const adresManifestu = new URL((await page.locator('link[rel="manifest"]').getAttribute('href'))!, page.url());
	const manifest = await (await page.request.get(adresManifestu.href)).json();
	expect(manifest.name).toBe(NAZWA);
	expect(manifest.short_name).toBe(NAZWA);
	expect(manifest.icons.map((i: { purpose?: string }) => i.purpose ?? 'any')).toEqual(['any', 'any', 'maskable']);

	const ikonyStrony = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]').evaluateAll((linki) =>
		linki.map((l) => ({ src: l.getAttribute('href')!, sizes: l.getAttribute('rel') === 'apple-touch-icon' ? '180x180' : l.getAttribute('sizes')! }))
	);
	for (const { src, sizes } of [...manifest.icons, ...ikonyStrony]) {
		const odpowiedz = await page.request.get(new URL(src, adresManifestu).href);
		expect(odpowiedz.status(), src).toBe(200);
		expect(odpowiedz.headers()['content-type'], src).toBe('image/png');
		const { szerokosc, wysokosc } = wymiaryPng(await odpowiedz.body());
		expect(`${szerokosc}x${wysokosc}`, src).toBe(sizes);
	}
});
