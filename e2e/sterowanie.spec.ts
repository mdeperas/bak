import { expect, test } from '@playwright/test';
import { etap, minie, podrobGranice, przycisk } from './podrobki';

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
	await expect(opcjePracy).toHaveCount(3);
	for (const [i, minuty] of [20, 25, 30].entries()) {
		await expect(opcjePracy.nth(i)).toHaveAccessibleName(`Praca ${minuty} min`);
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
	await expect(opcjePrzerwy).toHaveCount(2);
	await expect(opcjePrzerwy.first()).toHaveAccessibleName('Przerwa 5 min');
	await praca.click();
	await expect(opcjePrzerwy).toHaveCount(0);
	await expect(opcjePracy).toHaveCount(3);
	await page.keyboard.press('Escape');
	await expect(opcjePracy).toHaveCount(0);
	await expect(praca).toBeFocused();

	await etap(page, 'Praca', 30);
	await expect(opcjePracy).toHaveCount(0);
	await expect(page.getByRole('timer')).toHaveText('30:00');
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
	await expect(page.getByRole('timer')).toHaveText(/^(8:00|7:59)$/);

	await start.click();
	await expect(page.locator('.nazwa')).toHaveText('Przerwa 10');
	await aktywne([false, true, true]);
	await minie(page, 1);
	await expect(page.getByRole('timer')).toHaveText(/^(7:00|6:59)$/);

	await stop.click();
	await expect(page.getByRole('timer')).toHaveText('—');
	await aktywne([true, false, false]);
	await page.reload();
	await aktywne([true, false, false]);
	await start.click();
	await expect(page.locator('.nazwa')).toHaveText('Przerwa 10');
	await expect(page.getByRole('timer')).toHaveText('10:00');
});
