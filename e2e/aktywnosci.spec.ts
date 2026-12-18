import { expect, test, type Page } from '@playwright/test';
import { etap, minie, pasek, podrobGranice, przycisk } from './podrobki';

const kafelki = (page: Page) => page.getByRole('group', { name: 'Co robię w przerwie' });
const kafelek = (page: Page, nazwa: string) => kafelki(page).getByRole('button', { name: nazwa, exact: true });

test('kafelki przerwy: tylko w Odpoczynku, duże, wybór zmienia się i zostaje, trening liczy ruch, szczegóły bloku pokazują aktywność', async ({ page }) => {
	await podrobGranice(page, '2026-12-10T08:00:00', { bloki: false });
	await page.goto('');
	await expect(kafelki(page)).toBeHidden();
	await etap(page, 'Praca', 30);
	await expect(kafelki(page)).toBeHidden();
	await minie(page, 30);
	await przycisk(page, 'Przerwa').click();
	await expect(kafelki(page)).toBeVisible();
	await expect(kafelki(page).getByRole('button')).toHaveCount(9);
	for (const nazwa of ['Toaleta', 'Zmywarka', 'Pralka', 'Igły (mata z kolcami)', 'Prysznic', 'Trening siłowy', 'Bieg', 'Spacer z psem', 'Obiad / posiłek']) {
		const k = kafelek(page, nazwa);
		await expect(k).toBeInViewport({ ratio: 1 });
		const ramka = (await k.boundingBox())!;
		expect(Math.min(ramka.width, ramka.height)).toBeGreaterThanOrEqual(44);
		await expect(k).toHaveAttribute('aria-pressed', 'false');
	}
	await expect(przycisk(page, 'Stop')).toBeInViewport({ ratio: 1 });

	await kafelek(page, 'Toaleta').click();
	await expect(kafelek(page, 'Toaleta')).toHaveAttribute('aria-pressed', 'true');
	await kafelek(page, 'Zmywarka').click();
	await expect(kafelek(page, 'Zmywarka')).toHaveAttribute('aria-pressed', 'true');
	await expect(kafelek(page, 'Toaleta')).toHaveAttribute('aria-pressed', 'false');
	await page.reload();
	await expect(kafelek(page, 'Zmywarka')).toHaveAttribute('aria-pressed', 'true');
	await minie(page, 10);

	await etap(page, 'Praca', 30);
	await expect(kafelki(page)).toBeHidden();
	await minie(page, 20);
	await przycisk(page, 'Przerwa').click();
	await expect(kafelki(page).locator('[aria-pressed="true"]')).toHaveCount(0);
	await kafelek(page, 'Bieg').click();
	await expect(page.locator('[data-ruch]')).toHaveText('1×');
	await kafelek(page, 'Bieg').click();
	await expect(kafelek(page, 'Bieg')).toHaveAttribute('aria-pressed', 'false');
	await expect(page.locator('[data-ruch]')).toBeHidden();
	await kafelek(page, 'Spacer z psem').click();
	await expect(page.locator('[data-ruch]')).toHaveText('1×');
	await minie(page, 5);
	await przycisk(page, 'Stop').click();
	await expect(kafelki(page)).toBeHidden();

	await page.locator('.bloki-dnia > summary').click();
	await pasek(page, 1).click();
	await page.getByRole('dialog', { name: 'Blok 1' }).getByRole('button', { name: 'Szczegóły' }).click();
	await expect(page.getByRole('dialog', { name: 'Blok 1' }).getByRole('listitem')).toHaveText([
		'8:00–8:30 Praca 30 min',
		'8:30–8:40 Przerwa 10 min · 🍽️ Zmywarka',
		'8:40–9:00 Praca 20 min',
		'9:00–9:05 Przerwa 5 min · 🐕 Spacer z psem'
	]);
});

for (const [szerokosc, wysokosc, czcionka] of [[393, 659, 16], [393, 640, 16], [393, 568, 16], [393, 640, 20], [375, 480, 16], [393, 659, 17], [375, 480, 17]] as const) {
	test(`kafelki na ${szerokosc} × ${wysokosc}, czcionka ${czcionka}: rzędy 5 i 4 z podpisami, każdy ≥ 44 px, nic nie nachodzi ani nie przewija przy najdłuższej propozycji`, async ({ page }) => {
		await page.setViewportSize({ width: szerokosc, height: wysokosc });
		await page.addInitScript(() => (Math.random = () => 0.99));
		await podrobGranice(page, '2026-12-10T08:00:00', { bloki: false });
		await page.goto('');
		await page.addStyleTag({ content: `html { font-size: ${czcionka}px; }` });
		await etap(page, 'Praca', 30);
		await minie(page, 20);
		await przycisk(page, 'Przerwa').click();
		await expect(page.locator('.tresc-propozycji')).toHaveText(/^Przekąska siłowa/);
		expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
		const pomiar = await kafelki(page).evaluate((siatka) =>
			[...siatka.querySelectorAll<HTMLElement>('button')].map((b) => {
				const r = b.getBoundingClientRect();
				const podpis = b.querySelector<HTMLElement>('.podpis-kafelka')!;
				const p = podpis.getBoundingClientRect();
				return { podpis: podpis.textContent, widoczny: getComputedStyle(podpis).display !== 'none' && p.width > 0, ucięty: podpis.scrollWidth > podpis.clientWidth, w: r.width, h: r.height, x: Math.round(r.left), y: Math.round(r.top), wSrodku: p.left >= r.left && p.right <= r.right && p.top >= r.top && p.bottom <= r.bottom };
			})
		);
		expect(pomiar.map((k) => k.podpis)).toEqual(['Toaleta', 'Zmywarka', 'Pralka', 'Igły', 'Prysznic', 'Siłowy', 'Bieg', 'Spacer', 'Posiłek']);
		for (const k of pomiar) {
			expect(k, k.podpis!).toMatchObject({ widoczny: true, ucięty: false, wSrodku: true });
			expect(Math.min(k.w, k.h), k.podpis!).toBeGreaterThanOrEqual(44);
		}
		const rzedy = [...new Set(pomiar.map((k) => k.y))].map((y) => pomiar.filter((k) => k.y === y));
		expect(rzedy.map((r) => r.length)).toEqual([5, 4]);
		for (const rzad of rzedy) for (let i = 1; i < rzad.length; i++) expect(rzad[i].x - (rzad[i - 1].x + rzad[i - 1].w)).toBeGreaterThanOrEqual(2);
		for (const nazwa of ['Toaleta', 'Posiłek']) await expect(kafelek(page, nazwa === 'Posiłek' ? 'Obiad / posiłek' : nazwa)).toBeInViewport({ ratio: 1 });
		const propozycja = (await page.locator('.propozycja').boundingBox())!;
		const siatka = (await kafelki(page).boundingBox())!;
		const sterowanie = (await page.getByRole('group', { name: 'Sterowanie' }).boundingBox())!;
		expect(siatka.y).toBeGreaterThanOrEqual(propozycja.y + propozycja.height - 0.5);
		expect(sterowanie.y).toBeGreaterThanOrEqual(siatka.y + siatka.height - 0.5);
	});
}
