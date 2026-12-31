import { expect, test } from '@playwright/test';
import { etap, minie, podrobGranice, podrobUdostepnianie, udostepnione, przycisk, sumaPracy, zMenu, extraBlok } from './podrobki';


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
	await expect(page.getByRole('list', { name: 'Tydzień w liczbach' }).getByRole('listitem').first()).toHaveText('Pn głęboka 5:00');
	await expect(dni.nth(1)).toHaveAccessibleName('Wt: jeszcze przed Tobą');
	await expect(page.locator('.dzien-czas')).toHaveText(['5:00', '—', '—', '—', '—', '—', '—']);
	await expect(page.getByRole('list', { name: 'Tydzień w liczbach' }).getByRole('listitem').last()).toHaveText('Nd —');
	const slupekPracy = async (dzien: number) => (await page.locator('.dzien').nth(dzien).locator('.czesc.plan').boundingBox())!.height;
	expect(await slupekPracy(0)).toBeGreaterThan(100);
	expect(await slupekPracy(1)).toBe(0);
	await expect(page.locator('.legenda-plytkiej')).toBeHidden();
	await expect(przycisk(page, 'Następny tydzień')).toBeDisabled();

	await przycisk(page, 'Poprzedni tydzień').click();
	await expect(page.getByText('23 lis – 29 lis')).toBeVisible();
	await expect(dni.nth(6)).toHaveAccessibleName('Nd: głęboka 1 h');
	await expect(page.locator('.dzien-czas')).toHaveText(['0:00', '0:00', '0:00', '0:00', '0:00', '0:00', '1:00']);

	await przycisk(page, 'Eksport').click();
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
	await przycisk(page, 'Eksport').click();
	expect((await pobranie).suggestedFilename()).toBe('rytm-pracy-2026-11-30.json');
	await expect(page.getByRole('status')).toHaveText('Zapisano plik');

	await przycisk(page, 'Wróć').click();
	await page.evaluate(() => Object.assign(window, { __odmowaUdostepniania: 'AbortError' }));
	await zMenu(page, 'Tydzień');
	await expect(page.getByRole('status')).toHaveText('');
	await przycisk(page, 'Eksport').click();
	await expect(page.getByRole('status')).toHaveText('Anulowano');
});
