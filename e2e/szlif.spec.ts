import { expect, test, type Locator, type Page } from '@playwright/test';
import { etap, gleboka, minie, PASKI_IPHONE_SE, pasek, podrobGranice, przycisk, udajPaskiTelefonu, zMenu } from './podrobki';

const MALY_TELEFON = { width: 375, height: 667 };

const odstepNapisu = (przycisk: Locator) =>
	przycisk.evaluate((p) => {
		const ramka = p.getBoundingClientRect();
		const zakres = document.createRange();
		const boki = [...p.children].flatMap((e) => {
			zakres.selectNodeContents(e);
			const { left, right } = zakres.getBoundingClientRect();
			return [left - ramka.left, ramka.right - right];
		});
		return Math.min(...boki);
	});

async function zapiszTydzien(page: Page) {
	await page.addInitScript(() => {
		const o = (godzina: string) => new Date(`2026-12-01T${godzina}:00+01:00`).getTime();
		const odcinki = [{ rodzaj: 'praca', minuty: 0, start: o('08:40'), koniec: o('12:40') }];
		localStorage.setItem('bak.stan', JSON.stringify({ wersja: 2, dni: { '2026-12-01': { odcinki, dolewki: 0, oknoRuchu: 'pol', zmeczenie: 4 } } }));
		localStorage.setItem('bak.nawyki', JSON.stringify({ wersja: 1, dni: { '2026-12-01': { sesje: [{ rodzaj: 'czytanie', start: o('07:00'), koniec: o('07:12') }], silowy: true } } }));
	});
}

test('okna otwierają się z fokusem na tytule, bez obwódki na pierwszym przycisku', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T09:00:00');
	await page.goto('');
	const sprawdz = async (nazwa: string, zamknij: string) => {
		const tytul = page.getByRole('dialog', { name: nazwa }).getByRole('heading', { name: nazwa });
		await expect(tytul).toBeFocused();
		await expect(tytul).toHaveCSS('outline-style', 'none');
		await page.getByRole('dialog', { name: nazwa }).getByRole('button', { name: zamknij, exact: true }).click();
	};
	await przycisk(page, 'Co robią przyciski').click();
	await sprawdz('Dwa rodzaje czasu', 'Rozumiem');
	await przycisk(page, 'Ruch').click();
	await sprawdz('Czytanie i ruch', 'Zamknij');
	await zMenu(page, 'Przenieś dane');
	await sprawdz('Przenieś dane', 'Zamknij');
	await zMenu(page, 'Popraw czas bloku');
	await sprawdz('Popraw czas bloku', 'Anuluj');
	await gleboka(page);
	await minie(page, 10);
	await pasek(page, 1).click();
	await sprawdz('Blok 1', 'Szczegóły');
	await sprawdz('Blok 1', 'Zamknij');
});

test('Tydzień na 375 × 667: sumy i początek listy dni bez przewijania, żaden wpis nie łamie się w środku', async ({ page }) => {
	await page.setViewportSize(MALY_TELEFON);
	await podrobGranice(page, '2026-12-01T17:00:00');
	await zapiszTydzien(page);
	await page.goto('');
	await udajPaskiTelefonu(page, PASKI_IPHONE_SE);
	await zMenu(page, 'Tydzień');
	const wiersze = page.getByRole('list', { name: 'Tydzień w liczbach' }).getByRole('listitem');
	await expect(wiersze.nth(1)).toHaveText('Wt głęboka 4:00 ruch 1× czytanie 12/30 min siłowy ✓ zmęczenie 4/5');
	for (const e of [page.locator('.suma'), ...(await page.locator('.suma-nawykow').all()), wiersze.nth(1)]) await expect(e).toBeInViewport({ ratio: 1 });
	const linieWpisow = await wiersze.nth(1).locator('.wpisy-dnia > span').evaluateAll((wpisy) =>
		wpisy.map((w) => {
			const zakres = document.createRange();
			zakres.selectNodeContents(w);
			return zakres.getClientRects().length;
		})
	);
	expect(linieWpisow).toEqual([1, 1, 1, 1, 1]);
});

