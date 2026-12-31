import { expect, test, type Locator, type Page } from '@playwright/test';
import { zakoduj } from '../src/przenoszenie';
import { etap, gleboka, minie, podrobGranice, podrobSchowek, podrobUdostepnianie, przycisk, schowek, sumaPracy, udajPaskiTelefonu, PASKI_IPHONE_15, PASKI_IPHONE_SE, udostepnione, zMenu } from './podrobki';

const DZIS = '2026-12-31';
const o = (hhmm: string, dzien = DZIS) => new Date(`${dzien}T${hhmm}:00+01:00`).getTime();
const okno = (page: Page) => page.getByRole('dialog', { name: 'Posiłki dziś' });
const pola = (page: Page) => okno(page).getByLabel('Godzina posiłku');
const zjadlem = (page: Page) => okno(page).getByRole('button', { name: 'Zjadłem teraz' });
const zamknij = (page: Page) => okno(page).getByRole('button', { name: 'Zamknij', exact: true });
const usun = (page: Page, godzina: string) => okno(page).getByRole('button', { name: `Usuń posiłek ${godzina}`, exact: true });
const blad = (page: Page) => okno(page).getByRole('alert');
const otworz = (page: Page) => przycisk(page, 'Posiłki dziś').click();
const zapis = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('bak.nawyki') ?? 'null'));
const posilki = async (page: Page, dzien = DZIS) => ((await zapis(page))?.dni[dzien]?.posilki ?? []) as { o: number; kafelek?: true }[];
const wartosci = (page: Page) => pola(page).evaluateAll((p) => p.map((e) => (e as HTMLInputElement).value));
const zPosilkami = (godziny: string[], dzien = DZIS) => ({ wersja: 1, dni: { [dzien]: { sesje: [], posilki: godziny.map((g) => ({ o: o(g, dzien) })) } } });
const zasiej = (page: Page, nawyki: object) =>
	page.addInitScript((tekst) => {
		if (localStorage.getItem('bak.nawyki') === null) localStorage.setItem('bak.nawyki', tekst);
	}, JSON.stringify(nawyki));

test('„Zjadłem teraz” zapisuje od razu, poprawka wstecz układa się po kolei po ponownym otwarciu, ✕ usuwa bez pytania, wszystko przeżywa przeładowanie', async ({ page }) => {
	await podrobGranice(page, `${DZIS}T13:20:00`);
	await page.goto('');
	await otworz(page);
	await expect(okno(page)).toContainText('Dziś bez posiłku');
	await expect(okno(page).getByRole('heading', { name: 'Posiłki dziś' })).toBeFocused();
	await zjadlem(page).click();
	await zjadlem(page).click();
	await expect(okno(page)).toBeVisible();
	await expect(pola(page)).toHaveCount(1);
	expect(await posilki(page)).toEqual([{ o: o('13:20') }]);
	await minie(page, 5);
	await zjadlem(page).click();
	await expect.poll(() => wartosci(page)).toEqual(['13:20', '13:25']);
	await pola(page).nth(1).fill('08:10');
	await minie(page, 1);
	expect(await posilki(page)).toEqual([{ o: o('13:20') }, { o: o('13:25') }]);
	expect(await wartosci(page)).toEqual(['13:20', '08:10']);
	await pola(page).nth(1).blur();
	await minie(page, 1);
	expect(await posilki(page)).toEqual([{ o: o('08:10') }, { o: o('13:20') }]);
	expect(await wartosci(page)).toEqual(['13:20', '08:10']);
	await zamknij(page).click();
	await otworz(page);
	expect(await wartosci(page)).toEqual(['08:10', '13:20']);
	await page.reload();
	await otworz(page);
	expect(await wartosci(page)).toEqual(['08:10', '13:20']);
	await usun(page, '8:10').click();
	await expect.poll(() => wartosci(page)).toEqual(['13:20']);
	await zamknij(page).click();
	await expect(okno(page)).toBeHidden();
	expect(await posilki(page)).toEqual([{ o: o('13:20') }]);
});

