import { devices, expect, test, type Page } from '@playwright/test';
import { minie, okolo, podrobGranice, podrobSchowek, przycisk, schowek, sumaPracy, sumaPrzerw, zMenu } from './podrobki';

const ms = (dzien: string, godzina: string) => new Date(`${dzien}T${godzina}:00+01:00`).getTime();

const STAN = JSON.stringify({
	wersja: 1,
	dni: {
		'2026-11-27': { odcinki: [{ rodzaj: 'praca', minuty: 30, start: ms('2026-11-27', '09:00'), koniec: ms('2026-11-27', '10:40') }], dolewki: 0 },
		'2026-11-30': {
			odcinki: [
				{ rodzaj: 'praca', minuty: 25, start: ms('2026-11-30', '08:00'), koniec: ms('2026-11-30', '08:25') },
				{ rodzaj: 'przerwa', minuty: 5, start: ms('2026-11-30', '08:25'), koniec: ms('2026-11-30', '08:30') },
				{ rodzaj: 'praca', minuty: 30, start: ms('2026-11-30', '08:30'), koniec: ms('2026-11-30', '09:10') }
			],
			dolewki: 1
		}
	},
	etap: { rodzaj: 'praca', minuty: 25, start: ms('2026-11-30', '09:50'), zasygnalizowany: false },
	ostatni: { rodzaj: 'praca', minuty: 25 }
});
const DZIENNIK = JSON.stringify({ wersja: 1, dni: { '2026-11-30': { dopisane: [], skrocone: [ms('2026-11-30', '08:30')] } } });

const okno = (page: Page) => page.getByRole('dialog', { name: 'Przenieś dane' });
const pole = (page: Page) => okno(page).getByLabel('Dane z innego urządzenia');
const zastap = (page: Page) => okno(page).getByRole('button', { name: 'Zastąp dane na tym urządzeniu' });
const magazyn = (page: Page) => page.evaluate(() => ({ ...localStorage }));

async function zDanymi(page: Page) {
	await page.addInitScript(
		({ stan, dziennik }) => {
			if (localStorage.getItem('bak.stan') === null) localStorage.setItem('bak.stan', stan);
			if (localStorage.getItem('bak.dziennik') === null) localStorage.setItem('bak.dziennik', dziennik);
		},
		{ stan: STAN, dziennik: DZIENNIK }
	);
}

test('kopiuj w A → wklej w czystym B: ten sam dzień, etap w toku, sumy i historia, także po przeładowaniu', async ({ page, browser }) => {
	await podrobGranice(page, '2026-11-30T10:00:00');
	await zDanymi(page);
	await podrobSchowek(page);
	await page.goto('');
	await expect(sumaPracy(page)).toHaveText('1:15');
	await zMenu(page, 'Przenieś dane');
	await expect(okno(page)).toContainText('Na tym urządzeniu: dzień 30.11, praca 1:15, 2 dni historii, etap w toku');
	await okno(page).getByRole('button', { name: 'Kopiuj dane' }).click();
	await expect(okno(page).getByRole('status').first()).toHaveText(/^Skopiowano/);
	const tekst = (await schowek(page))!;
	expect(tekst).toMatch(/^RYTM1:[A-Za-z0-9+/=]+$/);

	const b = await browser.newContext({ ...devices['iPhone 15'], baseURL: test.info().project.use.baseURL, timezoneId: 'Europe/Warsaw', locale: 'pl-PL' });
	const strona = await b.newPage();
	await podrobGranice(strona, '2026-11-30T10:02:00');
	await podrobSchowek(strona, tekst);
	await strona.goto('');
	await expect(sumaPracy(strona)).toHaveText('0:00');
	await expect(strona.getByRole('timer')).toHaveText('—');

	await zMenu(strona, 'Przenieś dane');
	await expect(okno(strona)).toContainText('Na tym urządzeniu: brak zapisanych dni');
	await expect(zastap(strona)).toBeDisabled();
	await expect(okno(strona).getByRole('button', { name: 'Przywróć poprzednie' })).toBeHidden();
	await okno(strona).getByRole('button', { name: 'Wklej ze schowka' }).click();
	await expect(okno(strona)).toContainText('Po wklejeniu: dzień 30.11, praca 1:17, 2 dni historii, etap w toku');
	const tla = await okno(strona).locator('button:visible').evaluateAll((przyciski) => przyciski.map((p) => getComputedStyle(p).backgroundColor));
	const tloZastap = await zastap(strona).evaluate((p) => getComputedStyle(p).backgroundColor);
	expect(tla.filter((tlo) => tlo === tloZastap), 'jeden wypełniony przycisk naraz').toHaveLength(1);
	await zastap(strona).click();
	await expect(okno(strona)).toContainText('Zastąpiono. Poprzednie dane są w zapasie.');
	await expect(okno(strona)).toContainText('Na tym urządzeniu: dzień 30.11, praca 1:17, 2 dni historii, etap w toku');
	await okno(strona).getByRole('button', { name: 'Zamknij' }).click();

	await expect(strona.locator('.nazwa')).toHaveText('Głęboka');
	await expect(strona.getByRole('timer')).toHaveText(okolo('12:00'));
	await expect(sumaPracy(strona)).toHaveText('1:17');
	await expect(sumaPrzerw(strona)).toHaveText('0:05');
	const zapis = await magazyn(strona);
	expect(JSON.parse(zapis['bak.stan']!)).toEqual({ ...JSON.parse(STAN), wersja: 2 });
	expect(zapis['bak.dziennik']).toBe(DZIENNIK);
	expect(zapis['bak.stan.zapas']).toMatch(/^RYTM1:/);

	await strona.reload();
	await expect(strona.getByRole('timer')).toHaveText(okolo('12:00'));
	await minie(strona, 3);
	await expect(strona.getByRole('timer')).toHaveText(okolo('15:00'));
	await expect(sumaPracy(strona)).toHaveText('1:20');
	await expect(strona.locator('.opis-paska')).toHaveText(['1:20', '0:00', '0:00', '0:00']);
	expect(JSON.parse((await magazyn(strona))['bak.stan']!)).toEqual({ ...JSON.parse(STAN), wersja: 2 });

	await przycisk(strona, 'Stop').click();
	await zMenu(strona, 'Tydzień');
	await przycisk(strona, 'Poprzedni tydzień').click();
	await expect(strona.getByText(/^Głęboka: 1:40/)).toBeVisible();
	await b.close();
});

