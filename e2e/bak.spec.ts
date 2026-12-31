import { expect, test, type Page } from '@playwright/test';
import { blok, CZERWONY, dopisek, etap, JASNY, minie, nagranie, odcinkiPaska, okolo, pasek, podrobGranice, pozycjaMenu, przycisk, sumaPracy, sumaPrzerw, udajPaskiTelefonu, ZIELONY, zMenu, extraBlok, gleboka } from './podrobki';

const napelnienie = async (page: Page, numer: number) => (await odcinkiPaska(page, numer)).reduce((suma, o) => suma + o.szerokosc, 0);

test('Głęboka liczy w górę bez celu w minutach i bez sygnału, suma pracy rośnie; odpoczynek pika przy celu', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await expect(sumaPracy(page)).toHaveText('0:00');
	await expect(sumaPrzerw(page)).toHaveText('0:00');
	await expect(page.getByRole('list', { name: 'Bloki' }).getByRole('listitem')).toHaveCount(3);

	await etap(page, 'Praca', 25);
	await expect(page.locator('.nazwa')).toHaveText('Głęboka');
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(pasek(page, 1)).toHaveAccessibleName('Blok 1: w toku, praca 0:00 z 1:30');
	await expect(blok(page, 1).locator('.podpis')).toHaveText('1');
	await minie(page, 10);
	await expect(page.getByRole('timer')).toHaveText(okolo('10:00'));
	expect(await napelnienie(page, 1)).toBeCloseTo(10 / 110, 2);
	await expect(sumaPracy(page)).toHaveText('0:10');
	expect((await nagranie(page)).sygnaly).toEqual([]);

	await minie(page, 10);
	await expect(page.getByRole('status')).toHaveText('');
	expect((await nagranie(page)).sygnaly).toEqual([]);
	await minie(page, 12);
	await expect(page.getByRole('timer')).toHaveText(okolo('32:00'));
	await expect(dopisek(page)).toBeHidden();
	await expect(page.locator('.postep')).not.toHaveCSS('stroke', JASNY);
	await expect(page.getByRole('timer')).toHaveCSS('color', /rgb\(255, 1\d\d, 1\d\d\)/);
	await expect(sumaPracy(page)).toHaveText('0:32');
	expect((await nagranie(page)).sygnaly).toEqual([]);
	expect((await nagranie(page)).trzymania).toBeGreaterThan(0);

	await etap(page, 'Przerwa', 5);
	await minie(page, 6);
	await expect(sumaPracy(page)).toHaveText('0:32');
	await expect(sumaPrzerw(page)).toHaveText('0:06');
	expect((await nagranie(page)).sygnaly).toEqual(['przerwa']);

	await expect(pasek(page, 1)).toHaveAccessibleName('Blok 1: zaczęty, praca 0:32 z 1:30');
	await przycisk(page, 'Stop').click();
	await expect(page.getByRole('timer')).toHaveText('—');
	await expect(przycisk(page, 'Stop')).toBeDisabled();
	await expect(pasek(page, 1)).toHaveAccessibleName('Blok 1: zaczęty, praca 0:32 z 1:30');
	expect((await nagranie(page)).puszczenia).toBeGreaterThan(0);
});

test('etap przeżywa zamknięcie apki i liczy od startu, bez drugiego sygnału', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Przerwa', 20);
	await minie(page, 21);
	expect((await nagranie(page)).sygnaly).toEqual(['przerwa']);
	await expect(page.getByRole('status')).toHaveText('');
	await page.reload();
	await minie(page, 1);
	await expect(page.getByRole('timer')).toHaveText(okolo('22:00'));
	await expect(dopisek(page)).toHaveText(okolo('+2:00'));
	await expect(page.locator('.nazwa')).toHaveText('Odpoczynek 20 · po czasie');
	expect((await nagranie(page)).sygnaly).toEqual([]);
});

