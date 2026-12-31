import { expect, test } from '@playwright/test';
import { etap, gleboka, minie, podrobGranice, podrobUdostepnianie, udostepnione, przycisk, sumaPracy, zMenu, extraBlok } from './podrobki';

test('tydzień: słupki od poniedziałku, suma, poprzednie tygodnie i eksport JSON', async ({ page }) => {
	await podrobGranice(page, '2026-11-29T08:00:00');
	await podrobUdostepnianie(page);
	await page.goto('');
	await etap(page, 'Praca', 30);
	await minie(page, 60);
	await przycisk(page, 'Stop').click();
	await minie(page, 1440);
	await extraBlok(page);
	await etap(page, 'Praca', 30);
	await minie(page, 300);
	await przycisk(page, 'Stop').click();

	await zMenu(page, 'Tydzień');
	await expect(page.getByText('Ten tydzień')).toBeVisible();
	const dni = page.getByRole('list', { name: 'Dni' }).getByRole('listitem');
	await expect(dni).toHaveCount(7);
	await expect(dni.nth(0)).toHaveAccessibleName('Pn: głęboka 5 h');
	await expect(page.getByText('Głęboka: 5:00')).toBeVisible();
	const wLiczbach = page.getByRole('list', { name: 'Tydzień w liczbach' }).getByRole('listitem');
	await expect(wLiczbach).toHaveText(['Pn głęboka 5:00']);
	await expect(page.locator('[data-suma-tygodnia="ruch"]')).toHaveText('Siłowy 0/2');
	await expect(dni.nth(1)).toHaveAccessibleName('Wt: jeszcze przed Tobą');
	await expect(page.locator('.dzien-czas')).toHaveText(['5:00', '—', '—', '—', '—', '—', '—']);
	const slupekPracy = async (dzien: number) => (await page.locator('.dzien').nth(dzien).locator('.czesc.plan').boundingBox())!.height;
	expect(await slupekPracy(0)).toBeGreaterThan(100);
	expect(await slupekPracy(1)).toBe(0);
	await expect(page.locator('.legenda-plytkiej')).toBeHidden();
	await expect(przycisk(page, 'Następny tydzień')).toBeDisabled();

	await przycisk(page, 'Poprzedni tydzień').click();
	await expect(page.getByText('23 lis – 29 lis')).toBeVisible();
	await expect(dni.nth(6)).toHaveAccessibleName('Nd: głęboka 1 h');
	await expect(wLiczbach).toHaveCount(7);
	await expect(page.locator('.dzien-czas')).toHaveText(['0:00', '0:00', '0:00', '0:00', '0:00', '0:00', '1:00']);

	await przycisk(page, 'Eksportuj dane').click();
	await expect(page.getByRole('status')).toHaveText('Zapisano plik');
	await expect.poll(async () => (await udostepnione(page)).length).toBe(1);
	const [plik] = await udostepnione(page);
	expect(plik.nazwa).toBe('rytm-pracy-2026-11-30.json');
	const dane = JSON.parse(plik.tekst);
	expect(Object.keys(dane.dni)).toEqual(['2026-11-29', '2026-11-30']);
	expect(dane.dni['2026-11-30'].dolewki).toBe(1);
	expect(dane.dni['2026-11-29'].kroki).toBeUndefined();
	expect(dane.tydzien.map((d: { klucz: string }) => d.klucz)[0]).toBe('2026-11-23');
	expect(dane.tydzien[6]).toMatchObject({ klucz: '2026-11-29', plytka: 0, kroki: 0, ruch: { razy: 0, ms: 0 } });
	expect(Math.round(dane.tydzien[6].praca / 60_000)).toBe(60);

	await przycisk(page, 'Wróć').click();
	await expect(sumaPracy(page)).toHaveText('5:00');
});

test('eksport bez arkusza udostępniania pobiera plik, a anulowanie mówi o tym', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await podrobUdostepnianie(page, 'NotAllowedError');
	await page.goto('');
	await zMenu(page, 'Tydzień');
	const pobranie = page.waitForEvent('download');
	await przycisk(page, 'Eksportuj dane').click();
	expect((await pobranie).suggestedFilename()).toBe('rytm-pracy-2026-11-30.json');
	await expect(page.getByRole('status')).toHaveText('Zapisano plik');

	await przycisk(page, 'Wróć').click();
	await page.evaluate(() => Object.assign(window, { __odmowaUdostepniania: 'AbortError' }));
	await zMenu(page, 'Tydzień');
	await expect(page.getByRole('status')).toHaveText('');
	await przycisk(page, 'Eksportuj dane').click();
	await expect(page.getByRole('status')).toHaveText('Anulowano');
});

test('Tydzień i Domknięcie dnia: tik odświeża liczby, ale nie wymienia słupków ani wierszy', async ({ page }) => {
	await podrobGranice(page, '2026-12-01T10:00:00');
	await page.goto('');
	await gleboka(page);
	await minie(page, 60);
	await etap(page, 'Przerwa', 10);
	await minie(page, 5);
	const zapamietaj = (selektor: string) =>
		page.evaluate((selektor) => {
			const elementy = [...document.querySelectorAll(selektor)];
			Object.assign(window, { __zostaly: () => [elementy.length, elementy.filter((e) => e.isConnected).length] });
		}, selektor);
	const zostaly = () => page.evaluate(() => (window as unknown as { __zostaly: () => [number, number] }).__zostaly());

	await zMenu(page, 'Tydzień');
	const czasDzis = page.locator('.dzien[data-dzis="true"] .dzien-czas');
	const wierszDzis = page.locator('.dni-tygodnia [data-dzis="true"]');
	await expect(czasDzis).toHaveText('1:00');
	await zapamietaj('.slupki *, .dni-tygodnia *');
	await page.clock.runFor(2000);
	const [wszystkie, polaczone] = await zostaly();
	expect(wszystkie).toBeGreaterThan(7 * 9);
	expect(polaczone).toBe(wszystkie);

	await przycisk(page, 'Wróć').click();
	await gleboka(page);
	await zMenu(page, 'Tydzień');
	await zapamietaj('.slupki *');
	await minie(page, 30);
	await expect(czasDzis).toHaveText('1:30');
	await expect(wierszDzis).toContainText('głęboka 1:30');
	const [slupki, slupkiPolaczone] = await zostaly();
	expect(slupkiPolaczone).toBe(slupki);

	await przycisk(page, 'Wróć').click();
	await zMenu(page, 'Domknij dzień');
	await expect(page.locator('.reszta-dnia li')).toHaveText(['odpocz. 0:05']);
	await zapamietaj('.reszta-dnia li');
	await page.clock.runFor(2000);
	expect(await zostaly()).toEqual([1, 1]);
});
