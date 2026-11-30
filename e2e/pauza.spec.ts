import { expect, test } from '@playwright/test';
import { etap, minie, nagranie, okolo, podrobGranice, przycisk, zMenu } from './podrobki';

test('pauza zamraża odliczanie i bak, przeżywa zamknięcie apki, nie trafia do historii', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await expect(przycisk(page, 'Pauza')).toBeDisabled();
	await etap(page, 'Praca', 25);
	await minie(page, 10);
	await przycisk(page, 'Pauza').click();
	await expect(page.locator('.nazwa')).toHaveText('Pauza');
	await minie(page, 30);
	await expect(page.getByRole('timer')).toHaveText(okolo('10:00'));
	await expect(page.getByText('zużyte 10 min')).toBeVisible();
	await expect(page.getByRole('list', { name: 'Bloki' }).getByRole('listitem').first().getByRole('button')).toHaveAccessibleName('Blok 1: zaczęty, 1:20 zostało');

	await page.reload();
	await minie(page, 5);
	await expect(page.getByRole('timer')).toHaveText(okolo('10:00'));
	await expect(page.locator('.nazwa')).toHaveText('Pauza');
	await przycisk(page, 'Start').click();
	await expect(page.locator('.nazwa')).toHaveText('Praca 25');
	await minie(page, 5);
	await expect(page.getByRole('timer')).toHaveText(okolo('15:00'));
	await expect(page.getByText('zużyte 15 min')).toBeVisible();
	expect((await nagranie(page)).sygnaly).toEqual([]);

	await przycisk(page, 'Pauza').click();
	await minie(page, 3);
	await przycisk(page, 'Stop').click();
	await expect(page.getByRole('timer')).toHaveText('—');
	await expect(przycisk(page, 'Pauza')).toBeDisabled();
	await zMenu(page, 'Tydzień');
	await expect(page.getByText('Suma tygodnia: 15 min')).toBeVisible();
});

test('nowy etap w pauzie kończy pauzowany, a pauza nie liczy się jako duża przerwa', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Praca', 30);
	await minie(page, 90);
	await przycisk(page, 'Pauza').click();
	await minie(page, 15);
	await etap(page, 'Przerwa', 10);
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(przycisk(page, 'Pauza')).toBeEnabled();
	await expect(page.getByRole('status')).toHaveText('Duża przerwa: jeszcze 20 min');
	await expect(page.getByText('zużyte 1 h 30 min')).toBeVisible();
});