test('godzina z przyszłości nie przechodzi i zatrzymuje okno, równa „teraz” przechodzi, puste pole wraca, zajęta minuta to jeden wpis', async ({ page }) => {
	await podrobGranice(page, `${DZIS}T13:20:00`);
	await zasiej(page, zPosilkami(['09:00', '12:00']));
	await page.goto('');
	await otworz(page);
	await pola(page).nth(1).fill('13:40');
	await zamknij(page).click();
	await expect(blad(page)).toHaveText('Ta godzina jeszcze nie minęła');
	await expect(okno(page)).toBeVisible();
	expect(await wartosci(page)).toEqual(['09:00', '12:00']);
	await pola(page).nth(1).fill('');
	await pola(page).nth(1).blur();
	expect(await wartosci(page)).toEqual(['09:00', '12:00']);
	await expect(blad(page)).toBeHidden();
	await pola(page).nth(1).fill('13:20');
	await zamknij(page).click();
	await expect(okno(page)).toBeHidden();
	expect(await posilki(page)).toEqual([{ o: o('09:00') }, { o: o('13:20') }]);
	await otworz(page);
	await pola(page).nth(0).fill('13:20');
	await page.keyboard.press('Escape');
	await expect(okno(page)).toBeHidden();
	expect(await posilki(page)).toEqual([{ o: o('13:20') }]);
});

test('✕ zaraz po zmianie godziny usuwa ten sam wiersz, choć kolejność się zmienia', async ({ page }) => {
	await podrobGranice(page, `${DZIS}T13:20:00`);
	await zasiej(page, zPosilkami(['09:00', '12:00', '13:00']));
	await page.goto('');
	await otworz(page);
	await pola(page).nth(2).fill('08:00');
	await okno(page).getByRole('button', { name: 'Usuń posiłek 13:00' }).click();
	await expect.poll(() => wartosci(page)).toEqual(['09:00', '12:00']);
	expect(await posilki(page)).toEqual([{ o: o('09:00') }, { o: o('12:00') }]);
});

test('wiersze nie przestawiają się między wciśnięciem a puszczeniem ✕: znika wskazany posiłek, żaden inny', async ({ page }) => {
	await podrobGranice(page, `${DZIS}T13:20:00`);
	await zasiej(page, zPosilkami(['09:00', '12:00', '13:00']));
	await page.goto('');
	await otworz(page);
	await page.clock.pauseAt(o('13:21'));
	await pola(page).nth(2).fill('08:00');
	await usun(page, '13:00').hover();
	await page.mouse.down();
	await page.clock.runFor(500);
	expect(await posilki(page)).toEqual([{ o: o('08:00') }, { o: o('09:00') }, { o: o('12:00') }]);
	await page.mouse.up();
	await page.clock.runFor(500);
	expect(await posilki(page)).toEqual([{ o: o('09:00') }, { o: o('12:00') }]);
	expect(await wartosci(page)).toEqual(['09:00', '12:00']);

	await pola(page).nth(1).fill('07:00');
	await usun(page, '12:00').hover();
	await page.mouse.down();
	await okno(page).getByRole('heading').hover();
	await page.mouse.up();
	await page.clock.runFor(500);
	expect(await wartosci(page)).toEqual(['09:00', '07:00']);
});

test('✕ po zmianie na zajętą godzinę zostawia wpis, który już tam był', async ({ page }) => {
	await podrobGranice(page, `${DZIS}T13:20:00`);
	await zasiej(page, zPosilkami(['09:00', '12:00', '13:00']));
	await page.goto('');
	await otworz(page);
	await pola(page).nth(2).fill('09:00');
	await usun(page, '13:00').click();
	await expect.poll(() => wartosci(page)).toEqual(['09:00', '12:00']);
	expect(await posilki(page)).toEqual([{ o: o('09:00') }, { o: o('12:00') }]);
});

test('przejście z poprawionego pola do następnego nie wyrzuca z edycji, wiersze stoją, nowy wpis dochodzi na końcu', async ({ page }) => {
	await podrobGranice(page, `${DZIS}T13:20:00`);
	await zasiej(page, zPosilkami(['09:00', '12:00', '13:00']));
	await page.goto('');
	await otworz(page);
	await pola(page).nth(2).fill('08:00');
	await pola(page).nth(0).focus();
	await minie(page, 1);
	await expect(pola(page).nth(0)).toBeFocused();
	await pola(page).nth(0).fill('10:00');
	await zjadlem(page).click();
	await expect.poll(() => wartosci(page)).toEqual(['10:00', '12:00', '08:00', '13:21']);
});

