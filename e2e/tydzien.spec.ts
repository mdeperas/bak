import { expect, test, type Page } from '@playwright/test';
import { minie, podrobGranice, podrobUdostepnianie, udostepnione } from './podrobki';

const przycisk = (page: Page, nazwa: string) => page.getByRole('button', { name: nazwa, exact: true });

test('tydzień: słupki od poniedziałku, suma, poprzednie tygodnie i eksport JSON', async ({ page }) => {
	await podrobGranice(page, '2026-11-29T08:00:00');
	await podrobUdostepnianie(page);
	await page.goto('');
	await przycisk(page, 'Praca 30').click();
	await minie(page, 60);
	await przycisk(page, 'Stop').click();
	await minie(page, 1440);
	await przycisk(page, '+1,5 h').click();
	await przycisk(page, 'Praca 30').click();
	await minie(page, 300);
	await przycisk(page, 'Stop').click();

	await przycisk(page, 'Tydzień').click();
	await expect(page.getByText('Ten tydzień')).toBeVisible();
	const dni = page.getByRole('list', { name: 'Dni' }).getByRole('listitem');
	await expect(dni).toHaveCount(7);
	await expect(dni.nth(0)).toHaveAccessibleName('Pn: 5 h, ponad plan 30 min');
	await expect(dni.nth(0).locator('.ponad')).not.toHaveCSS('height', '0px');
	await expect(page.getByText('Suma tygodnia: 5 h')).toBeVisible();
	await expect(przycisk(page, 'Następny tydzień')).toBeDisabled();

	await przycisk(page, 'Poprzedni tydzień').click();
	await expect(page.getByText('23 lis – 29 lis')).toBeVisible();
	await expect(dni.nth(6)).toHaveAccessibleName('Nd: 1 h');
	await expect(page.getByText('Suma tygodnia: 1 h')).toBeVisible();

	await przycisk(page, 'Eksport').click();
	await expect.poll(async () => (await udostepnione(page)).length).toBe(1);
	const [plik] = await udostepnione(page);
	expect(plik.nazwa).toBe('bak-2026-11-30.json');
	const dane = JSON.parse(plik.tekst);
	expect(Object.keys(dane.dni)).toEqual(['2026-11-29', '2026-11-30']);
	expect(dane.dni['2026-11-30'].dolewki).toBe(1);

	await przycisk(page, 'Wróć').click();
	await expect(page.locator('.zostalo b')).toHaveText('1 h');
});
