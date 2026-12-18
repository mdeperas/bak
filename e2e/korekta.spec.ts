import { expect, test } from '@playwright/test';
import { etap, minie, opisyPaskow, pasek, podrobGranice, pozycjaMenu, przycisk, sumaPracy, zMenu } from './podrobki';

test('menu → popraw czas bloku: blok 1 na 80 min pracy, stan przeżywa przeładowanie', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const czasy = opisyPaskow(page);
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
	await expect(czasy.first()).toHaveText('1:00');

	await zMenu(page, 'Popraw czas bloku');
	await expect(okno).toBeVisible();
	await expect(okno.getByRole('combobox')).toHaveValue('0');
	await expect(okno.getByLabel('Praca w bloku (min)')).toHaveValue('60');
	await okno.getByLabel('Praca w bloku (min)').fill('85');
	await okno.getByRole('button', { name: 'Anuluj' }).click();
	await expect(okno).toBeHidden();
	await expect(czasy.first()).toHaveText('1:00');

	await zMenu(page, 'Popraw czas bloku');
	await okno.getByRole('combobox').selectOption({ label: 'Blok 1' });
	await okno.getByLabel('Praca w bloku (min)').fill('80');
	await okno.getByRole('button', { name: 'Zapisz' }).click();
	await expect(okno).toBeHidden();
	await expect(czasy.first()).toHaveText('1:20');
	await expect(sumaPracy(page)).toHaveText('1:20');

	const zapis = JSON.parse((await page.evaluate(() => localStorage.getItem('bak.stan')))!);
	expect(Object.keys(zapis).sort()).toEqual(['dni', 'ostatni', 'wersja']);
	expect(Object.keys(zapis.dni['2026-11-30']).sort()).toEqual(['dolewki', 'odcinki']);

	await page.reload();
	await expect(czasy.first()).toHaveText('1:20');
	await zMenu(page, 'Tydzień');
	await expect(page.getByText(/^Głęboka: 1:20/)).toBeVisible();
});

test('stuknięcie paska → „Oznacz jako wykonany”: godziny także po przeładowaniu; „Popraw czas…” z wybranym blokiem', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const czasy = opisyPaskow(page);
	const paski = page.getByRole('list', { name: 'Bloki' }).getByRole('button');
	await etap(page, 'Praca', 30);
	await minie(page, 40);
	await przycisk(page, 'Stop').click();

	await paski.nth(1).click();
	const arkusz = page.getByRole('dialog', { name: 'Blok 2' });
	await arkusz.getByRole('button', { name: 'Popraw czas…' }).click();
	const okno = page.getByRole('dialog', { name: 'Popraw czas bloku' });
	await expect(okno.getByRole('combobox')).toHaveValue('1');
	await expect(okno.getByLabel('Praca w bloku (min)')).toHaveValue('0');
	await okno.getByRole('button', { name: 'Anuluj' }).click();
	await expect(paski.nth(1)).toBeFocused();

	await paski.first().click();
	await page.getByRole('dialog', { name: 'Blok 1' }).getByRole('button', { name: 'Oznacz jako wykonany' }).click();
	await expect(czasy).toHaveText(['✓ 8:00–8:40', '0:00', '0:00']);
	await paski.first().click();
	const szczegoly = page.getByRole('dialog', { name: 'Blok 1' });
	await expect(szczegoly.getByRole('button', { name: 'Oznacz jako wykonany' })).toHaveCount(0);
	await expect(szczegoly.getByRole('listitem')).toHaveText(['8:00–8:40 Praca 40 min', 'korekta Praca 50 min']);
	await szczegoly.getByRole('button', { name: 'Zamknij' }).click();
	await page.reload();
	await expect(czasy).toHaveText(['✓ 8:00–8:40', '0:00', '0:00']);
	await expect(sumaPracy(page)).toHaveText('1:30');
});

test('popraw czas przed 5:00: komunikat w oknie zamiast zapisu, po 5:00 zapis', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T05:20:00');
	await page.goto('');
	const okno = page.getByRole('dialog', { name: 'Popraw czas bloku' });
	await zMenu(page, 'Popraw czas bloku');
	await okno.getByLabel('Praca w bloku (min)').fill('30');
	await okno.getByRole('button', { name: 'Zapisz' }).click();
	await expect(okno).toBeVisible();
	await expect(okno.getByRole('alert')).toHaveText('Przed 5:00 praca się nie liczy · wpisz mniej');
	await expect(okno.getByLabel('Praca w bloku (min)')).toHaveValue('30');
	await expect(sumaPracy(page)).toHaveText('0:00');
	await okno.getByLabel('Praca w bloku (min)').fill('20');
	await okno.getByRole('button', { name: 'Zapisz' }).click();
	await expect(okno).toBeHidden();
	await expect(sumaPracy(page)).toHaveText('0:20');
	await zMenu(page, 'Popraw czas bloku');
	await expect(okno.locator('[role="alert"]')).toBeEmpty();
});

test('„Oznacz jako wykonany” przed 5:00: okno korekty z komunikatem, bez zapisu', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T05:20:00');
	await page.goto('');
	await pasek(page, 1).click();
	await page.getByRole('button', { name: 'Oznacz jako wykonany' }).click();
	const okno = page.getByRole('dialog', { name: 'Popraw czas bloku' });
	await expect(okno.getByRole('alert')).toHaveText('Przed 5:00 praca się nie liczy · wpisz mniej');
	await expect(okno.getByLabel('Praca w bloku (min)')).toHaveValue('90');
	await expect(sumaPracy(page)).toHaveText('0:00');
});