const WEJSCIA = [['palcem', (page: Page, x: number, y: number) => page.touchscreen.tap(x, y)], ['myszą', (page: Page, x: number, y: number) => page.mouse.click(x, y)]] as const;

const srodek = async (cel: Locator) => {
	const ramka = (await cel.boundingBox())!;
	return [ramka.x + ramka.width / 2, ramka.y + ramka.height / 2] as const;
};

for (const [wejscie, stuknij] of WEJSCIA) {
	test(`podwójne stuknięcie ${wejscie} w to samo miejsce nie usuwa innego posiłku: po zmianie godziny, po scaleniu i po ✕`, async ({ page }) => {
		await podrobGranice(page, `${DZIS}T13:20:00`);
		await zasiej(page, zPosilkami(['07:00', '09:00', '11:00', '12:00', '13:00']));
		await page.goto('');
		await otworz(page);

		const wPrzesuniety = await srodek(usun(page, '13:00'));
		await pola(page).nth(4).fill('08:00');
		await pola(page).nth(4).blur();
		await minie(page, 1);
		await stuknij(page, ...wPrzesuniety);
		await expect.poll(() => wartosci(page)).toEqual(['07:00', '09:00', '11:00', '12:00']);
		await stuknij(page, ...wPrzesuniety);
		await minie(page, 1);
		expect(await posilki(page)).toEqual(['07:00', '09:00', '11:00', '12:00'].map((g) => ({ o: o(g) })));

		const wScalony = await srodek(usun(page, '9:00'));
		await pola(page).nth(1).fill('07:00');
		await pola(page).nth(1).blur();
		await minie(page, 1);
		expect(await wartosci(page)).toEqual(['07:00', '11:00', '12:00']);
		await stuknij(page, ...wScalony);
		await minie(page, 1);
		expect(await posilki(page)).toEqual(['07:00', '11:00', '12:00'].map((g) => ({ o: o(g) })));

		const wUsuwany = await srodek(usun(page, '11:00'));
		await stuknij(page, ...wUsuwany);
		await expect.poll(() => wartosci(page)).toEqual(['07:00', '12:00']);
		await stuknij(page, ...wUsuwany);
		await minie(page, 1);
		expect(await posilki(page)).toEqual(['07:00', '12:00'].map((g) => ({ o: o(g) })));
	});
}

test('usunięcie ostatniego posiłku: „Dziś bez posiłku” na jego miejscu, drugie stuknięcie nic nie dodaje, nowy wpis zajmuje puste miejsce', async ({ page }) => {
	await podrobGranice(page, `${DZIS}T13:20:00`);
	await zasiej(page, zPosilkami(['09:00']));
	await page.goto('');
	await otworz(page);
	const przed = await okno(page).boundingBox();
	const wUsuwany = await srodek(usun(page, '9:00'));
	await page.touchscreen.tap(...wUsuwany);
	await expect(okno(page).getByText('Dziś bez posiłku')).toBeVisible();
	await page.touchscreen.tap(...wUsuwany);
	await minie(page, 1);
	expect(await posilki(page)).toEqual([]);
	expect(await okno(page).boundingBox()).toEqual(przed);
	await zjadlem(page).click();
	await expect.poll(() => wartosci(page)).toEqual(['13:21']);
	expect(await okno(page).boundingBox()).toEqual(przed);
});

for (const [wejscie, stuknij] of WEJSCIA) {
	test(`pierwszy błąd godziny nie przesuwa listy: ✕ innego wiersza ${wejscie} działa od razu`, async ({ page }) => {
		await podrobGranice(page, `${DZIS}T13:20:00`);
		await zasiej(page, zPosilkami(['09:00', '12:00', '13:00']));
		await page.goto('');
		await otworz(page);
		await pola(page).nth(2).fill('14:00');
		await stuknij(page, ...(await srodek(usun(page, '12:00'))));
		await expect(blad(page)).toHaveText('Ta godzina jeszcze nie minęła');
		await expect.poll(() => wartosci(page)).toEqual(['09:00', '13:00']);
		expect(await posilki(page)).toEqual([{ o: o('09:00') }, { o: o('13:00') }]);
	});
}

