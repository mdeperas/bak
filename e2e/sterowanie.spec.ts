import { expect, test } from '@playwright/test';
import { etap, minie, okolo, podrobGranice, przycisk } from './podrobki';

test('„Praca” i „Przerwa” rozwijają długości, wybór od razu startuje, stuknięcie obok, ponowne i Esc zwijają', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const praca = przycisk(page, 'Praca');
	const przerwa = przycisk(page, 'Przerwa');
	const opcjePracy = page.getByRole('group', { name: 'Praca' }).getByRole('button');
	const opcjePrzerwy = page.getByRole('group', { name: 'Przerwa' }).getByRole('button');
	await expect(praca).toHaveAttribute('aria-expanded', 'false');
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
	await praca.click();
	await expect(opcjePracy).toHaveCount(0);
	await expect(page.getByRole('timer')).toHaveText('—');

	await praca.click();
	await page.locator('.pierscien').click();
	await expect(opcjePracy).toHaveCount(0);

	await przerwa.click();
	await expect(opcjePrzerwy).toHaveCount(3);
	for (const [i, dlugosc] of ['5 min', '10 min', 'Freestyle'].entries()) await expect(opcjePrzerwy.nth(i)).toHaveAccessibleName(`Przerwa ${dlugosc}`);
	await praca.click();
	await expect(opcjePrzerwy).toHaveCount(0);
	await expect(opcjePracy).toHaveCount(4);
	await page.keyboard.press('Escape');
	await expect(opcjePracy).toHaveCount(0);
	await expect(praca).toBeFocused();

	await etap(page, 'Praca', 30);
	await expect(opcjePracy).toHaveCount(0);
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(page.locator('.nazwa')).toHaveText('Praca 30');
	await expect(praca).toHaveAttribute('data-trwa', 'true');
	await etap(page, 'Przerwa', 5);
	await expect(page.locator('.nazwa')).toHaveText('Przerwa 5');
	await expect(praca).toHaveAttribute('data-trwa', 'false');
	await expect(przerwa).toHaveAttribute('data-trwa', 'true');
});

test('▶ ⏸ ■: ikony bez napisów, aktywne tylko gdy mają sens, ▶ wznawia pauzę i powtarza ostatni etap', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const start = przycisk(page, 'Start');
	const pauza = przycisk(page, 'Pauza');
	const stop = przycisk(page, 'Stop');
	const aktywne = async (oczekiwane: [boolean, boolean, boolean]) => {
		for (const [i, p] of [start, pauza, stop].entries()) {
			if (oczekiwane[i]) await expect(p).toBeEnabled();
			else await expect(p).toBeDisabled();
			const wyglad = await p.evaluate((e) => {
				const s = getComputedStyle(e);
				return { przezroczystosc: parseFloat(s.opacity), wypelnienie: s.backgroundImage, ramka: s.borderTopStyle };
			});
			expect(wyglad.przezroczystosc).toBe(1);
			if (oczekiwane[i]) expect(wyglad).toMatchObject({ wypelnienie: expect.stringContaining('gradient'), ramka: 'solid' });
			else expect(wyglad).toMatchObject({ wypelnienie: 'none', ramka: 'dashed' });
		}
	};
	for (const p of [start, pauza, stop]) {
		await expect(p).toHaveText('');
		await expect(p.locator('svg')).toBeVisible();
	}
	await aktywne([false, false, false]);

	await etap(page, 'Przerwa', 10);
	await aktywne([false, true, true]);
	await minie(page, 2);
	await pauza.click();
	await expect(page.locator('.nazwa')).toHaveText('Pauza');
	await aktywne([true, false, true]);
	await minie(page, 5);
	await expect(page.getByRole('timer')).toHaveText(okolo('2:00'));

	await start.click();
	await expect(page.locator('.nazwa')).toHaveText('Przerwa 10');
	await aktywne([false, true, true]);
	await minie(page, 1);
	await expect(page.getByRole('timer')).toHaveText(okolo('3:00'));

	await stop.click();
	await expect(page.getByRole('timer')).toHaveText('—');
	await aktywne([true, false, false]);
	await page.reload();
	await aktywne([true, false, false]);
	await start.click();
	await expect(page.locator('.nazwa')).toHaveText('Przerwa 10');
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
});
