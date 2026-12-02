import { expect, test } from '@playwright/test';
import { arkuszKroku, etap, gleboka, minie, okolo, podrobGranice, przycisk, sumaPracy } from './podrobki';

test('na dole Głęboka, Płytka, Odpoczynek i Stop w jednym rzędzie; stuknięcie od razu startuje ostatnią długość', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const praca = przycisk(page, 'Praca');
	const przerwa = przycisk(page, 'Przerwa');
	const plytka = przycisk(page, 'Płytka');
	const stop = przycisk(page, 'Stop');
	await expect(page.getByRole('group', { name: 'Sterowanie' }).getByRole('button')).toHaveCount(4);
	for (const nazwa of ['Start', 'Pauza']) await expect(przycisk(page, nazwa)).toHaveCount(0);
	const ramki = await Promise.all([praca, plytka, przerwa, stop].map(async (p) => (await p.boundingBox())!));
	for (const r of ramki) {
		expect(r.height).toBeGreaterThanOrEqual(56);
		expect(Math.abs(r.y - ramki[0].y)).toBeLessThanOrEqual(3);
	}
	expect(ramki[0].x).toBeLessThan(ramki[1].x);
	expect(ramki[1].x).toBeLessThan(ramki[2].x);
	expect(ramki[2].x).toBeLessThan(ramki[3].x);
	await expect(praca).toHaveAccessibleDescription('krok ≤ 75 min');
	await expect(praca.locator('.dlugosc')).toHaveCount(0);
	await expect(przerwa).toHaveAccessibleDescription('5 bez ekranu');
	await expect(plytka).toHaveAccessibleDescription('spotkania');
	await expect(stop).toBeDisabled();

	await praca.click();
	await expect(arkuszKroku(page)).toBeVisible();
	await przycisk(page, 'Start').click();
	await expect(page.locator('.nazwa')).toHaveText('Głęboka');
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(praca).toHaveAttribute('data-wybor', 'true');
	await expect(stop).toBeEnabled();
	await minie(page, 3);

	await przerwa.click();
	await expect(page.locator('.nazwa')).toHaveText('Odpoczynek 5');
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(sumaPracy(page)).toHaveText('0:03');
	await expect(praca).toHaveAttribute('data-wybor', 'false');
	await expect(przerwa).toHaveAttribute('data-wybor', 'true');

	await stop.click();
	await expect(page.getByRole('timer')).toHaveText('—');
	await expect(stop).toBeDisabled();
});

test('stuknięcie w trwającą Głęboką nic nie zmienia; w trwający Odpoczynek rozwija długości, wybór startuje ją od nowa', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const praca = przycisk(page, 'Praca');
	const przerwa = przycisk(page, 'Przerwa');
	const opcjePrzerwy = page.getByRole('group', { name: 'Odpoczynek' }).getByRole('button');
	await gleboka(page);
	await minie(page, 2);
	await praca.click();
	await expect(arkuszKroku(page)).toBeHidden();
	await expect(page.getByRole('timer')).toHaveText(okolo('2:00'));

	await przerwa.click();
	await expect(opcjePrzerwy).toHaveCount(0);
	await przerwa.click();
	await expect(przerwa).toHaveAttribute('aria-expanded', 'true');
	await expect(opcjePrzerwy).toHaveCount(5);
	for (const [i, dlugosc] of ['5 min', '10 min', '15 min', '20 min', 'Freestyle'].entries()) {
		await expect(opcjePrzerwy.nth(i)).toHaveAccessibleName(`Odpoczynek ${dlugosc}`);
		await expect(opcjePrzerwy.nth(i)).toBeInViewport({ ratio: 1 });
		const ramka = (await opcjePrzerwy.nth(i).boundingBox())!;
		expect(ramka.height).toBeGreaterThanOrEqual(48);
		expect(ramka.width).toBeGreaterThanOrEqual(60);
	}
	await page.keyboard.press('Escape');
	await expect(opcjePrzerwy).toHaveCount(0);
	await expect(przerwa).toBeFocused();
	await przerwa.click();
	await page.locator('.pierscien').click();
	await expect(opcjePrzerwy).toHaveCount(0);

	await minie(page, 1);
	await etap(page, 'Przerwa', 15);
	await expect(page.locator('.nazwa')).toHaveText('Odpoczynek 15');
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(przerwa).toHaveAccessibleDescription('15 bez ekranu');
	await przerwa.click();
	await przycisk(page, 'Przerwa Freestyle').click();
	await expect(page.locator('.nazwa')).toHaveText('Odpoczynek');
	await expect(przerwa).toHaveAccessibleDescription('Free bez ekranu');
	await expect(przerwa.locator('.dlugosc')).toHaveCSS('font-family', /apple-system|system-ui|BlinkMacSystemFont/);
});

test('Płytka: bez długości i kroku, żółta, drugie stuknięcie nic nie zmienia; „?” tłumaczy trzy rodzaje', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const plytka = przycisk(page, 'Płytka');
	await plytka.click();
	await expect(page.locator('.nazwa')).toHaveText('Płytka');
	await expect(page.locator('.karta-kroku')).toBeHidden();
	await plytka.click();
	await expect(page.getByRole('group', { name: 'Płytka' }).getByRole('button')).toHaveCount(0);
	await expect(page.locator('.postep')).toHaveCSS('stroke', /rgb\(249, 202, 16\)/);
	await minie(page, 12);
	await expect(page.locator('[data-suma="plytka"]')).toHaveText('0:12');
	await przycisk(page, 'Co robią przyciski').click();
	const pomoc = page.getByRole('dialog', { name: 'Trzy rodzaje czasu' });
	await expect(pomoc).toContainText('Głęboka');
	await expect(pomoc).toContainText('Płytka');
	await expect(pomoc).toContainText('Odpoczynek/ruch');
	await przycisk(page, 'Rozumiem').click();
	await expect(pomoc).toBeHidden();
});
