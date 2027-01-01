import { expect, test } from '@playwright/test';
import { etap, minie, nagranie, podrobGranice, przycisk, zMenu } from './podrobki';

test('Głęboka bez celu: start od razu, bez karty kroku, pola i „Domknięte”; stary zapis z celem wczytuje się bez śladu celu', async ({ page }) => {
	const ms = (g: string) => new Date(`2026-11-30T${g}:00+01:00`).getTime();
	const stary = JSON.stringify({
		wersja: 2,
		dni: { '2026-11-30': { odcinki: [{ rodzaj: 'praca', minuty: 0, start: ms('08:00'), koniec: ms('08:30') }], dolewki: 0, kroki: [{ start: ms('07:00'), cel: 'Stary cel', koniec: ms('07:30'), domkniety: true }] } },
		krok: { start: ms('08:00'), cel: 'PR z migracją', notatka: 'zostały testy' },
		ostatni: { rodzaj: 'praca', minuty: 0 }
	});
	await podrobGranice(page, '2026-11-30T09:00:00');
	await page.addInitScript((zapis) => {
		if (!sessionStorage.getItem('zasiane')) localStorage.setItem('bak.stan', zapis);
		sessionStorage.setItem('zasiane', '1');
	}, stary);
	await page.goto('');
	await expect(page.locator('.podsumowanie')).toHaveAccessibleName('Dziś: głęboka 0:30');
	await expect(przycisk(page, 'Praca')).toHaveAccessibleDescription('≤ 75 min');
	await przycisk(page, 'Praca').click();
	await expect(page.locator('.nazwa')).toHaveText('Głęboka');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await minie(page, 1);
	await expect(page.getByText(/dowiezion|Stary cel|PR z migracją|zostały testy/)).toHaveCount(0);
	await expect(page.getByRole('textbox')).toHaveCount(0);
	await expect(page.getByRole('button', { name: /Domknięte|Przerwij/ })).toHaveCount(0);
	await expect(page.locator('.podpowiedzi')).toBeHidden();
	await expect(page.getByRole('status')).toHaveText('');
	const stan = await page.evaluate(() => JSON.parse(localStorage.getItem('bak.stan')!));
	expect(stan.krok).toBeUndefined();
	expect(stan.dni['2026-11-30'].kroki.map((k: { cel: string; domkniety: boolean }) => [k.cel, k.domkniety])).toEqual([['Stary cel', true], ['PR z migracją', false]]);
});

test('zapis wersji 1 działa po aktualizacji: praca to głęboka, pierwszy zapis podnosi wersję', async ({ page }) => {
	const ms = (g: string) => new Date(`2026-11-30T${g}:00+01:00`).getTime();
	const v1 = JSON.stringify({ wersja: 1, dni: { '2026-11-30': { odcinki: [{ rodzaj: 'praca', minuty: 30, start: ms('08:00'), koniec: ms('08:45') }], dolewki: 0 } }, ostatni: { rodzaj: 'praca', minuty: 30 } });
	await podrobGranice(page, '2026-11-30T09:00:00');
	await page.addInitScript((zapis) => {
		if (!sessionStorage.getItem('zasiane')) localStorage.setItem('bak.stan', zapis);
		sessionStorage.setItem('zasiane', '1');
	}, v1);
	await page.goto('');
	await expect(page.locator('[data-suma="praca"]')).toHaveText('0:45');
	await expect(przycisk(page, 'Przerwa')).toHaveAccessibleDescription(/^10/);
	await etap(page, 'Praca', 30);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bak.stan')!).wersja)).toBe(2);
});