test('zły tekst w polu daje błąd i niczego nie rusza; „Przywróć poprzednie” cofa wklejenie', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T10:00:00');
	await zDanymi(page);
	await podrobSchowek(page, 'hasło do banku');
	await page.goto('');
	await przycisk(page, 'Stop').click();
	const przed = await magazyn(page);
	await zMenu(page, 'Przenieś dane');

	await okno(page).getByRole('button', { name: 'Wklej ze schowka' }).click();
	await expect(okno(page)).toContainText('To nie są dane Rytmu pracy (brak „RYTM1:” na początku).');
	await expect(zastap(page)).toBeDisabled();
	await pole(page).fill('RYTM1:<img src=x onerror=alert(1)>');
	await expect(okno(page)).toContainText('Tekst jest uszkodzony. Skopiuj dane jeszcze raz.');
	await expect(okno(page).locator('img')).toHaveCount(0);
	await expect(zastap(page)).toBeDisabled();
	await pole(page).fill(`RYTM1:${Buffer.from(JSON.stringify({ stan: '{"wersja":1,"dni":{"wczoraj":{}}}' })).toString('base64')}`);
	await expect(okno(page)).toContainText('Nieznany format danych. Skopiuj dane jeszcze raz albo zaktualizuj apkę.');
	await zastap(page).click({ force: true });
	expect(await magazyn(page)).toEqual(przed);

	const pusty = `RYTM1:${Buffer.from(JSON.stringify({ stan: JSON.stringify({ wersja: 1, dni: {} }) })).toString('base64')}`;
	await pole(page).fill(pusty);
	await expect(okno(page)).toContainText('Po wklejeniu: brak zapisanych dni');
	await zastap(page).click();
	await expect(sumaPracy(page)).toHaveText('0:00');
	expect((await magazyn(page))['bak.dziennik']).toBeUndefined();

	let pytanie = '';
	page.once('dialog', (d) => {
		pytanie = d.message();
		void d.accept();
	});
	await okno(page).getByRole('button', { name: 'Przywróć poprzednie' }).click();
	expect(pytanie).toBe('Przywrócić poprzednie dane (dzień 30.11, praca 1:15, 2 dni historii)? Obecne trafią do zapasu.');
	await expect(okno(page)).toContainText('Przywrócono poprzednie dane.');
	await expect(sumaPracy(page)).toHaveText('1:15');
	const po = await magazyn(page);
	expect(JSON.parse(po['bak.stan'])).toEqual(JSON.parse(przed['bak.stan']));
	expect(po['bak.dziennik']).toBe(przed['bak.dziennik']);
	await page.reload();
	await expect(sumaPracy(page)).toHaveText('1:15');
});

test('schowek niedostępny: tekst do ręcznego zaznaczenia i podpowiedź przy wklejaniu', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T10:00:00');
	await zDanymi(page);
	await podrobSchowek(page, undefined, true);
	await page.goto('');
	await zMenu(page, 'Przenieś dane');
	await okno(page).getByRole('button', { name: 'Kopiuj dane' }).click();
	await expect(okno(page)).toContainText('Schowek niedostępny. Zaznacz cały tekst poniżej i skopiuj.');
	const doSkopiowania = okno(page).getByLabel('Dane do skopiowania');
	await expect(doSkopiowania).toBeVisible();
	await expect(doSkopiowania).toHaveValue(/^RYTM1:/);
	await okno(page).getByRole('button', { name: 'Wklej ze schowka' }).click();
	await expect(okno(page)).toContainText('Nie udało się odczytać schowka. Przytrzymaj pole i wybierz „Wklej”.');
	await pole(page).fill(await doSkopiowania.inputValue());
	await expect(okno(page)).toContainText('Po wklejeniu: dzień 30.11, praca 1:15, 2 dni historii, etap w toku');
});
