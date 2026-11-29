import { expect, test, type Page } from '@playwright/test';
import { minie, nagranie, podrobGranice } from './podrobki';

const przycisk = (page: Page, nazwa: string) => page.getByRole('button', { name: nazwa, exact: true });
const zostalo = (page: Page) => page.locator('.zostalo b');
const katWskazowki = (page: Page) => page.locator('.wskazowka').evaluate((w) => Number(/rotate\(([-\d.]+)/.exec(w.getAttribute('transform')!)![1]));
const blok = (page: Page, numer: number) => page.getByRole('list', { name: 'Bloki' }).getByRole('listitem').nth(numer - 1);

test('praca odlicza, pika raz na koniec, liczy nadwyżkę na czerwono i zjada bak', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await expect(zostalo(page)).toHaveText('4 h 30 min');
	await expect(page.getByText('zużyte 0 min')).toBeVisible();
	await expect(page.locator('.blok')).toHaveCount(3);

	await przycisk(page, 'Praca 25').click();
	await expect(przycisk(page, 'Praca 25')).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByRole('timer')).toHaveText('25:00');
	await expect(blok(page, 1)).toHaveAccessibleName('Blok 1: w toku');
	await expect(blok(page, 1)).toHaveText('1');
	const katNaStarcie = await katWskazowki(page);
	await minie(page, 10);
	await expect(page.getByRole('timer')).toHaveText('15:00');
	expect(await katWskazowki(page)).toBeLessThan(katNaStarcie - 7);
	await expect(zostalo(page)).toHaveText('4 h 20 min');
	expect((await nagranie(page)).sygnaly).toEqual([]);

	await minie(page, 22);
	await expect(page.getByRole('timer')).toHaveText('+7 min');
	await expect(page.getByRole('timer')).toHaveCSS('color', /rgb\(2\d\d, \d+, \d+\)/);
	await expect(page.getByText('zużyte 32 min')).toBeVisible();
	expect((await nagranie(page)).sygnaly).toEqual(['praca']);
	expect((await nagranie(page)).trzymania).toBeGreaterThan(0);

	await przycisk(page, 'Przerwa 5').click();
	await minie(page, 6);
	await expect(page.getByText('zużyte 32 min')).toBeVisible();
	expect((await nagranie(page)).sygnaly).toEqual(['praca', 'przerwa']);

	await expect(blok(page, 1)).toHaveAccessibleName('Blok 1: zaczęty');
	await przycisk(page, 'Stop').click();
	await expect(page.getByRole('timer')).toHaveText('—');
	await expect(przycisk(page, 'Stop')).toBeDisabled();
	await expect(blok(page, 1)).toHaveAccessibleName('Blok 1: zaczęty');
	expect((await nagranie(page)).puszczenia).toBeGreaterThan(0);
});

test('etap przeżywa zamknięcie apki i liczy od startu, bez drugiego sygnału', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await przycisk(page, 'Praca 20').click();
	await minie(page, 21);
	expect((await nagranie(page)).sygnaly).toEqual(['praca']);
	await page.reload();
	await minie(page, 1);
	await expect(page.getByRole('timer')).toHaveText('+2 min');
	await expect(przycisk(page, 'Praca 20')).toHaveAttribute('aria-pressed', 'true');
	expect((await nagranie(page)).sygnaly).toEqual([]);
});

test('po bloku 90 min podpowiada dużą przerwę i ostrzega przy krótszej, ale pracę zaczyna', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await przycisk(page, 'Praca 30').click();
	await minie(page, 90);
	await expect(page.getByRole('status')).toHaveText('Blok zrobiony. Czas na dużą przerwę');
	await przycisk(page, 'Przerwa 10').click();
	await expect(page.getByRole('status')).toHaveText('Duża przerwa: jeszcze 20 min');
	await expect(page.locator('.blok').first()).toHaveAttribute('data-stan', 'zrobiony');
	await minie(page, 10);
	await przycisk(page, 'Praca 25').click();
	await expect(page.getByRole('status')).toHaveText('Przerwa po bloku za krótka: 10 z 20 min');
	await expect(page.getByRole('timer')).toHaveText('25:00');
	await expect(page.locator('.blok').nth(1)).toHaveAttribute('data-stan', 'trwa');
});