test('odpoczynek: długość z ostatniej pracy, propozycja z menu, „Inna”, ✓ z ruchem liczy „Ruch”; mało przerw', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Praca', 30);
	await minie(page, 70);
	await expect(page.locator('.uwaga-przerw')).toHaveText('(mało)');
	await expect(przycisk(page, 'Przerwa')).toHaveAccessibleDescription('15 bez ekranu');
	await przycisk(page, 'Przerwa').click();
	await expect(page.locator('.nazwa')).toHaveText('Odpoczynek 15');
	const propozycja = page.locator('.tresc-propozycji');
	await expect(page.locator('.zasada')).toHaveText('Przerwa bez ekranu');
	await expect(propozycja).toHaveText(/^(Spacer z Mrówką dookoła bloku\u00a0·\u00a0ruch|Szybkie zadanie domowe|Krótka seria ćwiczeń\u00a0·\u00a0ruch)$/);
	const pierwsza = await propozycja.textContent();
	await przycisk(page, 'Inna').click();
	await expect(propozycja).not.toHaveText(pierwsza!);
	await page.reload();
	const poPrzeladowaniu = await propozycja.textContent();
	await page.reload();
	await expect(propozycja).toHaveText(poPrzeladowaniu!);
	while (!(await propozycja.textContent())!.endsWith('ruch')) await przycisk(page, 'Inna').click();
	await przycisk(page, 'Zrobione').click();
	await expect(przycisk(page, 'Zrobione')).toHaveAttribute('aria-pressed', 'true');
	await minie(page, 15);
	await expect(page.locator('[data-ruch]')).toHaveText('1×');
	await expect(page.locator('.uwaga-przerw')).toHaveText('');
	await expect(page.locator('.podsumowanie')).toHaveAccessibleName('Dziś: głęboka 1:10 · odpocz. 0:15 · ruch 1×');
});

test('dzień treningowy: rytuał krok po kroku, w oknie ruchu trzy wersje treningu, wybrana liczy się jako ruch', async ({ page }) => {
	await podrobGranice(page, '2026-12-01T12:30:00');
	await page.goto('');
	const karta = page.getByRole('region', { name: 'Rytuał treningu' });
	await expect(karta).toBeHidden();
	await minie(page, 6);
	await expect(karta).toBeHidden();
	await minie(page, 4);
	await expect(karta).toBeVisible();
	await expect(karta).toContainText('12:40 · 1/6');
	await expect(karta).toContainText('Domknij krok');
	expect((await nagranie(page)).sygnaly).toEqual(['przypomnienie']);
	await expect(page.getByRole('status')).toHaveText('');
	await przycisk(page, 'Dalej ✓').click();
	await expect(karta).toBeHidden();
	await minie(page, 11);
	await expect(karta).toContainText('Przejście');
	await przycisk(page, 'Dalej ✓').click();
	await minie(page, 10);
	await etap(page, 'Przerwa', 'Freestyle');
	await expect(page.locator('.nazwa-treningu')).toHaveText('Trening: siłowe · wybierz wersję');
	await expect(page.locator('.podpis-wersji')).toHaveText(['30 min', '3 serie', '3 przekąski']);
	await expect(page.locator('.propozycja')).toBeHidden();
	await przycisk(page, 'Pół gwizdka: 3 serie').click();
	await expect(page.locator('.nazwa-treningu')).toHaveText('siłowe · pół gwizdka');
	await expect(page.locator('[data-ruch]')).toHaveText('1×');
	await zMenu(page, 'Trening dziś: siłowe');
	await expect(page.getByRole('menuitem', { name: 'Trening dziś: bez treningu' })).toBeVisible();
});