test('paski napełniają się od lewej: praca na czerwono, przerwa na zielono, extra blok jak zwykły z dopiskiem', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const lista = page.getByRole('list', { name: 'Bloki' }).getByRole('listitem');
	await expect(lista.locator('.podpis')).toHaveText(['1', '2', '3']);
	for (let i = 1; i <= 3; i++) {
		await expect(blok(page, i)).toBeInViewport();
		expect(await napelnienie(page, i)).toBe(0);
		const ramka = (await blok(page, i).locator('.tor').boundingBox())!;
		expect(ramka.width).toBeGreaterThanOrEqual(200);
		expect(ramka.height).toBeGreaterThanOrEqual(8);
	}

	await etap(page, 'Praca', 30);
	await page.clock.runFor(30_000);
	const poPolMinucie = await napelnienie(page, 1);
	expect(poPolMinucie).toBeGreaterThan(0);
	expect(poPolMinucie).toBeLessThan(0.01);
	await expect(blok(page, 1)).toHaveAttribute('data-stan', 'trwa');
	await expect(blok(page, 1).locator('.tor')).not.toHaveCSS('box-shadow', 'none');
	await expect(blok(page, 2).locator('.tor')).toHaveCSS('box-shadow', 'none');

	await extraBlok(page);
	await expect(blok(page, 4).locator('.podpis')).toHaveText('extra');
	await expect(pasek(page, 4)).toHaveAccessibleName('Extra blok 4: czeka, praca 0:00 z 1:30');
	await expect(blok(page, 4)).toBeInViewport();
	const slotyExtra = await blok(page, 4).locator('.slot').evaluateAll((e) => e.map((s) => getComputedStyle(s).borderTopColor));
	const slotyPierwszego = await blok(page, 3).locator('.slot').evaluateAll((e) => e.map((s) => getComputedStyle(s).borderTopColor));
	expect(slotyExtra).toEqual(slotyPierwszego);

	await minie(page, 29.5);
	await etap(page, 'Przerwa', 10);
	await minie(page, 10);
	await etap(page, 'Praca', 30);
	await minie(page, 60);
	await expect(blok(page, 1)).toHaveAttribute('data-stan', 'trwa');
	await etap(page, 'Przerwa', 10);
	const pierwszy = await odcinkiPaska(page, 1);
	expect(pierwszy.map((o) => o.rodzaj)).toEqual(['praca', 'przerwa', 'praca']);
	expect(pierwszy[0].kolor).toMatch(CZERWONY);
	expect(pierwszy[0].kolor).not.toMatch(ZIELONY);
	expect(pierwszy[1].kolor).toMatch(ZIELONY);
	expect(pierwszy[1].kolor).not.toMatch(CZERWONY);
	expect(pierwszy[0].szerokosc).toBeCloseTo(30 / 110, 2);
	expect(pierwszy[1].od).toBeCloseTo(30 / 110, 2);
	expect(pierwszy[1].szerokosc).toBeCloseTo(10 / 110, 2);
	expect(pierwszy[2].szerokosc).toBeCloseTo(60 / 110, 2);
	await expect(pasek(page, 1)).toHaveAccessibleName('Blok 1: zrobiony, 8:00–9:40');
	await expect(blok(page, 1).locator('.opis-paska')).toHaveText('✓ 8:00–9:40');
	await expect(blok(page, 2)).toHaveAttribute('data-stan', 'czeka');
	await minie(page, 5);
	expect(await napelnienie(page, 2)).toBe(0);
	await expect(blok(page, 1).getByRole('img')).toHaveAccessibleName('Długa przerwa po bloku 1: 0:05, plan 20–30 min');
	await expect(pasek(page, 2)).toHaveAccessibleName('Blok 2: czeka, praca 0:00 z 1:30');
});

test('reset czyści dzień po potwierdzeniu, extra bloki ze starego zapisu też', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await extraBlok(page, 2);
	await expect(page.locator('.pasek-bloku[data-extra="true"]')).toHaveCount(2);
	await etap(page, 'Praca', 30);
	await minie(page, 61);
	await przycisk(page, 'Stop').click();

	let pytanie = '';
	page.once('dialog', (d) => {
		pytanie = d.message();
		void d.dismiss();
	});
	await zMenu(page, 'Resetuj dzień');
	expect(pytanie).toBe('Resetować dzień? Dzisiejsza praca, czytanie, ruch, siłowy i posiłki znikną, razem z trwającym etapem i dzisiejszym stoperem.');
	await expect(sumaPracy(page)).toHaveText('1:01');
	page.once('dialog', (d) => void d.accept());
	await zMenu(page, 'Resetuj dzień');
	await expect(sumaPracy(page)).toHaveText('0:00');
	await expect(page.getByRole('list', { name: 'Bloki' }).getByRole('listitem')).toHaveCount(3);

	await etap(page, 'Praca', 20);
	await minie(page, 1);
	await expect(sumaPracy(page)).toHaveText('0:01');
	page.once('dialog', (d) => void d.accept());
	await zMenu(page, 'Resetuj dzień');
	await expect(sumaPracy(page)).toHaveText('0:00');
	await expect(page.getByRole('timer')).toHaveText('—');
	await expect(pasek(page, 1)).toHaveAccessibleName('Blok 1: czeka, praca 0:00 z 1:30');
});

test('o 20:00 etap kończy się sam, później nowy nie startuje', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T19:30:00');
	await page.goto('');
	await etap(page, 'Praca', 30);
	await minie(page, 40);
	await expect(page.getByRole('timer')).toHaveText('—');
	await expect(sumaPracy(page)).toHaveText(/^0:(29|30)$/);
	await expect(page.getByRole('status')).toHaveText('Po 20:00 czas się nie liczy');
	await gleboka(page);
	await expect(page.getByRole('timer')).toHaveText('—');
	await expect(sumaPracy(page)).toHaveText(/^0:(29|30)$/);
});

