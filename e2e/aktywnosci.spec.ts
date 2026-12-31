import { expect, test, type Page } from '@playwright/test';
import { etap, gleboka, minie, pasek, PASKI_IPHONE_15, PASKI_IPHONE_SE, podrobGranice, przycisk, udajPaskiTelefonu, zMenu } from './podrobki';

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

test('okno ruchu: kafelki czekają na wersję treningu, po wyborze zostają także po przeładowaniu i w następnej przerwie', async ({ page }) => {
	await podrobGranice(page, '2026-12-01T12:58:00', { bloki: false });
	await page.goto('');
	await etap(page, 'Przerwa', 'Freestyle');
	await expect(kafelki(page)).toBeVisible();
	await minie(page, 1);
	await expect(kafelki(page)).toBeVisible();
	await minie(page, 1);
	await expect(page.locator('.nazwa-treningu')).toHaveText('Trening: siłowe · wybierz wersję');
	await expect(kafelki(page)).toBeHidden();
	await page.reload();
	await expect(page.locator('.nazwa-treningu')).toBeVisible();
	await expect(kafelki(page)).toBeHidden();
	await przycisk(page, 'Awaria: 3 przekąski siłowe po południu').click();
	await expect(kafelki(page)).toBeVisible();
	await kafelek(page, 'Trening siłowy').click();
	await expect(page.locator('[data-ruch]')).toHaveText('1×');
	await page.reload();
	await expect(kafelek(page, 'Trening siłowy')).toHaveAttribute('aria-pressed', 'true');
	await minie(page, 10);
	await przycisk(page, 'Stop').click();
	await minie(page, 10);
	await przycisk(page, 'Przerwa').click();
	await expect(page.locator('.nazwa-treningu')).toBeVisible();
	await expect(kafelki(page)).toBeVisible();
});

test('okno ruchu bez wyboru wersji: kafelki wracają z końcem okna', async ({ page }) => {
	await podrobGranice(page, '2026-12-01T13:58:00', { bloki: false });
	await page.goto('');
	await etap(page, 'Przerwa', 'Freestyle');
	await minie(page, 1);
	await expect(kafelki(page)).toBeHidden();
	await minie(page, 1);
	await expect(kafelki(page)).toBeVisible();
	await expect(page.locator('.trening')).toBeHidden();
});

test('okno ruchu: wybrana wersja zwija się do linii ze „Zmień”, zmiana i odznaczenie działają, podsumowanie w jednej linii, z kartą rytuału nic się nie przewija na 375 × 667', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 667 });
	await podrobGranice(page, '2026-12-01T08:40:00', { bloki: false });
	await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { configurable: true, value: true }));
	await page.goto('');
	await udajPaskiTelefonu(page, PASKI_IPHONE_SE);
	await gleboka(page);
	await minie(page, 192);
	await przycisk(page, 'Przerwa').click();
	await minie(page, 18);
	await przycisk(page, 'Stop').click();
	await minie(page, 60);
	await etap(page, 'Przerwa', 'Freestyle');
	await minie(page, 1);
	const wersje = page.getByRole('group', { name: 'Wersja treningu' });
	const linia = page.locator('.nazwa-treningu');
	const zmien = przycisk(page, 'Zmień wersję treningu');
	const zapisana = () => page.evaluate(() => JSON.parse(localStorage.getItem('bak.stan')!).dni['2026-12-01'].oknoRuchu);
	const bezPrzewijania = async () => expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(667);
	await expect(page.locator('.karta-rytualu')).toBeVisible();
	await expect(zmien).toBeHidden();
	await przycisk(page, 'Pół gwizdka: 3 serie').click();
	await expect(linia).toHaveText('siłowe · pół gwizdka');
	await expect(wersje).toBeHidden();
	await expect(zmien).toBeFocused();
	await expect(page.locator('.podsumowanie')).toHaveAccessibleName(/\(mało\) · ruch 1×$/);
	const wJednejLinii = () => page.locator('.podsumowanie').evaluate((p) => {
		const pozycje = [...p.children].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.getBoundingClientRect());
		const { left, right } = p.getBoundingClientRect();
		return new Set(pozycje.map((r) => Math.round(r.top))).size === 1 && pozycje.every((r) => r.left >= left && r.right <= right);
	});
	expect(await wJednejLinii()).toBe(true);
	await bezPrzewijania();
	expect((await page.locator('.etap').boundingBox())!.height).toBeGreaterThanOrEqual(120);
	await page.locator('.instalacja').evaluate((e: HTMLElement) => (e.hidden = false));
	await bezPrzewijania();
	await page.locator('.instalacja').evaluate((e: HTMLElement) => (e.hidden = true));

	await zmien.click();
	await expect(wersje).toBeVisible();
	await expect(przycisk(page, 'Zwiń wersje treningu')).toHaveAttribute('aria-expanded', 'true');
	await expect(przycisk(page, 'Pół gwizdka: 3 serie')).toHaveAttribute('aria-pressed', 'true');
	await bezPrzewijania();
	await przycisk(page, 'Pełna: siłowe 30 min').click();
	await expect(linia).toHaveText('siłowe · pełna');
	await expect(wersje).toBeHidden();
	expect(await zapisana()).toBe('pelna');
	await page.reload();
	await expect(linia).toHaveText('siłowe · pełna');
	await expect(wersje).toBeHidden();
	await zmien.click();
	await przycisk(page, 'Pełna: siłowe 30 min').click();
	await expect(linia).toHaveText('Trening: siłowe · wybierz wersję');
	await expect(wersje).toBeVisible();
	await expect(zmien).toBeHidden();
	expect(await zapisana()).toBeUndefined();

	await page.evaluate(() => {
		const stan = JSON.parse(localStorage.getItem('bak.stan')!);
		const odcinki = stan.dni['2026-12-01'].odcinki;
		odcinki.push({ rodzaj: 'plytka', minuty: 0, start: odcinki[0].start - 30 * 60_000, koniec: odcinki[0].start });
		stan.dni['2026-12-01'].oknoRuchu = 'pol';
		localStorage.setItem('bak.stan', JSON.stringify(stan));
	});
	await page.reload();
	await expect(page.locator('.podsumowanie')).toHaveAccessibleName(/płytka 0:30 · odpocz\. .*\(mało\) · ruch 1×$/);
	expect(await wJednejLinii()).toBe(true);
});