test('karta rytuału z nieodhaczonym krokiem znika 15 min po oknie ruchu, także po przeładowaniu; na jej miejscu „Trening i obiad”, potem „Domknij dzień”', async ({ page }) => {
	await podrobGranice(page, '2026-12-01T12:30:00');
	await page.goto('');
	const karta = page.getByRole('region', { name: 'Rytuał treningu' });
	const kartaPolowy = page.getByRole('region', { name: 'Przerwa po pierwszej połowie' });
	const domknijDzien = page.locator('.domknij-dzien');
	await etap(page, 'Praca', 25);
	await minie(page, 10);
	await przycisk(page, 'Dalej ✓').click();
	await przycisk(page, 'Stop').click();
	await expect(karta).toBeHidden();
	await expect(domknijDzien).toBeVisible();
	await minie(page, 11);
	await expect(karta).toBeVisible();
	await expect(domknijDzien).toBeHidden();
	await minie(page, 83);
	await expect(karta).toContainText('12:50 · 2/6');
	await expect(kartaPolowy).toBeHidden();
	await expect(domknijDzien).toBeHidden();
	await minie(page, 1);
	await expect(karta).toBeHidden();
	await expect(kartaPolowy).toContainText('Trening i obiad · do 14:30');
	await expect(domknijDzien).toBeHidden();
	await page.reload();
	await expect(kartaPolowy).toBeVisible();
	await expect(karta).toBeHidden();
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bak.rytual')!))).toEqual({ dzien: '2026-12-01', id: ['rytual-0'] });
	await minie(page, 15);
	await expect(kartaPolowy).toBeHidden();
	await expect(karta).toBeHidden();
	await expect(domknijDzien).toBeVisible();
});

test('domknięcie dnia: podsumowanie i zmęczenie, bez progów kroków i pola „start jutro”; Stop po 16:30 otwiera ekran', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T16:00:00');
	await page.goto('');
	await etap(page, 'Praca', 25);
	await minie(page, 35);
	await przycisk(page, 'Stop').click();
	await expect(page.getByRole('heading', { name: 'Domknięcie dnia' })).toBeVisible();
	await expect(page.locator('.podsumowanie-dnia')).toHaveText('głęboka 0:35');
	await expect(page.locator('.reszta-dnia')).toBeHidden();
	await expect(page.locator('#domkniecie').getByRole('textbox')).toHaveCount(0);
	await expect(page.locator('#domkniecie')).not.toContainText(/krok|przestrzelony|zaliczony/);
	await przycisk(page, '3').click();
	await przycisk(page, 'Gotowe').click();
	await expect(page.locator('.domknij-dzien')).toBeHidden();
	await zMenu(page, 'Tydzień');
	await expect(page.getByRole('list', { name: 'Tydzień w liczbach' }).getByRole('listitem').first()).toHaveText('Pn głęboka 0:35 zmęczenie 3/5');
});

test('ustawienia: godziny i rytuał zapisują się, menu przerw można dopisać', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await zMenu(page, 'Ustawienia');
	await page.locator('[data-ustawienie="domkniecie"]').fill('17:15');
	await page.getByRole('combobox').nth(0).selectOption('bieg');
	await przycisk(page, '+ Dodaj (5 min)').click();
	await page.keyboard.type('Herbata bez telefonu');
	await page.reload();
	await zMenu(page, 'Ustawienia');
	await expect(page.locator('[data-ustawienie="domkniecie"]')).toHaveValue('17:15');
	await expect(page.locator('.grupa-menu[data-zakres="krotka"] textarea').last()).toHaveValue('Herbata bez telefonu');
	await przycisk(page, 'Wróć').last().click();
	await przycisk(page, 'Menu').click();
	await expect(page.getByRole('menuitem', { name: 'Trening dziś: bieg' })).toBeVisible();
});

test('ustawienia: zmiana godziny i nazwy kroku rytuału nie rusza menu przerw', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await zMenu(page, 'Ustawienia');
	const menuPrzerw = page.getByRole('textbox', { name: /^Pozycja/ });
	const nazwy = () => menuPrzerw.evaluateAll((pola) => pola.map((p) => (p as HTMLTextAreaElement).value));
	const przed = await nazwy();
	await page.getByLabel('Godzina kroku 1', { exact: true }).fill('12:35');
	const krok2 = page.getByRole('textbox', { name: 'Krok 2', exact: true });
	await krok2.fill('Szatnia');
	await krok2.press('Enter');
	await page.reload();
	await zMenu(page, 'Ustawienia');
	await expect(page.getByLabel('Godzina kroku 1', { exact: true })).toHaveValue('12:35');
	await expect(krok2).toHaveValue('Szatnia');
	expect(await nazwy()).toEqual(przed);
});

