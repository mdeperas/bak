import { expect, test } from '@playwright/test';
import { dopisek, etap, JASNY, minie, podrobGranice, przycisk } from './podrobki';

test('po celu „Akceptuję” zatrzymuje miganie do końca etapu, także po przeładowaniu; nowy etap znowu miga', async ({ page }) => {
	await page.setViewportSize({ width: 393, height: 852 });
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const akceptuj = przycisk(page, 'Akceptuję');
	const postep = page.locator('.postep');

	await etap(page, 'Praca', 20);
	await minie(page, 10);
	await expect(akceptuj).toBeHidden();
	await page.locator('.pierscien').click();
	await expect(page.locator('#glowny')).toHaveAttribute('data-zaakceptowany', 'false');

	await minie(page, 11);
	await expect(akceptuj).toBeVisible();
	for (const e of [dopisek(page), postep]) await expect(e).toHaveCSS('animation-name', 'miganie');
	const [przycisku, cyfr, doKonca] = await Promise.all([akceptuj, page.getByRole('timer'), page.locator('.do-konca-bloku')].map(async (e) => (await e.boundingBox())!));
	expect(doKonca.y + doKonca.height).toBeLessThanOrEqual(cyfr.y);
	expect(przycisku.y).toBeGreaterThanOrEqual(cyfr.y + cyfr.height);
	await akceptuj.click();
	await expect(akceptuj).toBeHidden();
	for (const e of [dopisek(page), postep]) await expect(e).toHaveCSS('animation-name', 'none');
	await expect(postep).toHaveCSS('stroke', JASNY);
	const licznik = await page.getByRole('timer').textContent();
	await minie(page, 1);
	await expect(page.getByRole('timer')).not.toHaveText(licznik!);
	await expect(dopisek(page)).toHaveText(/^\+2:\d\d$/);

	await page.reload();
	await expect(dopisek(page)).toHaveText(/^\+\d+:\d\d$/);
	await expect(akceptuj).toBeHidden();
	for (const e of [dopisek(page), postep]) await expect(e).toHaveCSS('animation-name', 'none');

	await etap(page, 'Przerwa', 5);
	await minie(page, 6);
	await expect(akceptuj).toBeVisible();
	await expect(postep).toHaveCSS('animation-name', 'miganie');
	await page.locator('.pierscien').click({ position: { x: 200, y: 110 } });
	await expect(akceptuj).toBeHidden();
	await expect(postep).toHaveCSS('animation-name', 'none');
});
