import { expect, test } from '@playwright/test';
import { dopisek, etap, minie, nagranie, okolo, podrobGranice } from './podrobki';

const sygnaly = async (page: Parameters<typeof nagranie>[0]) => (await nagranie(page)).sygnaly;
const BURSZTYN = 'rgb(255, 201, 41)';
const CZERWIEN = /rgb\(2\d\d, \d+, \d+\)/;

test('5 min przed końcem bloku 90 min: osobny dźwięk i „Zostało 5 min”, raz na etap', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Praca', 'Freestyle');
	await minie(page, 84);
	await expect(page.getByRole('status')).toHaveText('');
	expect(await sygnaly(page)).toEqual(['przypomnienie']);
	await minie(page, 1);
	await expect(page.getByRole('status')).toHaveText('Zostało 5 min');
	expect(await sygnaly(page)).toEqual(['przypomnienie', 'ostrzezenie']);
	await minie(page, 2);
	await page.reload();
	await minie(page, 1);
	await expect(page.getByRole('status')).toHaveText('Zostało 5 min');
	expect(await sygnaly(page)).toEqual([]);
});

test('moment 5 min minął w tle: komunikat bez zaległego dźwięku; przerwa nie ostrzega', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Praca', 30);
	await minie(page, 87);
	await expect(page.getByRole('status')).toHaveText('Zostało 5 min');
	expect(await sygnaly(page)).toEqual(['praca']);

	await etap(page, 'Przerwa', 10);
	await minie(page, 5);
	await expect(page.getByRole('status')).toHaveText('');
	expect(await sygnaly(page)).toEqual(['praca']);
});

test('ostatnia minuta: bursztyn z pulsem, tyknięcia 3-2-1 przed sygnałem celu, potem czerwień', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Przerwa', 5);
	await minie(page, 3);
	await expect(page.getByRole('timer')).not.toHaveCSS('color', BURSZTYN);
	await minie(page, 1);
	await expect(page.getByRole('timer')).toHaveText(okolo('4:00'));
	await expect(page.getByRole('timer')).toHaveCSS('color', BURSZTYN);
	await expect(page.locator('.postep')).toHaveCSS('stroke', BURSZTYN);
	await expect(page.getByRole('timer')).toHaveCSS('animation-name', 'puls');
	await page.clock.runFor(54_000);
	expect(await sygnaly(page)).toEqual([]);
	await page.clock.runFor(6_000);
	expect(await sygnaly(page)).toEqual(['odliczanie', 'odliczanie', 'odliczanie', 'przerwa']);
	await expect(page.getByRole('timer')).toHaveCSS('color', CZERWIEN);
});

test('ostatnia minuta bez pulsu przy ograniczonym ruchu', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Praca', 20);
	await minie(page, 19.5);
	await expect(page.getByRole('timer')).toHaveCSS('color', BURSZTYN);
	await expect(page.getByRole('timer')).toHaveCSS('animation-name', 'none');
});

for (const ruch of ['no-preference', 'reduce'] as const) {
	test(`po celu licznik leci dalej z „+M:SS”, pierścień i cyfry czerwone${ruch === 'reduce' ? ' bez migania' : ' i migają'}`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: ruch });
		await podrobGranice(page, '2026-11-30T08:00:00');
		await page.goto('');
		await etap(page, 'Praca', 20);
		await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
		await minie(page, 5);
		await expect(page.getByRole('timer')).toHaveText(okolo('5:00'));
		expect(Number(await page.locator('.postep').getAttribute('stroke-dashoffset'))).toBeCloseTo(0.75, 1);
		await expect(dopisek(page)).toBeHidden();
		await minie(page, 16.5);
		await expect(page.getByRole('timer')).toHaveText(okolo('21:30'));
		await expect(dopisek(page)).toHaveText(okolo('+1:30'));
		await expect(page.locator('.postep')).toHaveAttribute('stroke-dashoffset', '0');
		for (const element of [page.getByRole('timer'), dopisek(page)]) await expect(element).toHaveCSS('color', CZERWIEN);
		await expect(page.locator('.postep')).toHaveCSS('stroke', CZERWIEN);
		for (const element of [page.getByRole('timer'), dopisek(page), page.locator('.postep')])
			await expect(element).toHaveCSS('animation-name', ruch === 'reduce' ? 'none' : 'miganie');
		await expect(page.getByText('zużyte 21 min')).toBeVisible();
	});
}

test('Freestyle: bez celu, cichy ton po 25 min pracy, licznik leci dalej na bursztynowo bez czerwieni', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Praca', 'Freestyle');
	await expect(page.locator('.nazwa')).toHaveText('Praca · Freestyle');
	await minie(page, 24);
	await expect(page.getByRole('timer')).toHaveText(okolo('24:00'));
	await expect(page.getByRole('timer')).not.toHaveCSS('color', BURSZTYN);
	expect(Number(await page.locator('.postep').getAttribute('stroke-dashoffset'))).toBeCloseTo(1 / 25, 3);
	await page.clock.runFor(55_000);
	expect(await sygnaly(page)).toEqual([]);
	await minie(page, 0.1);
	expect(await sygnaly(page)).toEqual(['przypomnienie']);
	await minie(page, 30);
	await expect(page.getByRole('timer')).toHaveText(/^55:\d\d$/);
	await expect(page.getByRole('timer')).toHaveCSS('color', BURSZTYN);
	await expect(page.getByRole('timer')).toHaveCSS('animation-name', 'none');
	await expect(dopisek(page)).toBeHidden();
	await expect(page.getByText('zużyte 55 min')).toBeVisible();
	expect(await sygnaly(page)).toEqual(['przypomnienie']);

	await etap(page, 'Przerwa', 'Freestyle');
	await minie(page, 10);
	expect(await sygnaly(page)).toEqual(['przypomnienie', 'przypomnienie']);
	await expect(page.getByText('zużyte 55 min')).toBeVisible();
});