test('odpoczynek zapomniany w piątek, zamknięty przez starą wersję w poniedziałek: dziś pusto, krok nie wisi, Głęboka startuje', async ({ page }) => {
	await podrobGranice(page, '2026-12-14T09:47:00');
	await page.goto('');
	const czas = (tekst: string) => new Date(`${tekst}+01:00`).getTime();
	const przerwa = (start: string, koniec: string) => ({ rodzaj: 'przerwa', minuty: 10, start: czas(start), koniec: czas(koniec) });
	const zapis = {
		wersja: 2,
		dni: {
			'2026-12-11': { odcinki: [przerwa('2026-12-11T09:00:00', '2026-12-12T00:00:00')], dolewki: 0 },
			'2026-12-12': { odcinki: [przerwa('2026-12-12T00:00:00', '2026-12-13T00:00:00')], dolewki: 0 },
			'2026-12-13': { odcinki: [przerwa('2026-12-13T00:00:00', '2026-12-14T00:00:00')], dolewki: 0 },
			'2026-12-14': { odcinki: [przerwa('2026-12-14T00:00:00', '2026-12-14T09:19:00')], dolewki: 0 }
		},
		krok: { start: czas('2026-12-11T08:30:00'), cel: 'Start' }
	};
	await page.evaluate((zapis) => localStorage.setItem('bak.stan', JSON.stringify(zapis)), zapis);
	await page.reload();
	await expect(page.getByRole('timer')).toHaveText('—');
	await expect(page.getByText('Dziś jeszcze nic')).toBeVisible();
	await expect(page.getByRole('status')).not.toHaveText('8 h obecności · koniec dnia');
	await gleboka(page);
	await expect(page.getByRole('timer')).not.toHaveText('—');
});

for (const [opis, rozmiar, paskiTelefonu] of [
	['iPhone 15', undefined, false],
	['iPhone 15 z ekranu początkowego', { width: 393, height: 852 }, true],
	['niski ekran 480 px', { width: 375, height: 480 }, false]
] as const) {
	test(`${opis}: ekran główny z osią dnia, trwającą Głęboką, długościami odpoczynku i menu mieści się bez przewijania, przyciski mają co najmniej 44 pt`, async ({ page }) => {
		if (rozmiar) await page.setViewportSize(rozmiar);
		await podrobGranice(page, '2026-11-30T08:00:00', { bloki: false });
		await page.goto('');
		if (paskiTelefonu) await udajPaskiTelefonu(page);
		await expect(sumaPracy(page)).toHaveText('0:00');
		await extraBlok(page, 3);
		await etap(page, 'Praca', 25);
		await minie(page, 1);
		const przewijanie = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
		expect(await przewijanie()).toBeLessThanOrEqual(0);
		await expect(page.getByRole('list', { name: 'Bloki' })).toBeHidden();
		await expect(page.getByRole('img', { name: /^Oś dnia 8:00–16:00, teraz 8:01/ })).toBeInViewport({ ratio: 1 });
		const widoczneMaja44pt = async () => {
			for (const p of await page.locator('#glowny button:visible').all()) {
				await expect(p).toBeInViewport({ ratio: 1 });
				expect((await p.boundingBox())!.height).toBeGreaterThanOrEqual(44);
			}
		};
		await widoczneMaja44pt();
		await przycisk(page, 'Przerwa').click();
		await przycisk(page, 'Przerwa').click();
		await expect(przycisk(page, 'Przerwa 10 min')).toBeVisible();
		await widoczneMaja44pt();
		expect(await przewijanie()).toBeLessThanOrEqual(0);
		await przycisk(page, 'Menu').click();
		await expect(pozycjaMenu(page, 'Tydzień')).toBeVisible();
		await widoczneMaja44pt();
		expect(await przewijanie()).toBeLessThanOrEqual(0);
	});
}

for (const rozmiar of [{ width: 393, height: 852 }, { width: 375, height: 667 }]) {
	test(`${rozmiar.width} × ${rozmiar.height} z ekranu początkowego: ekran główny ma dokładnie wysokość ekranu, bez przewijania strony, także z rozwiniętymi blokami`, async ({ page }) => {
		await page.setViewportSize(rozmiar);
		await podrobGranice(page, '2026-11-30T08:00:00', { bloki: false });
		await page.goto('');
		await udajPaskiTelefonu(page);
		const wysokosci = () =>
			page.evaluate(() => ({ strona: document.documentElement.scrollHeight, glowny: Math.round(document.querySelector('#glowny')!.getBoundingClientRect().height), sterowanie: document.querySelector('.sterowanie')!.getBoundingClientRect().bottom }));
		const naEkranie = async () => {
			const w = await wysokosci();
			expect(w.strona).toBe(rozmiar.height);
			expect(w.glowny).toBe(rozmiar.height);
			expect(w.sterowanie).toBeLessThanOrEqual(rozmiar.height);
		};
		await naEkranie();
		await etap(page, 'Praca', 25);
		await minie(page, 1);
		await naEkranie();
		await etap(page, 'Przerwa', 10);
		await minie(page, 1);
		await naEkranie();
		await page.locator('.bloki-dnia > summary').click();
		await expect(page.getByRole('list', { name: 'Bloki' })).toBeVisible();
		await naEkranie();
		await expect(przycisk(page, 'Stop')).toBeInViewport({ ratio: 1 });
	});
}