test('błąd godziny z przyszłości zostaje na ekranie po „Zjadłem teraz” i po ✕ w innym wierszu, a znika razem ze swoim wierszem', async ({ page }) => {
	await podrobGranice(page, `${DZIS}T13:20:00`);
	await zasiej(page, zPosilkami(['09:00', '12:00']));
	await page.goto('');
	await otworz(page);
	await pola(page).nth(0).fill('14:00');
	await zjadlem(page).click();
	await expect(blad(page)).toHaveText('Ta godzina jeszcze nie minęła');
	await expect.poll(() => wartosci(page)).toEqual(['09:00', '12:00', '13:20']);
	await pola(page).nth(0).fill('14:00');
	await usun(page, '12:00').click();
	await expect(blad(page)).toBeVisible();
	await pola(page).nth(0).fill('14:00');
	await usun(page, '9:00').click();
	await expect(blad(page)).toBeHidden();
	await expect.poll(() => wartosci(page)).toEqual(['13:20']);
});

test('okno otwarte przez północ: lista zaczyna nowy dzień, wczorajszy wpis w edycji zostaje bez zmian', async ({ page }) => {
	await podrobGranice(page, `${DZIS}T23:59:00`);
	await page.goto('');
	await otworz(page);
	await zjadlem(page).click();
	await pola(page).fill('20:00');
	await minie(page, 2);
	await expect(pola(page)).toHaveCount(0);
	await zjadlem(page).click();
	await expect(pola(page)).toHaveValue('00:01');
	await zamknij(page).click();
	expect(await posilki(page)).toEqual([{ o: o('23:59') }]);
	expect(await posilki(page, '2027-01-01')).toEqual([{ o: o('00:01', '2027-01-01') }]);
});

test('wpis w trakcie Głębokiej nie rusza etapu, zapisu pracy ani wyspy', async ({ page }) => {
	await podrobGranice(page, `${DZIS}T08:00:00`);
	await page.goto('');
	await gleboka(page);
	await minie(page, 20);
	const stan = () => page.evaluate(() => localStorage.getItem('bak.stan'));
	const wyspa = () => page.evaluate(() => ({ ...window.rytmWyspa!(), teraz: 0, blok: 0, dzien: 0 }));
	const przed = [await stan(), await wyspa()];
	await otworz(page);
	await zjadlem(page).click();
	await zamknij(page).click();
	expect([await stan(), await wyspa()]).toEqual(przed);
	await minie(page, 5);
	await expect(sumaPracy(page)).toHaveText('0:25');
	await expect(page.getByRole('timer')).toHaveText(/^25:/);
});

test('reset wymienia posiłki, czyści dzisiejsze i nie rusza wczorajszych', async ({ page }) => {
	await podrobGranice(page, `${DZIS}T13:20:00`);
	const wczoraj = zPosilkami(['19:00'], '2026-12-30');
	await zasiej(page, { wersja: 1, dni: { ...wczoraj.dni, ...zPosilkami(['09:00']).dni } });
	await page.goto('');
	let pytanie = '';
	page.once('dialog', (d) => ((pytanie = d.message()), void d.accept()));
	await zMenu(page, 'Resetuj dzień');
	expect(pytanie).toContain('posiłki');
	expect(await zapis(page)).toEqual(wczoraj);
});

