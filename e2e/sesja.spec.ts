import { expect, test, type Page } from '@playwright/test';
import { celDnia, etap, minie, podrobGranice, przycisk, sumaPracy, sumaPrzerw, udajPaskiTelefonu, wstrzymajZapisem, zMenu } from './podrobki';

const sesja = (page: Page) => page.locator('.sesja');

async function telefon(page: Page) {
	await page.setViewportSize({ width: 393, height: 852 });
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await udajPaskiTelefonu(page);
}

async function wEkranie(page: Page, selektor: string) {
	const ramka = (await page.locator(selektor).boundingBox())!;
	const { width, height } = page.viewportSize()!;
	expect(ramka.x).toBeGreaterThanOrEqual(0);
	expect(ramka.y).toBeGreaterThanOrEqual(0);
	expect(ramka.x + ramka.width).toBeLessThanOrEqual(width);
	expect(ramka.y + ramka.height).toBeLessThanOrEqual(height);
}

test('róg pokazuje, ile zostało z puli bieżącego bloku (po niej „+” przekroczenia), a suma dnia rośnie osobno w wierszu „Dziś”', async ({ page }) => {
	await telefon(page);
	await expect(sesja(page)).toHaveText('Praca 1 1:30 / 1:30');
	await expect(page.getByRole('group', { name: 'Dziś' })).toBeVisible();
	await expect(celDnia(page)).toHaveText('/ 4:30');

	await etap(page, 'Praca', 30);
	await minie(page, 47);
	await expect(sesja(page)).toHaveText('Praca 1 0:43 / 1:30');
	await expect(sesja(page)).toHaveAttribute('data-trwa', 'true');
	await expect(sumaPracy(page)).toHaveText('0:47');
	await minie(page, 1);
	await expect(sesja(page).locator('[data-sesja]')).toHaveText('0:42');

	await minie(page, 52);
	await expect(sesja(page)).toHaveText('Praca 1 +0:10 / 1:30');
	await expect(sumaPracy(page)).toHaveText('1:40');

	await etap(page, 'Przerwa', 10);
	await minie(page, 5);
	await expect(sesja(page)).toHaveText('Praca 2 1:25 / 1:25');
	await expect(sesja(page)).toHaveAttribute('data-trwa', 'false');
	await expect(sumaPrzerw(page)).toHaveText('0:05');
	for (const selektor of ['.sesja', '.dzien-sumy', '.pierscien']) await wEkranie(page, selektor);
	expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
});

test('extra blok w rogu ma podpis „extra”, a 3 extra bloki mieszczą się bez przewijania', async ({ page }) => {
	await telefon(page);
	for (let i = 0; i < 3; i++) await zMenu(page, '+1,5 h extra blok');
	for (let i = 0; i < 3; i++) {
		await etap(page, 'Praca', 30);
		await minie(page, 90);
	}
	await etap(page, 'Praca', 30);
	await minie(page, 10);
	await expect(sesja(page)).toHaveText('Praca extra 1:20 / 1:30');
	await expect(sumaPracy(page)).toHaveText('4:40');
	await expect(celDnia(page)).toHaveText('/ 9:00');
	for (const selektor of ['.sesja', '.dzien-sumy', '.pierscien', '.sterowanie']) await wEkranie(page, selektor);
	expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
});

test('w pracy prawy górny róg zegara odlicza do końca bloku, w pauzie stoi, w przerwie znika, po granicy „blok pełny”', async ({ page }) => {
	const doKonca = page.locator('.do-konca-bloku');
	await telefon(page);
	await expect(doKonca).toBeHidden();
	await etap(page, 'Praca', 30);
	await minie(page, 46);
	await page.clock.runFor(50_000);
	await expect(doKonca).toBeVisible();
	await expect(doKonca).toHaveText(/^do końca bloku 43:(09|10)$/);
	const [ramka, cyfry, pierscien] = await Promise.all(['.do-konca-bloku', '.cyfry', '.pierscien svg'].map(async (s) => (await page.locator(s).boundingBox())!));
	expect(ramka.y + ramka.height).toBeLessThanOrEqual(cyfry.y);
	expect(ramka.x + ramka.width).toBeLessThanOrEqual(pierscien.x + pierscien.width);
	expect(parseFloat(await doKonca.locator('.czas-do-konca').evaluate((e) => getComputedStyle(e).fontSize))).toBeLessThan(
		parseFloat(await page.getByRole('timer').evaluate((e) => getComputedStyle(e).fontSize)) / 3
	);

	await wstrzymajZapisem(page);
	const wPauzie = await doKonca.textContent();
	await minie(page, 5);
	await expect(doKonca).toHaveText(wPauzie!);
	await przycisk(page, 'Praca').click();

	await etap(page, 'Przerwa', 5);
	await expect(doKonca).toBeHidden();
	await etap(page, 'Praca', 30);
	await minie(page, 50);
	await expect(doKonca).toBeVisible();
	await expect(doKonca).toHaveText('blok pełny');
});
