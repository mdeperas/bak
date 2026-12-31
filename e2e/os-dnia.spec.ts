import { expect, test, type Page } from '@playwright/test';
import { gleboka, minie, podrobGranice, przycisk, udajPaskiTelefonu } from './podrobki';

const PIATEK_TRENINGOWY = '2026-12-11';
const MIN_ODSTEP_PX = 6;
const podpisy = (page: Page) => page.locator('.podpis-osi:not([data-rodzaj="zacheta"])');

const pomiarOsi = (page: Page) =>
	page.evaluate(() => {
		const tor = document.querySelector('.tor-dnia')!.getBoundingClientRect();
		const znacznik = document.querySelector<HTMLElement>('.znacznik-osi[data-rodzaj="ruch"]');
		const r = znacznik?.getBoundingClientRect();
		return {
			tor: { left: tor.left, right: tor.right, width: tor.width },
			etykiety: [...document.querySelectorAll<HTMLElement>('.podpis-osi:not([hidden])')]
				.map((e) => ({ rodzaj: e.dataset.rodzaj!, tekst: e.textContent!, left: e.getBoundingClientRect().left, right: e.getBoundingClientRect().right, font: parseFloat(getComputedStyle(e).fontSize) }))
				.sort((a, b) => a.left - b.left),
			ruch: znacznik && r ? { x: r.left + r.width / 2, koniecLacznika: r.left + r.width / 2 + parseFloat(znacznik.style.getPropertyValue('--lacznik')), widoczny: r.width > 0 && r.height > 0 } : undefined,
			przewija: document.documentElement.scrollHeight - innerHeight
		};
	});

async function sprawdzOs(page: Page, opis: string, pozycjaRuchu?: number) {
	const { tor, etykiety, ruch } = await pomiarOsi(page);
	expect(etykiety[0].left, opis).toBeGreaterThanOrEqual(tor.left - 0.5);
	expect(etykiety.at(-1)!.right, opis).toBeLessThanOrEqual(tor.right + 0.5);
	for (const e of etykiety) expect(e.font, opis).toBeGreaterThanOrEqual(11);
	for (let i = 1; i < etykiety.length; i++) expect(etykiety[i].left - etykiety[i - 1].right, `${opis}: ${etykiety[i - 1].tekst} | ${etykiety[i].tekst}`).toBeGreaterThanOrEqual(MIN_ODSTEP_PX);
	if (pozycjaRuchu === undefined) return;
	const etykieta = etykiety.find((e) => e.rodzaj === 'ruch')!;
	expect(ruch!.widoczny, opis).toBe(true);
	expect(Math.abs(ruch!.x - (tor.left + pozycjaRuchu * tor.width)), opis).toBeLessThanOrEqual(1.5);
	expect(ruch!.koniecLacznika, opis).toBeGreaterThanOrEqual(etykieta.left - 0.5);
	expect(ruch!.koniecLacznika, opis).toBeLessThanOrEqual(etykieta.right + 0.5);
}

const ustawCzcionke = (page: Page, px: number) => page.addStyleTag({ content: `html { font-size: ${px}px; }` });

for (const [szerokosc, wysokosc, czcionka] of [[393, 852, 17], [393, 852, 20], [393, 852, 24], [375, 480, 17]] as const) {
	const ekran = `${szerokosc} × ${wysokosc}, czcionka ${czcionka}`;

	test(`start 6:06 w dniu treningu (${ekran}): „🏃 13:00” obok „koniec 14:06”, znacznik na 13:00, bez nakładania; po nieobecności i po „✓” tak samo`, async ({ page }) => {
		await page.setViewportSize({ width: szerokosc, height: wysokosc });
		await podrobGranice(page, `${PIATEK_TRENINGOWY}T06:06:00`, { bloki: false });
		await page.goto('');
		if (wysokosc === 852) await udajPaskiTelefonu(page);
		await ustawCzcionke(page, czcionka);
		await gleboka(page);
		await minie(page, 20);
		await expect(podpisy(page)).toHaveText(['6:06', '🏃 13:00', 'koniec 14:06']);
		await sprawdzOs(page, 'zrzut', 414 / 480);
		if (czcionka <= 20) expect((await pomiarOsi(page)).przewija).toBeLessThanOrEqual(0);

		await przycisk(page, 'Stop').click();
		await minie(page, 40);
		await gleboka(page);
		await expect(podpisy(page)).toHaveText(['6:06', '🏃 13:00', 'koniec 14:46']);
		await sprawdzOs(page, 'po nieobecności', 414 / 520);

		await minie(page, 8 * 60);
		await expect(podpisy(page)).toHaveText(['6:06', '🏃 13:00', '✓ 14:46']);
		await sprawdzOs(page, 'po pełnych 8 h');
	});
}

for (const szerokosc of [393, 375]) {
	test(`oś ${szerokosc} px: podpisy czytelne dla każdego startu od 5:30 do 13:00`, async ({ page }) => {
		await page.setViewportSize({ width: szerokosc, height: 659 });
		await podrobGranice(page, `${PIATEK_TRENINGOWY}T13:10:00`, { bloki: false });
		await page.goto('');
		for (let minuta = 5 * 60 + 30; minuta <= 13 * 60; minuta += 30) {
			const start = new Date(`${PIATEK_TRENINGOWY}T00:00:00+01:00`).getTime() + minuta * 60_000;
			await page.evaluate((start) => localStorage.setItem('bak.stan', JSON.stringify({ wersja: 2, dni: {}, etap: { rodzaj: 'plytka', minuty: 0, start, zasygnalizowany: true } })), start);
			await page.reload();
			await expect(podpisy(page)).toHaveCount(3);
			await sprawdzOs(page, `start ${minuta / 60}`, (13 * 60 - minuta) / (8 * 60));
		}
	});
}