test('eksport i „Przenieś dane” niosą posiłki, paczka sprzed posiłków ich nie kasuje', async ({ page }) => {
	await podrobGranice(page, `${DZIS}T13:20:00`);
	await podrobUdostepnianie(page);
	await podrobSchowek(page);
	await zasiej(page, zPosilkami(['09:00']));
	await page.goto('');
	const przed = await zapis(page);
	await zMenu(page, 'Tydzień');
	await przycisk(page, 'Eksportuj dane').click();
	await expect.poll(async () => (await udostepnione(page)).length).toBe(1);
	expect(JSON.parse((await udostepnione(page))[0].tekst).nawyki).toEqual(przed);
	await przycisk(page, 'Wróć').click();

	const przenies = page.getByRole('dialog', { name: 'Przenieś dane' });
	await zMenu(page, 'Przenieś dane');
	await expect(przenies).toContainText('czytanie, ruch i posiłki: 1 dzień');
	await przenies.getByRole('button', { name: 'Kopiuj dane' }).click();
	await expect(przenies.getByRole('status').first()).toHaveText(/^Skopiowano/);
	const kopia = (await schowek(page))!;
	const wklej = async (tekst: string, opis: string) => {
		await przenies.getByLabel('Dane z innego urządzenia').fill(tekst);
		await expect(przenies).toContainText(opis);
		await przenies.getByRole('button', { name: 'Zastąp dane na tym urządzeniu' }).click();
		await expect(przenies).toContainText('Zastąpiono');
	};
	const stan = JSON.stringify({ wersja: 2, dni: {} });
	await wklej(zakoduj({ stan, nawyki: JSON.stringify({ wersja: 1, dni: { [DZIS]: { sesje: [], silowy: true } } }) }), 'czytanie i ruch: 1 dzień, posiłki bez zmian');
	expect(await zapis(page)).toEqual({ wersja: 1, dni: { [DZIS]: { sesje: [], silowy: true, posilki: [{ o: o('09:00') }] } } });
	await wklej(zakoduj({ stan, nawyki: JSON.stringify(zPosilkami(['11:00'])), posilki: true }), 'czytanie, ruch i posiłki: 1 dzień');
	expect(await posilki(page)).toEqual([{ o: o('11:00') }]);
	await wklej(kopia, 'czytanie, ruch i posiłki: 1 dzień');
	expect(await zapis(page)).toEqual(przed);
});

test('uszkodzone posiłki: zapis jest odkładany, nie kasowany', async ({ page }) => {
	await podrobGranice(page, `${DZIS}T13:20:00`);
	const zly = JSON.stringify({ wersja: 1, dni: { [DZIS]: { sesje: [], posilki: [{ o: 'rano' }] } } });
	await page.addInitScript((zly) => localStorage.setItem('bak.nawyki', zly), zly);
	await page.goto('');
	await expect(page.locator('.minuty-czytania')).toHaveText('0/30 min');
	expect(await page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('bak.nawyki.nieczytelny.')).map(([, v]) => v))).toEqual([zly]);
});

const podpisy = (page: Page) => page.locator('.podpis-osi:not([hidden])').evaluateAll((p) => p.map((e) => ({ tekst: e.textContent!, x: e.getBoundingClientRect().left })).sort((a, b) => a.x - b.x).map((e) => e.tekst));
const kreski = (page: Page) => page.locator('.znacznik-osi[data-rodzaj="posilek"]');

test('oś: kreska i podpis o godzinie posiłku, zachęta znika po pierwszym i wraca po usunięciu, VoiceOver dostaje godziny', async ({ page }) => {
	await podrobGranice(page, '2026-12-27T08:00:00');
	await page.goto('');
	await gleboka(page);
	await minie(page, 120);
	await expect.poll(() => podpisy(page)).toEqual(['8:00', '+ 🍳', 'koniec 16:00']);
	await otworz(page);
	await zjadlem(page).click();
	await zamknij(page).click();
	await expect.poll(() => podpisy(page)).toEqual(['8:00', '🍳 10:00', 'koniec 16:00']);
	const tor = (await page.locator('.tor-dnia').boundingBox())!;
	const kreska = (await kreski(page).boundingBox())!;
	expect(Math.abs(kreska.x + kreska.width / 2 - (tor.x + tor.width / 4))).toBeLessThanOrEqual(1.5);
	await expect(page.getByRole('img', { name: /^Oś dnia .*posiłki 10:00$/ })).toBeVisible();
	await otworz(page);
	await usun(page, '10:00').click();
	await zamknij(page).click();
	await expect.poll(() => podpisy(page)).toEqual(['8:00', '+ 🍳', 'koniec 16:00']);
	await expect(kreski(page)).toHaveCount(0);
});