test('wskazówka baku pokazuje ułamek paliwa z extra blokami i płynnie schodzi w pracy', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const pelny = await katWskazowki(page);
	await przycisk(page, 'Praca 30').click();
	await page.clock.runFor(30_000);
	const poPolMinucie = await katWskazowki(page);
	expect(poPolMinucie).toBeLessThan(pelny);
	await przycisk(page, '+1,5 h (extra blok)').click();
	expect(await katWskazowki(page)).toBeGreaterThan(poPolMinucie);
	await minie(page, 90);
	const poBloku = await katWskazowki(page);
	expect(poBloku).toBeCloseTo(pelny - 240 * (91 / 360), 0);
	await przycisk(page, 'Przerwa 10').click();
	await minie(page, 5);
	expect(await katWskazowki(page)).toBeCloseTo(poBloku, 1);
});

test('+1,5 h dolewa extra bloki wielokrotnie, cofnięcie do zużycia, wyzeruj czyści dzień po potwierdzeniu', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await expect(przycisk(page, 'Cofnij extra blok')).toBeHidden();
	await przycisk(page, '+1,5 h (extra blok)').click();
	await przycisk(page, '+1,5 h (extra blok)').click();
	await przycisk(page, '+1,5 h (extra blok)').click();
	await expect(zostalo(page)).toHaveText('9 h');
	await przycisk(page, 'Cofnij extra blok').click();
	await expect(zostalo(page)).toHaveText('7 h 30 min');
	await expect(page.locator('.blok[data-extra="true"]')).toHaveCount(2);
	await expect(page.locator('.luk.rezerwa')).toBeVisible();
	await przycisk(page, 'Praca 30').click();
	await minie(page, 359);
	await expect(przycisk(page, 'Cofnij extra blok')).toBeVisible();
	await minie(page, 2);
	await expect(przycisk(page, 'Cofnij extra blok')).toBeHidden();
	await przycisk(page, 'Stop').click();

	await przycisk(page, 'Tydzień').click();
	page.once('dialog', (d) => void d.dismiss());
	await przycisk(page, 'Wyzeruj dziś').click();
	await przycisk(page, 'Wróć').click();
	await expect(zostalo(page)).toHaveText('1 h 29 min');
	await przycisk(page, 'Tydzień').click();
	page.once('dialog', (d) => void d.accept());
	await przycisk(page, 'Wyzeruj dziś').click();
	await przycisk(page, 'Wróć').click();
	await expect(zostalo(page)).toHaveText('4 h 30 min');
	await expect(page.locator('.blok')).toHaveCount(3);

	await przycisk(page, 'Praca 20').click();
	await minie(page, 1);
	await expect(page.getByText('zużyte 1 min')).toBeVisible();
	await przycisk(page, 'Tydzień').click();
	page.once('dialog', (d) => void d.accept());
	await przycisk(page, 'Wyzeruj dziś').click();
	await przycisk(page, 'Wróć').click();
	await expect(page.getByText('zużyte 0 min', { exact: true })).toBeVisible();
	await expect(page.getByRole('timer')).toHaveText('—');
	await expect(blok(page, 1)).toHaveAccessibleName('Blok 1: czeka');
});

test('o północy bak sam wraca do pełna, praca po północy idzie na nowy dzień', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T23:00:00');
	await page.goto('');
	await przycisk(page, 'Praca 30').click();
	await minie(page, 40);
	await expect(zostalo(page)).toHaveText('3 h 50 min');
	await minie(page, 25);
	await expect(zostalo(page)).toHaveText('4 h 25 min');
	await expect(page.getByRole('timer')).toHaveText('+35 min');
});

test('ekran główny mieści się bez przewijania, przyciski mają co najmniej 44 pt', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await expect(zostalo(page)).toHaveText('4 h 30 min');
	const { przewijanie } = await page.evaluate(() => ({ przewijanie: document.documentElement.scrollHeight - innerHeight }));
	expect(przewijanie).toBeLessThanOrEqual(0);
	for (const p of await page.locator('#glowny button:visible').all()) {
		const ramka = (await p.boundingBox())!;
		expect(ramka.height).toBeGreaterThanOrEqual(44);
	}
});
