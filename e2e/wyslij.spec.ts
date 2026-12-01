import { expect, test, type Page } from '@playwright/test';
import { otwarte, podrobGranice, podrobOtwieranie, sumaPracy, zMenu } from './podrobki';

const ms = (godzina: string) => new Date(`2026-12-01T${godzina}:00+01:00`).getTime();

const STAN = JSON.stringify({
	wersja: 1,
	dni: {
		'2026-12-01': {
			odcinki: [
				{ rodzaj: 'praca', minuty: 25, start: ms('08:00'), koniec: ms('08:25') },
				{ rodzaj: 'przerwa', minuty: 5, start: ms('08:25'), koniec: ms('08:30') }
			],
			dolewki: 0
		}
	},
	ostatni: { rodzaj: 'przerwa', minuty: 5 }
});
const TEKST = `RYTM1:${Buffer.from(JSON.stringify({ stan: STAN })).toString('base64')}`;

const okno = (page: Page) => page.getByRole('dialog', { name: 'Przenieś dane' });
const wyslij = (page: Page) => okno(page).getByRole('button', { name: 'Wyślij do apki Rytm pracy' });
const zastap = (page: Page) => okno(page).getByRole('button', { name: 'Zastąp dane na tym urządzeniu' });
const magazyn = (page: Page) => page.evaluate(() => ({ ...localStorage }));
const przenies = (page: Page, tekst: unknown) => page.evaluate((t) => window.rytmPrzenies!(t), tekst);

async function zDanymi(page: Page) {
	await page.addInitScript((stan) => {
		if (localStorage.getItem('bak.stan') === null) localStorage.setItem('bak.stan', stan);
	}, STAN);
}

async function wApceNatywnej(page: Page) {
	await page.addInitScript(() => {
		window.rytmNatywna = true;
	});
}

async function udajZejscieWTlo(page: Page) {
	await page.evaluate(() => {
		Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
		document.dispatchEvent(new Event('visibilitychange'));
		Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
		document.dispatchEvent(new Event('visibilitychange'));
	});
}

test('poza apką: „Wyślij do apki” otwiera rytmpracy://przenies# z danymi w fragmencie; bez apki czytelny komunikat', async ({ page }) => {
	await podrobGranice(page, '2026-12-01T09:00:00');
	await podrobOtwieranie(page);
	await zDanymi(page);
	await page.goto('');
	await zMenu(page, 'Przenieś dane');
	await wyslij(page).click();
	const [link] = await otwarte(page);
	expect(link).toMatch(/^rytmpracy:\/\/przenies#RYTM1:[A-Za-z0-9+/=]+$/);
	const paczka = JSON.parse(Buffer.from(link.slice('rytmpracy://przenies#RYTM1:'.length), 'base64').toString('utf8'));
	expect(paczka).toEqual({ stan: STAN });
	await expect(okno(page)).toContainText('Otwieram apkę Rytm pracy…');
	await page.clock.runFor(3_000);
	await expect(okno(page)).toContainText('Apka Rytm pracy się nie otworzyła. Zainstaluj ją albo użyj „Kopiuj dane”.');

	await wyslij(page).click();
	await udajZejscieWTlo(page);
	await page.clock.runFor(3_000);
	await expect(okno(page)).toContainText('Wysłano. W apce stuknij „Zastąp dane na tym urządzeniu”.');
	expect(await otwarte(page)).toHaveLength(2);
});

test('w apce natywnej: bez „Wyślij do apki”; rytmPrzenies pokazuje podgląd i zastępuje dopiero po potwierdzeniu', async ({ page }) => {
	await podrobGranice(page, '2026-12-01T09:00:00');
	await wApceNatywnej(page);
	await page.goto('');
	await zMenu(page, 'Przenieś dane');
	await expect(okno(page).getByRole('button', { name: 'Kopiuj dane' })).toBeVisible();
	await expect(wyslij(page)).toBeHidden();
	await okno(page).getByRole('button', { name: 'Zamknij' }).click();
	await expect(okno(page)).toBeHidden();
	const przed = await magazyn(page);

	expect(await przenies(page, TEKST)).toBe(true);
	await expect(okno(page)).toBeVisible();
	await expect(okno(page)).toContainText('Po wklejeniu: dzień 01.12, praca 0:25, 1 dzień historii');
	await expect(wyslij(page)).toBeHidden();
	expect(await magazyn(page)).toEqual(przed);

	await zastap(page).click();
	await expect(okno(page)).toContainText('Zastąpiono. Poprzednie dane są w zapasie.');
	const po = await magazyn(page);
	expect(po['bak.stan']).toBe(STAN);
	expect(po['bak.stan.zapas']).toMatch(/^RYTM1:/);
	await okno(page).getByRole('button', { name: 'Zamknij' }).click();
	await expect(sumaPracy(page)).toHaveText('0:25');
});

test('rytmPrzenies z niezaufanym tekstem: błąd w podglądzie, bez HTML, dane bez zmian', async ({ page }) => {
	await podrobGranice(page, '2026-12-01T09:00:00');
	await wApceNatywnej(page);
	await zDanymi(page);
	await page.goto('');
	const przed = await magazyn(page);

	expect(await przenies(page, 'RYTM1:<img src=x onerror=alert(1)>')).toBe(false);
	await expect(okno(page)).toContainText('Tekst jest uszkodzony. Skopiuj dane jeszcze raz.');
	await expect(okno(page).locator('img')).toHaveCount(0);
	await expect(zastap(page)).toBeDisabled();

	expect(await przenies(page, 'x'.repeat(3_000_001))).toBe(false);
	await expect(okno(page)).toContainText('Za długi tekst. To nie są dane Rytmu pracy.');
	expect(await przenies(page, { stan: STAN })).toBe(false);
	await expect(zastap(page)).toBeDisabled();
	expect(await magazyn(page)).toEqual(przed);
});