test('oś: posiłek przed startem i po końcu to sam podpis w kolejności czasu, oś się nie wydłuża', async ({ page }) => {
	await podrobGranice(page, '2026-12-27T08:00:00');
	await zasiej(page, zPosilkami(['06:40'], '2026-12-27'));
	await page.goto('');
	await gleboka(page);
	await minie(page, 9 * 60);
	await otworz(page);
	await zjadlem(page).click();
	await zamknij(page).click();
	await expect.poll(() => podpisy(page)).toEqual(['🍳 6:40', '8:00', '✓ 16:00', '🍳 17:00']);
	await expect(kreski(page)).toHaveCount(0);
});

for (const [godzina, od, koniec] of [['07:00', '8:40', '16:40'], ['14:00', '14:01', '20:00'], ['21:00', '21:01', '5:01']] as const) {
	test(`dzień bez pracy o ${godzina}: posiłek zapisuje się i stoi przed osią`, async ({ page }) => {
		await podrobGranice(page, `2026-12-27T${godzina}:00`);
		await page.goto('');
		await otworz(page);
		await zjadlem(page).click();
		await zamknij(page).click();
		await minie(page, 1);
		await expect.poll(() => podpisy(page)).toEqual([`🍳 ${godzina.replace(/^0/, '')}`, od, `koniec ${koniec}`]);
	});
}

const CZTERY_EKRANY = [[393, 852, 17, PASKI_IPHONE_15], [393, 852, 20, PASKI_IPHONE_15], [375, 667, 17, PASKI_IPHONE_SE], [375, 667, 20, PASKI_IPHONE_SE]] as const;
for (const [szerokosc, wysokosc, czcionka, paski] of CZTERY_EKRANY)
	for (const [dzien, trening] of [[DZIS, true], ['2026-12-27', false]] as const) {
		test(`oś z 0, 1, 2 i 5 posiłkami na ${szerokosc} × ${wysokosc}, czcionka ${czcionka}, ${trening ? 'z 🏃' : 'bez 🏃'}: podpisy osobno, najnowsze zostają, karta tej samej wysokości`, async ({ page }) => {
			await page.setViewportSize({ width: szerokosc, height: wysokosc });
			await podrobGranice(page, `${dzien}T10:00:00`, { bloki: false });
			await page.goto('');
			await gleboka(page);
			await minie(page, 7 * 60);
			const wysokosci = new Set<number>();
			for (const godziny of [[], ['12:50'], ['11:00', '12:50'], ['06:40', '10:05', '11:00', '12:50', '16:58']]) {
				await page.evaluate((tekst) => localStorage.setItem('bak.nawyki', tekst), JSON.stringify(zPosilkami(godziny, dzien)));
				await page.reload();
				await page.addStyleTag({ content: `html { font-size: ${czcionka}px; }` });
				await udajPaskiTelefonu(page, paski);
				await page.clock.runFor(500);
				const pomiar = await page.evaluate(() => {
					const ramka = (selektor: string) => document.querySelector(selektor)!.getBoundingClientRect();
					const przycisk = ramka('.otworz-posilki');
					return {
						karta: ramka('.bak').height,
						przewija: document.documentElement.scrollHeight - innerHeight,
						os: { left: ramka('.podpisy-osi').left, right: ramka('.podpisy-osi').right },
						podpisy: [...document.querySelectorAll<HTMLElement>('.podpis-osi:not([hidden])')].map((e) => ({ rodzaj: e.dataset.rodzaj!, tekst: e.textContent!, left: e.getBoundingClientRect().left, right: e.getBoundingClientRect().right })).sort((a, b) => a.left - b.left),
						przycisk: { wysokosc: przycisk.height, odBlokow: ramka('.bloki-dnia > summary').top - przycisk.bottom, zakrywaOs: przycisk.top <= ramka('.tor-dnia').top }
					};
				});
				const opis = `${godziny.length}: ${pomiar.podpisy.map((p) => p.tekst).join(' | ')}`;
				wysokosci.add(pomiar.karta);
				expect(pomiar.przewija, opis).toBeLessThanOrEqual(0);
				expect(pomiar.podpisy[0].left, opis).toBeGreaterThanOrEqual(pomiar.os.left - 0.5);
				expect(pomiar.podpisy.at(-1)!.right, opis).toBeLessThanOrEqual(pomiar.os.right + 0.5);
				for (let i = 1; i < pomiar.podpisy.length; i++) expect(pomiar.podpisy[i].left - pomiar.podpisy[i - 1].right, opis).toBeGreaterThanOrEqual(6);
				const widoczne = pomiar.podpisy.filter((p) => p.rodzaj === 'posilek').map((p) => p.tekst.replace('🍳 ', '').padStart(5, '0'));
				expect(widoczne, opis).toEqual(widoczne.length ? godziny.slice(-widoczne.length) : []);
				expect(widoczne.length, opis).toBeGreaterThanOrEqual(Math.min(1, godziny.length));
				expect(pomiar.podpisy.filter((p) => p.rodzaj !== 'posilek' && p.rodzaj !== 'zacheta'), opis).toHaveLength(trening ? 3 : 2);
				await expect(kreski(page)).toHaveCount(godziny.filter((g) => g > '10:00').length);
				expect(pomiar.przycisk.wysokosc, opis).toBeGreaterThanOrEqual(44);
				expect(pomiar.przycisk.odBlokow, opis).toBeGreaterThanOrEqual(0);
				expect(pomiar.przycisk.zakrywaOs, opis).toBe(true);
			}
			expect([...wysokosci]).toHaveLength(1);
			await otworz(page);
			await expect(pola(page)).toHaveCount(5);
			const ramka = (await okno(page).boundingBox())!;
			expect(ramka.y).toBeGreaterThanOrEqual(0);
			expect(ramka.y + ramka.height).toBeLessThanOrEqual(wysokosc);
			await expect(zjadlem(page)).toBeInViewport({ ratio: 1 });
			await expect(zamknij(page)).toBeInViewport({ ratio: 1 });
			for (const cel of await okno(page).locator('button, input').all()) expect((await cel.boundingBox())!.height).toBeGreaterThanOrEqual(44);
		});
	}

