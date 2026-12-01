import { expect, test } from '@playwright/test';
import { etap, minie, okolo, podrobGranice, przycisk, sumaPracy } from './podrobki';

test('na dole tylko Praca, Przerwa i Stop w jednym rzędzie; stuknięcie od razu startuje ostatnią długość', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const praca = przycisk(page, 'Praca');
	const przerwa = przycisk(page, 'Przerwa');
	const stop = przycisk(page, 'Stop');
	await expect(page.getByRole('group', { name: 'Sterowanie' }).getByRole('button')).toHaveCount(3);
	for (const nazwa of ['Start', 'Pauza']) await expect(przycisk(page, nazwa)).toHaveCount(0);
	const ramki = await Promise.all([praca, przerwa, stop].map(async (p) => (await p.boundingBox())!));
	for (const r of ramki) {
		expect(r.height).toBeGreaterThanOrEqual(56);
		expect(Math.abs(r.y - ramki[0].y)).toBeLessThanOrEqual(3);
	}
	expect(ramki[0].x).toBeLessThan(ramki[1].x);
	expect(ramki[1].x).toBeLessThan(ramki[2].x);
	await expect(praca).toHaveAccessibleDescription('20');
	await expect(przerwa).toHaveAccessibleDescription('5');
	await expect(stop).toBeDisabled();

	await praca.click();
	await expect(page.locator('.nazwa')).toHaveText('Praca 20');
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(praca).toHaveAttribute('data-wybor', 'true');
	await expect(stop).toBeEnabled();
	await minie(page, 3);

	await przerwa.click();
	await expect(page.locator('.nazwa')).toHaveText('Przerwa 5');
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(sumaPracy(page)).toHaveText('0:03');
	await expect(praca).toHaveAttribute('data-wybor', 'false');
	await expect(przerwa).toHaveAttribute('data-wybor', 'true');

	await stop.click();
	await expect(page.getByRole('timer')).toHaveText('—');
	await expect(stop).toBeDisabled();
});

test('stuknięcie w trwający etap rozwija długości, wybór startuje ją od nowa i zostaje ostatnią długością', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const praca = przycisk(page, 'Praca');
	const opcjePracy = page.getByRole('group', { name: 'Praca' }).getByRole('button');
	const opcjePrzerwy = page.getByRole('group', { name: 'Przerwa' }).getByRole('button');
	await praca.click();
	await expect(opcjePracy).toHaveCount(0);
	await praca.click();
	await expect(praca).toHaveAttribute('aria-expanded', 'true');
	await expect(opcjePracy).toHaveCount(4);
	for (const [i, dlugosc] of ['20 min', '25 min', '30 min', 'Freestyle'].entries()) {
		await expect(opcjePracy.nth(i)).toHaveAccessibleName(`Praca ${dlugosc}`);
		await expect(opcjePracy.nth(i)).toBeInViewport({ ratio: 1 });
		const ramka = (await opcjePracy.nth(i).boundingBox())!;
		expect(ramka.height).toBeGreaterThanOrEqual(48);
		expect(ramka.width).toBeGreaterThanOrEqual(80);
	}
	await page.keyboard.press('Escape');
	await expect(opcjePracy).toHaveCount(0);
	await expect(praca).toBeFocused();
	await praca.click();
	await page.locator('.pierscien').click();
	await expect(opcjePracy).toHaveCount(0);

	await minie(page, 2);
	await etap(page, 'Praca', 30);
	await expect(page.locator('.nazwa')).toHaveText('Praca 30');
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(praca).toHaveAccessibleDescription('30');

	await minie(page, 1);
	await etap(page, 'Przerwa', 10);
	await expect(opcjePrzerwy).toHaveCount(0);
	await minie(page, 1);
	await przycisk(page, 'Stop').click();
	await praca.click();
	await expect(page.locator('.nazwa')).toHaveText('Praca 30');
	await praca.click();
	await przycisk(page, 'Praca Freestyle').click();
	await expect(praca).toHaveAccessibleDescription('Free');
	await minie(page, 1);
	await przycisk(page, 'Przerwa').click();
	await expect(page.locator('.nazwa')).toHaveText('Przerwa 10');
	await page.reload();
	await expect(praca).toHaveAccessibleDescription('Free');
	await expect(przycisk(page, 'Przerwa')).toHaveAccessibleDescription('10');
});