test('375 × 667: najdłuższe napisy kafelków i wersji treningu mają luz do ramki', async ({ page }) => {
	await page.setViewportSize(MALY_TELEFON);
	await podrobGranice(page, '2026-12-01T13:05:00', { bloki: false });
	await page.goto('');
	await etap(page, 'Przerwa', 'Freestyle');
	expect(await odstepNapisu(przycisk(page, 'Pół gwizdka: 3 serie'))).toBeGreaterThanOrEqual(8);
	await przycisk(page, 'Pół gwizdka: 3 serie').click();
	for (const nazwa of ['Zmywarka', 'Prysznic', 'Toaleta']) expect(await odstepNapisu(przycisk(page, nazwa)), nazwa).toBeGreaterThanOrEqual(4);
});

test('375 × 667: zwinięte „Bloki” dają się trafić na wysokości ≥ 44 px, także tuż pod kartą dnia', async ({ page }) => {
	await page.setViewportSize(MALY_TELEFON);
	await podrobGranice(page, '2026-11-30T09:00:00', { bloki: false });
	await page.goto('');
	const trafialne = await page.locator('.bloki-dnia > summary').evaluate((s) => {
		const { left, width, top } = s.getBoundingClientRect();
		return Array.from({ length: 70 }, (_, y) => document.elementFromPoint(left + width / 4, top - 10 + y)).filter((e) => e && s.contains(e)).length;
	});
	expect(trafialne).toBeGreaterThanOrEqual(44);
});

const brzegi = (e: Locator) =>
	e.evaluate((x) => {
		const { left, right } = x.getBoundingClientRect();
		return [Math.round(left), Math.round(right)];
	});

for (const ekran of [{ width: 393, height: 852 }, MALY_TELEFON]) {
	test(`${ekran.width} × ${ekran.height}: każde okno równo z kartą dnia, przyciski i pola w nim od brzegu do brzegu jednej kolumny`, async ({ page }) => {
		await page.setViewportSize(ekran);
		await podrobGranice(page, '2026-11-30T09:00:00');
		await page.goto('');
		const karta = await brzegi(page.locator('.bak'));
		const sprawdz = async (nazwa: string, zamknij: string) => {
			const okno = page.getByRole('dialog', { name: nazwa });
			expect(await brzegi(okno), nazwa).toEqual(karta);
			const kolumna = await okno.locator('button:visible, select:visible, input:visible, textarea:visible, .wiersz-nawyku').evaluateAll((elementy) => {
				const ramki = elementy.map((e) => e.getBoundingClientRect());
				return [Math.min(...ramki.map((r) => r.left)), Math.max(...ramki.map((r) => r.right))].map(Math.round);
			});
			const [lewy, prawy] = await brzegi(okno.getByRole('heading', { name: nazwa }));
			expect(kolumna, nazwa).toEqual([lewy, prawy]);
			const zamykajacy = okno.getByRole('button', { name: zamknij, exact: true });
			expect((await brzegi(zamykajacy))[0], `${nazwa}: ${zamknij}`).toBe(lewy);
			await zamykajacy.click();
		};
		await przycisk(page, 'Co robią przyciski').click();
		await sprawdz('Dwa rodzaje czasu', 'Rozumiem');
		await przycisk(page, 'Ruch').click();
		await page.getByText('Popraw dzisiejsze minuty').click();
		await sprawdz('Czytanie i ruch', 'Zamknij');
		await przycisk(page, 'Posiłki dziś').click();
		await przycisk(page, '🍳 Zjadłem teraz').click();
		await sprawdz('Posiłki dziś', 'Zamknij');
		await zMenu(page, 'Przenieś dane');
		await sprawdz('Przenieś dane', 'Zamknij');
		await zMenu(page, 'Popraw czas bloku');
		await sprawdz('Popraw czas bloku', 'Anuluj');
		await gleboka(page);
		await minie(page, 10);
		await pasek(page, 1).click();
		await sprawdz('Blok 1', 'Szczegóły');
		await sprawdz('Blok 1', 'Zamknij');
	});
}