test('kafelek „Posiłek” zapisuje raz na ciąg przerw: przeżywa przeładowanie i zmianę długości, odznaczenie usuwa tylko jego wpis', async ({ page }) => {
	await podrobGranice(page, '2026-12-27T13:00:00');
	await page.goto('');
	const kafelek = (nazwa: string) => page.getByRole('group', { name: 'Co robię w przerwie' }).getByRole('button', { name: nazwa, exact: true });
	const niedziela = () => posilki(page, '2026-12-27');
	const oNiedzieli = (hhmm: string) => o(hhmm, '2026-12-27');
	await etap(page, 'Przerwa', 10);
	await minie(page, 5);
	await kafelek('Obiad / posiłek').click();
	expect(await niedziela()).toEqual([{ o: oNiedzieli('13:05'), kafelek: true }]);
	await expect.poll(() => podpisy(page)).toContain('🍳 13:05');
	await minie(page, 2);
	await etap(page, 'Przerwa', 20);
	await page.reload();
	await expect(kafelek('Obiad / posiłek')).toHaveAttribute('aria-pressed', 'true');
	await kafelek('Zmywarka').click();
	await kafelek('Obiad / posiłek').click();
	expect(await niedziela()).toEqual([{ o: oNiedzieli('13:05'), kafelek: true }]);
	await kafelek('Obiad / posiłek').click();
	expect(await niedziela()).toEqual([]);

	await otworz(page);
	await zjadlem(page).click();
	await zamknij(page).click();
	await minie(page, 1);
	await kafelek('Obiad / posiłek').click();
	await kafelek('Obiad / posiłek').click();
	expect(await niedziela()).toEqual([{ o: oNiedzieli('13:07') }]);

	await gleboka(page);
	await minie(page, 30);
	await etap(page, 'Przerwa', 10);
	await kafelek('Obiad / posiłek').click();
	expect((await niedziela()).map((p) => p.o)).toEqual([oNiedzieli('13:07'), oNiedzieli('13:38')]);
	await otworz(page);
	await pola(page).nth(1).fill('13:30');
	await zamknij(page).click();
	await kafelek('Obiad / posiłek').click();
	await expect(kafelek('Obiad / posiłek')).toHaveAttribute('aria-pressed', 'false');
	expect(await niedziela()).toEqual([{ o: oNiedzieli('13:07') }, { o: oNiedzieli('13:30'), stuknietyO: oNiedzieli('13:38') }]);
});
