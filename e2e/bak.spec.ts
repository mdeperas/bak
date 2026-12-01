import { expect, test, type Page } from '@playwright/test';
import { blok, celDnia, CZERWONY, dopisek, etap, JASNY, minie, nagranie, odcinkiPaska, okolo, pasek, podrobGranice, pozycjaMenu, przycisk, sumaPracy, sumaPrzerw, udajPaskiTelefonu, ZIELONY, zMenu } from './podrobki';

const napelnienie = async (page: Page, numer: number) => (await odcinkiPaska(page, numer)).reduce((suma, o) => suma + o.szerokosc, 0);

test('praca liczy w górę, pika raz przy celu, po celu jasna migająca obwódka z nadwyżką, suma pracy rośnie', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await expect(sumaPracy(page)).toHaveText('0:00');
	await expect(celDnia(page)).toHaveText('/ 4:30');
	await expect(sumaPrzerw(page)).toHaveText('0:00');
	await expect(page.getByRole('list', { name: 'Bloki' }).getByRole('listitem')).toHaveCount(3);

	await etap(page, 'Praca', 25);
	await expect(page.locator('.nazwa')).toHaveText('Praca 25');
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
	await expect(dopisek(page)).toHaveText(okolo('+7:00'));
	await expect(page.locator('.postep')).toHaveCSS('stroke', JASNY);
	await expect(dopisek(page)).toHaveCSS('color', JASNY);
	await expect(page.getByRole('timer')).toHaveCSS('color', /rgb\(255, 1\d\d, 1\d\d\)/);
	await expect(sumaPracy(page)).toHaveText('0:32');
	expect((await nagranie(page)).sygnaly).toEqual(['praca']);
	expect((await nagranie(page)).trzymania).toBeGreaterThan(0);

	await etap(page, 'Przerwa', 5);
	await minie(page, 6);
	await expect(sumaPracy(page)).toHaveText('0:32');
	await expect(sumaPrzerw(page)).toHaveText('0:06');
	expect((await nagranie(page)).sygnaly).toEqual(['praca', 'przerwa']);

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
	await etap(page, 'Praca', 20);
	await minie(page, 21);
	expect((await nagranie(page)).sygnaly).toEqual(['praca']);
	await expect(page.getByRole('status')).toHaveText('');
	await page.reload();
	await minie(page, 1);
	await expect(page.getByRole('timer')).toHaveText(okolo('22:00'));
	await expect(dopisek(page)).toHaveText(okolo('+2:00'));
	await expect(page.locator('.nazwa')).toHaveText('Praca 20 · po czasie');
	expect((await nagranie(page)).sygnaly).toEqual([]);
});

