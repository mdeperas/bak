import { expect, test } from '@playwright/test';
import { etap, minie, nagranie, okolo, podrobGranice, przycisk, sumaPracy, wstrzymajZapisem, zMenu, sumaPrzerw } from './podrobki';

test('zapisana pauza wczytuje się jako wstrzymany etap: Praca wznawia, Stop kończy, pauza nie trafia do historii', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Praca', 25);
	await minie(page, 10);
	await wstrzymajZapisem(page);
	await expect(page.locator('.nazwa')).toHaveText('Pauza · Gleboka wznawia');
	await expect(przycisk(page, 'Praca')).toHaveAttribute('data-wybor', 'false');
	await expect(przycisk(page, 'Stop')).toBeEnabled();
	await minie(page, 30);
	await expect(page.getByRole('timer')).toHaveText(okolo('10:00'));
	await expect(sumaPracy(page)).toHaveText('0:10');
	await expect(page.getByRole('list', { name: 'Bloki' }).getByRole('listitem').first().getByRole('button')).toHaveAccessibleName('Blok 1: zaczęty, praca 0:10 z 1:30');

	await przycisk(page, 'Praca').click();
	await expect(page.locator('.nazwa')).toHaveText('Gleboka 25');
	await expect(page.getByRole('group', { name: 'Praca' }).getByRole('button')).toHaveCount(0);
	await minie(page, 5);
	await expect(page.getByRole('timer')).toHaveText(okolo('15:00'));
	await expect(sumaPracy(page)).toHaveText('0:15');
	expect((await nagranie(page)).sygnaly).toEqual([]);

	await wstrzymajZapisem(page);
	await minie(page, 3);
	await przycisk(page, 'Stop').click();
	await expect(page.getByRole('timer')).toHaveText('—');
	await expect(przycisk(page, 'Stop')).toBeDisabled();
	await zMenu(page, 'Tydzień');
	await expect(page.getByText('Głęboka: 0 domkniętych kroków · 0:15 · płytka 0:00')).toBeVisible();
});

test('w zapisanej pauzie drugi rodzaj zaczyna nowy etap, a pauza nie liczy się jako odpoczynek', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Praca', 30);
	await minie(page, 90);
	await wstrzymajZapisem(page);
	await minie(page, 15);
	await przycisk(page, 'Przerwa').click();
	await expect(page.locator('.nazwa')).toHaveText('Odpoczynek 15');
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(sumaPrzerw(page)).toHaveText('0:00');
	await expect(sumaPracy(page)).toHaveText('1:30');
});