test('Ustawienia na 375 × 667: godziny i treningi w tych samych dwóch kolumnach', async ({ page }) => {
	await page.setViewportSize(MALY_TELEFON);
	await podrobGranice(page, '2026-11-30T09:00:00');
	await page.goto('');
	await zMenu(page, 'Ustawienia');
	const pola = page.locator('#ustawienia :is(.wiersz-godzin input, .treningi select)');
	await expect(pola).toHaveCount(13);
	const kolumny = await pola.evaluateAll((elementy) => elementy.map((e) => [e.getBoundingClientRect().left, e.getBoundingClientRect().right].map(Math.round).join('–')));
	expect(new Set(kolumny).size).toBe(2);
	const przypomnienia = page.locator('.wiersz-godzin', { has: page.locator('[data-ustawienie="przygotowanie"]') }).locator('input');
	const gory = await przypomnienia.evaluateAll((elementy) => elementy.map((e) => Math.round(e.getBoundingClientRect().top)));
	expect(gory[0]).toBe(gory[1]);
});

for (const ekran of [{ width: 393, height: 852 }, MALY_TELEFON]) {
	test(`${ekran.width} × ${ekran.height}: nazwa kroku rytuału pod godziną i ✕, na całą szerokość i w całości`, async ({ page }) => {
		await page.setViewportSize(ekran);
		await podrobGranice(page, '2026-11-30T09:00:00');
		await page.goto('');
		await zMenu(page, 'Ustawienia');
		const kroki = page.locator('.kroki-rytualu li');
		await expect(kroki).toHaveCount(6);
		const listaBrzegi = await brzegi(page.locator('.kroki-rytualu'));
		let dolPoprzedniego = -Infinity;
		const sprawdzKrok = async (numer: number) => {
			const nazwa = page.getByRole('textbox', { name: `Krok ${numer}`, exact: true });
			expect(await brzegi(nazwa), `krok ${numer}`).toEqual(listaBrzegi);
			const { brakWszerz, brakWzdluz } = await nazwa.evaluate((p) => ({ brakWszerz: p.scrollWidth - p.clientWidth, brakWzdluz: p.scrollHeight - p.clientHeight }));
			expect([brakWszerz, brakWzdluz], `krok ${numer}`).toEqual([0, 0]);
			const godzina = (await page.getByLabel(`Godzina kroku ${numer}`, { exact: true }).boundingBox())!;
			const usun = (await przycisk(page, `Usuń krok ${numer}`).boundingBox())!;
			const pole = (await nazwa.boundingBox())!;
			expect(Math.round(godzina.x), `krok ${numer}: godzina`).toBe(listaBrzegi[0]);
			expect(Math.round(usun.x + usun.width), `krok ${numer}: ✕`).toBe(listaBrzegi[1]);
			expect(pole.y).toBeGreaterThanOrEqual(Math.max(godzina.y + godzina.height, usun.y + usun.height));
			const wKroku = pole.y - (godzina.y + godzina.height);
			expect(godzina.y - dolPoprzedniego, `krok ${numer} od poprzedniego`).toBeGreaterThanOrEqual(2 * wKroku);
			dolPoprzedniego = pole.y + pole.height;
		};
		for (let numer = 1; numer <= 6; numer++) await sprawdzKrok(numer);

		const ostatni = page.getByRole('textbox', { name: 'Krok 6', exact: true });
		dolPoprzedniego = -Infinity;
		await ostatni.fill('Obiad\nbez ekranu, '.repeat(8).slice(0, 140));
		await sprawdzKrok(6);
		await ostatni.press('Enter');
		await expect(ostatni).not.toBeFocused();
		const zapisany = await page.evaluate(() => JSON.parse(localStorage.getItem('bak.ustawienia')!).rytual[5].tekst);
		expect(zapisany).toBe(await ostatni.inputValue());
		expect(zapisany).not.toContain('\n');
	});
}

