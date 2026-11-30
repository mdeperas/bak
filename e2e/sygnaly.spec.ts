import { expect, test } from '@playwright/test';
import { minie, nagranie, podrobGranice, przycisk } from './podrobki';

const sygnaly = async (page: Parameters<typeof nagranie>[0]) => (await nagranie(page)).sygnaly;

test('5 min przed końcem pracy: osobny dźwięk i „Zostało 5 min”, raz na etap', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await przycisk(page, 'Praca 20').click();
	await minie(page, 14);
	await expect(page.getByRole('status')).toHaveText('');
	await minie(page, 1);
	await expect(page.getByRole('status')).toHaveText('Zostało 5 min');
	expect(await sygnaly(page)).toEqual(['ostrzezenie']);
	await minie(page, 2);
	await page.reload();
	await minie(page, 1);
	await expect(page.getByRole('status')).toHaveText('Zostało 5 min');
	expect(await sygnaly(page)).toEqual([]);
});

test('moment 5 min minął w tle: komunikat bez zaległego dźwięku; przerwa nie ostrzega', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await przycisk(page, 'Praca 25').click();
	await minie(page, 21);
	await expect(page.getByRole('status')).toHaveText('Zostało 5 min');
	expect(await sygnaly(page)).toEqual([]);
	await minie(page, 1);
	expect(await sygnaly(page)).toEqual([]);

	await przycisk(page, 'Przerwa 10').click();
	await minie(page, 5);
	await expect(page.getByRole('status')).toHaveText('');
	expect(await sygnaly(page)).toEqual([]);
});

test('ostatnia minuta: bursztyn z pulsem, tyknięcia 3-2-1 przed sygnałem końca', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await przycisk(page, 'Przerwa 5').click();
	await minie(page, 3);
	await expect(page.getByRole('timer')).not.toHaveCSS('color', 'rgb(255, 201, 41)');
	await minie(page, 1);
	await expect(page.getByRole('timer')).toHaveText('0:59');
	await expect(page.getByRole('timer')).toHaveCSS('color', 'rgb(255, 201, 41)');
	await expect(page.locator('.postep')).toHaveCSS('stroke', 'rgb(255, 201, 41)');
	await expect(page.getByRole('timer')).toHaveCSS('animation-name', 'puls');
	await page.clock.runFor(54_000);
	expect(await sygnaly(page)).toEqual([]);
	await page.clock.runFor(6_000);
	expect(await sygnaly(page)).toEqual(['odliczanie', 'odliczanie', 'odliczanie', 'przerwa']);
	await expect(page.getByRole('timer')).not.toHaveCSS('color', 'rgb(255, 201, 41)');
});

test('ostatnia minuta bez pulsu przy ograniczonym ruchu', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await przycisk(page, 'Praca 20').click();
	await minie(page, 19.5);
	await expect(page.getByRole('timer')).toHaveCSS('color', 'rgb(255, 201, 41)');
	await expect(page.getByRole('timer')).toHaveCSS('animation-name', 'none');
});