test('ustawienia: zmiana nazwy i „ruch” w menu przerw nie rusza rytuału', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await zMenu(page, 'Ustawienia');
	const kroki = page.locator('.kroki-rytualu :is(input, textarea)');
	const wartosci = () => kroki.evaluateAll((pola) => pola.map((p) => (p as HTMLInputElement | HTMLTextAreaElement).value));
	const przed = await wartosci();
	expect(przed).toHaveLength(12);
	const druga = page.locator('.grupy-menu li[data-indeks="1"]');
	await druga.getByRole('textbox').fill('Herbata przy oknie');
	await druga.getByRole('textbox').press('Enter');
	await druga.getByRole('checkbox').check();
	expect(await wartosci()).toEqual(przed);
	await page.getByLabel('Godzina kroku 1', { exact: true }).fill('12:35');
	await page.reload();
	await zMenu(page, 'Ustawienia');
	expect(await wartosci()).toEqual(['12:35', ...przed.slice(1)]);
	await expect(druga.getByRole('textbox')).toHaveValue('Herbata przy oknie');
	await expect(druga.getByRole('checkbox')).toBeChecked();
});

const WYSOKOSCI = [
	{ width: 393, height: 852, miejsce: '.podpis-przycisku' },
	{ width: 393, height: 701, miejsce: '.podpis-przycisku' },
	{ width: 393, height: 700, miejsce: '.zasada' },
	{ width: 375, height: 667, miejsce: '.zasada' },
	{ width: 375, height: 480, miejsce: '.zasada' }
];

for (const { width, height, miejsce } of WYSOKOSCI) {
	test(`${width} × ${height}: „bez ekranu” widać w Odpoczynku dokładnie raz, także po czasie i we Freestyle`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await podrobGranice(page, '2026-11-30T08:00:00', { bloki: false });
		await page.addInitScript(() => localStorage.setItem('bak.przerwy.menu', JSON.stringify(['krotka', 'srednia', 'dluga'].flatMap((zakres) => [{ nazwa: `Woda ${zakres}`, zakres, ruch: false }, { nazwa: `Spacer z psem dookoła osiedla ${zakres}`, zakres, ruch: true }]))));
		await page.goto('');
		const napisy = page.locator('#glowny').getByText(/bez ekranu/).filter({ visible: true });
		const raz = async (stan: string) => {
			await expect(napisy, stan).toHaveCount(1);
			await expect(page.locator(miejsce).filter({ hasText: 'bez ekranu' }), stan).toBeVisible();
			await expect(przycisk(page, 'Przerwa'), stan).toHaveAccessibleDescription(/ bez ekranu$/);
		};
		await etap(page, 'Przerwa', 5);
		await raz('krótka');
		await minie(page, 7);
		await expect(page.locator('#glowny')).toHaveAttribute('data-po-czasie', 'true');
		await raz('po czasie');
		await przycisk(page, 'Wyłącz miganie').click();
		await raz('po czasie, bez migania');
		await etap(page, 'Przerwa', 20);
		await raz('długa');
		await etap(page, 'Przerwa', 'Freestyle');
		await raz('Freestyle');
		await minie(page, 12);
		await raz('Freestyle po przypomnieniu');
		if (miejsce === '.zasada') return;
		const miejsca = () => page.evaluate(() => ['.etap', '.propozycja', '.aktywnosci'].map((s) => document.querySelector(s)!.getBoundingClientRect().top));
		const przed = await miejsca();
		await przycisk(page, 'Inna').click();
		expect(await miejsca()).toEqual(przed);
	});
}
