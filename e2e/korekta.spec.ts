import { expect, test } from '@playwright/test';
import { etap, minie, podrobGranice, pozycjaMenu, przycisk, zMenu } from './podrobki';

test('menu → popraw czas bloku: blok 1 na 10 min zostało, stan przeżywa przeładowanie', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const czasy = page.locator('.czas-paska');
	const okno = page.getByRole('dialog', { name: 'Popraw czas bloku' });

	await etap(page, 'Praca', 30);
	await minie(page, 1);
	await przycisk(page, 'Menu').click();
	await expect(pozycjaMenu(page, 'Popraw czas bloku')).toHaveAttribute('aria-disabled', 'true');
	await expect(page.locator('#popraw-podpowiedz')).toBeVisible();
	await expect(pozycjaMenu(page, 'Popraw czas bloku')).toHaveAccessibleDescription('Najpierw zatrzymaj etap ■');
	await pozycjaMenu(page, 'Popraw czas bloku').click({ force: true });
	await expect(okno).toBeHidden();

	await minie(page, 59);
	await przycisk(page, 'Stop').click();
	await expect(czasy.first()).toHaveText('0:30 zostało');

	await zMenu(page, 'Popraw czas bloku');
	await expect(okno).toBeVisible();
	await expect(okno.getByLabel('Blok')).toHaveValue('0');
	await expect(okno.getByLabel('Zostało (min)')).toHaveValue('30');
	await okno.getByLabel('Zostało (min)').fill('5');
	await okno.getByRole('button', { name: 'Anuluj' }).click();
	await expect(okno).toBeHidden();
	await expect(czasy.first()).toHaveText('0:30 zostało');

	await zMenu(page, 'Popraw czas bloku');
	await okno.getByLabel('Blok').selectOption({ label: 'Blok 1' });
	await okno.getByLabel('Zostało (min)').fill('10');
	await okno.getByRole('button', { name: 'Zapisz' }).click();
	await expect(okno).toBeHidden();
	await expect(czasy.first()).toHaveText('0:10 zostało');
	await expect(page.getByText('zużyte 1 h 20 min')).toBeVisible();

	const zapis = JSON.parse((await page.evaluate(() => localStorage.getItem('bak.stan')))!);
	expect(Object.keys(zapis).sort()).toEqual(['dni', 'ostatni', 'wersja']);
	expect(Object.keys(zapis.dni['2026-11-30']).sort()).toEqual(['dolewki', 'odcinki']);

	await page.reload();
	await expect(czasy.first()).toHaveText('0:10 zostało');
	await zMenu(page, 'Tydzień');
	await expect(page.getByText('Suma tygodnia: 1 h 20 min')).toBeVisible();
});

test('stuknięcie paska → „Oznacz jako wykonany”: godziny także po przeładowaniu; „Popraw czas…” z wybranym blokiem', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const czasy = page.locator('.czas-paska');
	const paski = page.getByRole('list', { name: 'Bloki' }).getByRole('button');
	await etap(page, 'Praca', 30);
	await minie(page, 40);
	await przycisk(page, 'Stop').click();

	await paski.nth(1).click();
	const arkusz = page.getByRole('dialog', { name: 'Blok 2' });
	await arkusz.getByRole('button', { name: 'Popraw czas…' }).click();
	const okno = page.getByRole('dialog', { name: 'Popraw czas bloku' });
	await expect(okno.getByLabel('Blok')).toHaveValue('1');
	await expect(okno.getByLabel('Zostało (min)')).toHaveValue('90');
	await okno.getByRole('button', { name: 'Anuluj' }).click();
	await expect(paski.nth(1)).toBeFocused();

	await paski.first().click();
	await page.getByRole('dialog', { name: 'Blok 1' }).getByRole('button', { name: 'Oznacz jako wykonany' }).click();
	await expect(czasy).toHaveText(['8:00–8:40', '1:30 zostało', '1:30 zostało']);
	await paski.first().click();
	const szczegoly = page.getByRole('dialog', { name: 'Blok 1' });
	await expect(szczegoly.getByRole('button', { name: 'Oznacz jako wykonany' })).toHaveCount(0);
	await expect(szczegoly.getByRole('listitem')).toHaveText(['8:00–8:40 Praca 40 min', 'korekta Praca 50 min']);
	await szczegoly.getByRole('button', { name: 'Zamknij' }).click();
	await page.reload();
	await expect(czasy).toHaveText(['8:00–8:40', '1:30 zostało', '1:30 zostało']);
	await expect(page.getByText('zużyte 1 h 30 min')).toBeVisible();
});
