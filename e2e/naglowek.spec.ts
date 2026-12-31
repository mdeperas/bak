import { expect, test, type Page } from '@playwright/test';
import { PASKI_IPHONE_15, podrobGranice, udajPaskiTelefonu } from './podrobki';

const ODSTEP_POD_PASKIEM = { od: 24, do: 32 };

const gornaKrawedz = (page: Page, selektor: string) => page.locator(selektor).evaluate((e) => e.getBoundingClientRect().top);

test('z ekranu początkowego nagłówek zaczyna się wyraźnie pod paskiem stanu, poza strefą rozmycia iOS', async ({ page }) => {
	await page.setViewportSize({ width: 393, height: 852 });
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await udajPaskiTelefonu(page);
	for (const selektor of ['#glowny > .pasek', '.logo', '.dzis', '#menu-przycisk']) {
		expect(await gornaKrawedz(page, selektor)).toBeGreaterThanOrEqual(PASKI_IPHONE_15.gora + ODSTEP_POD_PASKIEM.od);
	}
	expect(await gornaKrawedz(page, '#glowny > .pasek')).toBeLessThanOrEqual(PASKI_IPHONE_15.gora + ODSTEP_POD_PASKIEM.do);
});

test('w przeglądarce bez paska stanu nagłówek zostaje przy górze', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	expect(await gornaKrawedz(page, '#glowny > .pasek')).toBeLessThanOrEqual(16);
});

test('nagłówek i to, co pod nim, nie mają filtrów, masek ani półprzezroczystości', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const efekty = await page.evaluate(() => {
		const naglowek = document.querySelector('#glowny > .pasek')!;
		const elementy: Element[] = [...naglowek.querySelectorAll(':scope :not([hidden], [hidden] *)')];
		for (let e: Element | null = naglowek; e; e = e.parentElement) elementy.push(e);
		const znalezione: string[] = [];
		for (const e of elementy) {
			const s = getComputedStyle(e);
			const wlasciwosci: Record<string, string> = {
				filter: s.filter,
				'backdrop-filter': s.backdropFilter || s.getPropertyValue('-webkit-backdrop-filter'),
				'mask-image': s.maskImage || s.getPropertyValue('-webkit-mask-image'),
				'text-shadow': s.textShadow
			};
			for (const [nazwa, wartosc] of Object.entries(wlasciwosci)) if (wartosc && wartosc !== 'none') znalezione.push(`${e.className || e.tagName}: ${nazwa} ${wartosc}`);
			if (s.opacity !== '1') znalezione.push(`${e.className || e.tagName}: opacity ${s.opacity}`);
		}
		return znalezione;
	});
	expect(efekty).toEqual([]);
});
