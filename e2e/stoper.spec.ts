import { expect, test } from '@playwright/test';
import { etap, minie, okolo, podrobGranice, przycisk, sumaPracy } from './podrobki';

test('stuknięcie drugiego rodzaju w trakcie etapu jednym ruchem kończy bieżący i startuje nowy', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Praca', 20);
	await minie(page, 3);
	await przycisk(page, 'Przerwa').click();
	await expect(page.locator('.nazwa')).toHaveText('Odpoczynek 5');
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(page.getByRole('group', { name: 'Przerwa' }).getByRole('button')).toHaveCount(0);
	await expect(sumaPracy(page)).toHaveText('0:03');
	await minie(page, 2);
	await przycisk(page, 'Praca').click();
	await expect(page.locator('.nazwa')).toHaveText('Gleboka 20');
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await przycisk(page, 'Praca').click();
	await expect(page.getByRole('group', { name: 'Głęboka' }).getByRole('button')).toHaveCount(4);
	await przycisk(page, 'Praca Freestyle').click();
	await przycisk(page, 'Stop').click();
	await przycisk(page, 'Praca').click();
	await expect(page.locator('.nazwa')).toHaveText('Gleboka · Freestyle');
});
