import { expect, test, type Page } from '@playwright/test';
import { etap, gleboka, minie, podrobGranice, przycisk } from './podrobki';

const TIK_Z_NOWA_SEKUNDA_MS = 1250;

async function zatrzymajZegar(page: Page) {
	await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
}

const napisyDoStukniecia = (page: Page, obszar: string) =>
	page.evaluate((obszar) => {
		const napisy: { opis: string; x: number; y: number }[] = [];
		const cele = [...document.querySelectorAll(`${obszar} :is(button:enabled, [role="button"], summary, .pierscien)`)];
		const teksty = document.createTreeWalker(document.querySelector(obszar)!, NodeFilter.SHOW_TEXT);
		while (teksty.nextNode()) {
			const cel = cele.findLast((c) => c.contains(teksty.currentNode));
			if (!cel || !teksty.currentNode.textContent!.trim()) continue;
			const zakres = document.createRange();
			zakres.selectNodeContents(teksty.currentNode);
			const { x, y, width, height } = zakres.getBoundingClientRect();
			const srodek = { x: x + width / 2, y: y + height / 2 };
			if (width === 0 || !cel.contains(document.elementFromPoint(srodek.x, srodek.y))) continue;
			napisy.push({ opis: `${teksty.currentNode.parentElement!.className || cel.className || cel.tagName}: ${teksty.currentNode.textContent}`, ...srodek });
		}
		return napisy;
	}, obszar);

async function zgubioneKlikniecia(page: Page, obszar: string) {
	await zatrzymajZegar(page);
	await page.evaluate(() => {
		const licznik = { klikniecia: 0 };
		Object.assign(window, { __licznik: licznik });
		addEventListener('click', (e) => {
			licznik.klikniecia++;
			e.preventDefault();
			e.stopImmediatePropagation();
		}, true);
	});
	const klikniecia = () => page.evaluate(() => (window as unknown as { __licznik: { klikniecia: number } }).__licznik.klikniecia);
	const napisy = await napisyDoStukniecia(page, obszar);
	const zgubione: string[] = [];
	for (const { opis, x, y } of napisy) {
		const przed = await klikniecia();
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.clock.runFor(TIK_Z_NOWA_SEKUNDA_MS);
		await page.mouse.up();
		if ((await klikniecia()) === przed) zgubione.push(opis);
	}
	return { sprawdzone: napisy.map((n) => n.opis).join('\n'), zgubione };
}

const STANY: { nazwa: string; obszar: string; czas: string; przygotuj: (page: Page) => Promise<unknown>; maByc: string[] }[] = [
	{
		nazwa: 'ekran główny w trakcie czytania',
		obszar: '#glowny',
		czas: '2026-12-31T08:40:00',
		przygotuj: (page) => przycisk(page, 'Zacznij czytanie').click(),
		maByc: ['minuty-czytania: ', 'sesja-czytania: ', 'minuty-ruchu: ', 'silowe-tygodnia: ', 'podpis: ', 'opis-paska: ', 'cyfry: ', 'nazwa: ', 'dlugosc: ']
	},
	{
		nazwa: 'Odpoczynek po czasie, plan dnia w nagłówku bloków',
		obszar: '#glowny',
		czas: '2026-12-31T08:40:00',
		przygotuj: async (page) => {
			await gleboka(page);
			await minie(page, 30);
			await etap(page, 'Przerwa', 5);
			await minie(page, 7);
		},
		maByc: ['seria-czytania: ', 'plan-dnia: ', 'cyfry: ', 'dopisek: ']
	},
	{
		nazwa: 'wersje treningu w oknie ruchu',
		obszar: '.trening',
		czas: '2026-12-01T13:10:00',
		przygotuj: async (page) => {
			await etap(page, 'Przerwa', 20);
			await przycisk(page, 'Pół gwizdka: 3 serie').click();
			await przycisk(page, 'Zmień wersję treningu').click();
		},
		maByc: ['maly: Zwiń', 'nazwa-wersji: ', 'podpis-wersji: ']
	},
	{
		nazwa: 'menu',
		obszar: '#menu-lista',
		czas: '2026-12-31T08:40:00',
		przygotuj: (page) => przycisk(page, 'Menu').click(),
		maByc: ['Trening dziś']
	},
	{
		nazwa: 'okno „Czytanie i ruch” z biegnącym stoperem',
		obszar: '#ruch',
		czas: '2026-12-31T08:40:00',
		przygotuj: async (page) => {
			await przycisk(page, 'Ruch').click();
			await przycisk(page, 'Zacznij: Bieg').click();
		},
		maByc: ['▶ Start', '■ ', 'Odhacz']
	}
];

for (const { nazwa, obszar, czas, przygotuj, maByc } of STANY) {
	test(`odświeżenie ekranu między wciśnięciem a puszczeniem nie gubi kliknięcia: ${nazwa}`, async ({ page }) => {
		await podrobGranice(page, czas);
		await page.goto('');
		await przygotuj(page);
		const { sprawdzone, zgubione } = await zgubioneKlikniecia(page, obszar);
		for (const napis of maByc) expect(sprawdzone).toContain(napis);
		expect(zgubione).toEqual([]);
	});
}