test('kafelek wybrany przed oknem ruchu zostaje na ekranie i w zapisie; „bez treningu” z menu odsłania kafelki od razu', async ({ page }) => {
	await podrobGranice(page, '2026-12-01T12:55:00', { bloki: false });
	await page.goto('');
	await etap(page, 'Przerwa', 'Freestyle');
	await kafelek(page, 'Zmywarka').click();
	await minie(page, 10);
	await expect(page.locator('.nazwa-treningu')).toBeVisible();
	await expect(kafelek(page, 'Zmywarka')).toHaveAttribute('aria-pressed', 'true');
	await page.reload();
	await expect(kafelek(page, 'Zmywarka')).toHaveAttribute('aria-pressed', 'true');
	await przycisk(page, 'Stop').click();
	await minie(page, 5);
	await przycisk(page, 'Przerwa').click();
	await expect(kafelki(page)).toBeHidden();
	await zMenu(page, 'Trening dziś: siłowe');
	await expect(page.locator('.trening')).toBeHidden();
	await expect(kafelki(page)).toBeVisible();
	await expect(kafelek(page, 'Zmywarka')).toHaveAttribute('aria-pressed', 'false');
});

for (const [rozmiar, paski] of [[{ width: 393, height: 852 }, PASKI_IPHONE_15], [{ width: 375, height: 667 }, PASKI_IPHONE_SE]] as const) {
	test(`okno ruchu na ${rozmiar.width} × ${rozmiar.height} z ekranu początkowego: przed wyborem wersji i po nim ekran ma dokładnie wysokość telefonu, cele ≥ 44 px`, async ({ page }) => {
		await page.setViewportSize(rozmiar);
		await podrobGranice(page, '2026-12-01T13:05:00', { bloki: false });
		await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { configurable: true, value: true }));
		await page.goto('');
		await udajPaskiTelefonu(page, paski);
		await etap(page, 'Przerwa', 'Freestyle');
		await minie(page, 1);
		const uklad = async () => {
			expect(await page.evaluate(() => [document.documentElement.scrollHeight, Math.round(document.querySelector('#glowny')!.getBoundingClientRect().height)])).toEqual([rozmiar.height, rozmiar.height]);
			for (const cel of await page.locator('#glowny button:visible').all()) {
				await expect(cel).toBeInViewport({ ratio: 1 });
				const ramka = (await cel.boundingBox())!;
				expect(Math.min(ramka.width, ramka.height)).toBeGreaterThanOrEqual(44);
			}
		};
		await expect(kafelki(page)).toBeHidden();
		await uklad();
		await przycisk(page, 'Pełna: siłowe 30 min').click();
		await expect(kafelki(page)).toBeVisible();
		await uklad();
	});
}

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