test('po bloku 90 min podpowiada dużą przerwę i ostrzega przy krótszej, ale pracę zaczyna', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Praca', 30);
	await minie(page, 90);
	await expect(page.getByRole('status')).toHaveText('Blok zrobiony. Czas na dużą przerwę');
	await etap(page, 'Przerwa', 10);
	await expect(page.getByRole('status')).toHaveText('Duża przerwa: jeszcze 20 min');
	await expect(blok(page, 1)).toHaveAttribute('data-stan', 'zrobiony');
	await minie(page, 10);
	await etap(page, 'Praca', 25);
	await expect(page.getByRole('status')).toHaveText('Przerwa po bloku za krótka: 10 z 20 min');
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(blok(page, 2)).toHaveAttribute('data-stan', 'trwa');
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

	await zMenu(page, '+1,5 h extra blok');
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
	await expect(page.locator('.do-konca-bloku')).toHaveText('blok pełny');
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

test('+1,5 h dolewa extra bloki wielokrotnie, cofnięcie do zużycia, reset czyści dzień po potwierdzeniu', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await przycisk(page, 'Menu').click();
	await expect(pozycjaMenu(page, 'Cofnij extra blok')).toBeHidden();
	await page.keyboard.press('Escape');
	await zMenu(page, '+1,5 h extra blok');
	await zMenu(page, '+1,5 h extra blok');
	await zMenu(page, '+1,5 h extra blok');
	await expect(celDnia(page)).toHaveText('/ 9:00');
	await zMenu(page, 'Cofnij extra blok');
	await expect(celDnia(page)).toHaveText('/ 7:30');
	await expect(page.locator('.pasek-bloku[data-extra="true"]')).toHaveCount(2);
	await expect(blok(page, 5)).toBeVisible();
	for (let i = 0; i < 4; i++) {
		await etap(page, 'Praca', 30);
		await minie(page, 90);
	}
	await przycisk(page, 'Menu').click();
	await expect(pozycjaMenu(page, 'Cofnij extra blok')).toBeVisible();
	await page.keyboard.press('Escape');
	await etap(page, 'Praca', 30);
	await minie(page, 1);
	await przycisk(page, 'Menu').click();
	await expect(pozycjaMenu(page, 'Cofnij extra blok')).toBeHidden();
	await page.keyboard.press('Escape');
	await przycisk(page, 'Stop').click();

	let pytanie = '';
	page.once('dialog', (d) => {
		pytanie = d.message();
		void d.dismiss();
	});
	await zMenu(page, 'Resetuj dzień');
	expect(pytanie).toBe('Resetować dzień? Dzisiejsza praca, extra bloki i trwający etap znikną.');
	await expect(sumaPracy(page)).toHaveText('6:01');
	page.once('dialog', (d) => void d.accept());
	await zMenu(page, 'Resetuj dzień');
	await expect(sumaPracy(page)).toHaveText('0:00');
	await expect(celDnia(page)).toHaveText('/ 4:30');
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

test('o północy suma pracy wraca do zera, praca po północy idzie na nowy dzień', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T23:00:00');
	await page.goto('');
	await etap(page, 'Praca', 30);
	await minie(page, 40);
	await expect(sumaPracy(page)).toHaveText('0:40');
	await minie(page, 25);
	await expect(sumaPracy(page)).toHaveText('0:05');
	await expect(page.getByRole('timer')).toHaveText(okolo('65:00'));
	await expect(dopisek(page)).toHaveText(okolo('+35:00'));
});

for (const [opis, rozmiar, paskiTelefonu] of [
	['iPhone 15', undefined, false],
	['iPhone 15 z ekranu początkowego', { width: 393, height: 852 }, true],
	['niski ekran 480 px', { width: 375, height: 480 }, false]
] as const) {
	test(`${opis}: ekran główny z 6 paskami, otwartą Pracą i menu mieści się bez przewijania, przyciski mają co najmniej 44 pt`, async ({ page }) => {
		if (rozmiar) await page.setViewportSize(rozmiar);
		await podrobGranice(page, '2026-11-30T08:00:00');
		await page.goto('');
		if (paskiTelefonu) await udajPaskiTelefonu(page);
		await expect(sumaPracy(page)).toHaveText('0:00');
		for (let i = 0; i < 3; i++) await zMenu(page, '+1,5 h extra blok');
		await etap(page, 'Praca', 25);
		await minie(page, 1);
		const przewijanie = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
		expect(await przewijanie()).toBeLessThanOrEqual(0);
		for (let i = 1; i <= 6; i++) {
			await expect(blok(page, i)).toBeInViewport();
			const tor = (await blok(page, i).locator('.tor').boundingBox())!;
			expect(tor.width).toBeGreaterThanOrEqual(rozmiar && rozmiar.height < 640 ? 50 : 200);
			expect(tor.height).toBeGreaterThanOrEqual(8);
		}
		const widoczneMaja44pt = async () => {
			for (const p of await page.locator('#glowny button:visible').all()) {
				await expect(p).toBeInViewport({ ratio: 1 });
				expect((await p.boundingBox())!.height).toBeGreaterThanOrEqual(44);
			}
		};
		await widoczneMaja44pt();
		await przycisk(page, 'Praca').click();
		await expect(przycisk(page, 'Praca 25 min')).toBeVisible();
		await widoczneMaja44pt();
		expect(await przewijanie()).toBeLessThanOrEqual(0);
		await przycisk(page, 'Menu').click();
		await expect(pozycjaMenu(page, 'Cofnij extra blok')).toBeVisible();
		await widoczneMaja44pt();
		expect(await przewijanie()).toBeLessThanOrEqual(0);
	});
}