for (const ekran of [{ width: 393, height: 852 }, MALY_TELEFON]) {
	for (const czcionka of [17, 20]) {
		test(`${ekran.width} × ${ekran.height}, czcionka ${czcionka} px: nazwy w menu przerw widać w całości, pole rośnie przy pisaniu, zapis bez nowych linii`, async ({ page }) => {
			await page.setViewportSize(ekran);
			await podrobGranice(page, '2026-11-30T09:00:00');
			await page.goto('');
			const ustawCzcionke = () => page.addStyleTag({ content: `html { font-size: ${czcionka}px; }` });
			await ustawCzcionke();
			await zMenu(page, 'Ustawienia');
			const pozycje = page.locator('.grupy-menu li');
			await expect(pozycje).toHaveCount(12);
			const [, prawyBrzeg] = await brzegi(page.locator('.grupy-menu'));
			const sprawdzPozycje = async (pozycja: Locator) => {
				const nazwa = pozycja.getByRole('textbox');
				const tekst = await nazwa.inputValue();
				const braki = await nazwa.evaluate((p) => [p.scrollWidth - p.clientWidth, p.scrollHeight - p.clientHeight]);
				expect(braki, tekst).toEqual([0, 0]);
				const pole = (await nazwa.boundingBox())!;
				const ruch = (await pozycja.locator('label').boundingBox())!;
				const usun = (await pozycja.getByRole('button').boundingBox())!;
				expect(ruch.x, tekst).toBeGreaterThanOrEqual(pole.x + pole.width);
				expect(usun.x, tekst).toBeGreaterThanOrEqual(ruch.x + ruch.width);
				expect(Math.round(usun.x + usun.width), tekst).toBe(prawyBrzeg);
				expect(Math.min(pole.height, ruch.height, usun.width, usun.height), tekst).toBeGreaterThanOrEqual(44);
				return pole.height;
			};
			for (const pozycja of await pozycje.all()) await sprawdzPozycje(pozycja);

			await przycisk(page, '+ Dodaj (5 min)').click();
			const nowa = page.locator('.grupa-menu[data-zakres="krotka"] li').last();
			const nazwa = nowa.getByRole('textbox');
			await expect(nazwa).toBeFocused();
			const pusta = await sprawdzPozycje(nowa);
			await page.keyboard.type('Herbata przy oknie, potem rozciąganie pleców');
			const poPisaniu = await sprawdzPozycje(nowa);
			expect(poPisaniu).toBeGreaterThan(pusta);
			const zapisana = () => page.evaluate(() => JSON.parse(localStorage.getItem('bak.przerwy.menu')!).at(-1));
			await nazwa.fill('Herbata przy oknie,\npotem rozciąganie pleców\ni dziesięć przysiadów przy biurku');
			const oczekiwana = 'Herbata przy oknie, potem rozciąganie pleców i dziesięć przysiadów przy biurku';
			expect(await zapisana()).toEqual({ nazwa: oczekiwana, zakres: 'krotka', ruch: false });
			await nazwa.press('Enter');
			await expect(nazwa).not.toBeFocused();
			await expect(nazwa).toHaveValue(oczekiwana);
			expect(await sprawdzPozycje(nowa)).toBeGreaterThan(poPisaniu);

			await page.reload();
			await ustawCzcionke();
			await zMenu(page, 'Ustawienia');
			await expect(nazwa).toHaveValue(oczekiwana);
			await sprawdzPozycje(nowa);
			expect(await zapisana()).toEqual({ nazwa: oczekiwana, zakres: 'krotka', ruch: false });
		});
	}
}

test('Ustawienia: każda karta ma jedną ramkę LCD, bez kart w kartach, a menu przerw stoi w jednej', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T09:00:00');
	await page.goto('');
	await zMenu(page, 'Ustawienia');
	const oprawione = await page.locator('#ustawienia section').evaluateAll((sekcje) => sekcje.filter((s) => parseFloat(getComputedStyle(s).borderTopWidth) > 0).map((s) => s.querySelector('h2, h3')?.textContent));
	expect(oprawione).toEqual(['Okno ruchu', 'Plan dnia', 'Rytuał treningu', 'Przypomnienia', 'Menu przerw']);
	const menuPrzerw = page.getByRole('region', { name: 'Menu przerw' });
	await expect(menuPrzerw.getByRole('heading', { level: 3 })).toHaveText(['5 min', '10–15 min', '20–30 min']);
	await expect(menuPrzerw.getByRole('button', { name: /^\+ Dodaj \(/ })).toHaveText(['+ Dodaj', '+ Dodaj', '+ Dodaj']);
	const usun = page.locator('#ustawienia .usun').first();
	const { width, height } = (await usun.boundingBox())!;
	expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
});
