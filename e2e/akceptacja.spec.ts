import { expect, test } from '@playwright/test';
import { dopisek, etap, gleboka, JASNY, minie, PASKI_IPHONE_15, PASKI_IPHONE_SE, podrobGranice, przycisk, udajPaskiTelefonu } from './podrobki';

test('po celu „Wyłącz miganie” zatrzymuje miganie do końca etapu, także po przeładowaniu; nowy etap znowu miga', async ({ page }) => {
	await page.setViewportSize({ width: 393, height: 852 });
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const akceptuj = przycisk(page, 'Wyłącz miganie');
	const postep = page.locator('.postep');

	await etap(page, 'Przerwa', 20);
	await minie(page, 10);
	await expect(akceptuj).toBeHidden();
	await page.locator('.pierscien').click();
	await expect(page.locator('#glowny')).toHaveAttribute('data-zaakceptowany', 'false');

	await minie(page, 11);
	await expect(akceptuj).toBeVisible();
	for (const e of [dopisek(page), postep]) await expect(e).toHaveCSS('animation-name', 'miganie');
	const [przycisku, cyfr] = await Promise.all([akceptuj, page.getByRole('timer')].map(async (e) => (await e.boundingBox())!));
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

for (const [rozmiar, paski] of [[{ width: 393, height: 852 }, PASKI_IPHONE_15], [{ width: 375, height: 667 }, PASKI_IPHONE_SE], [{ width: 375, height: 480 }, undefined]] as const) {
	test(`po czasie z otwartymi blokami na ${rozmiar.width} × ${rozmiar.height}: cyfry, „+M:SS” i przycisk (potem nazwa) mieszczą się w ramce zegara, nic na siebie nie wchodzi`, async ({ page }) => {
		await page.setViewportSize(rozmiar);
		await podrobGranice(page, '2026-12-02T08:40:00');
		await page.goto('');
		if (paski) await udajPaskiTelefonu(page, paski);
		await gleboka(page);
		await minie(page, 82);
		await przycisk(page, 'Przerwa').click();
		await minie(page, 28);
		const wRamce = async (oczekiwane: string[]) => {
			await page.locator('.pierscien').evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
			const { wnetrze, elementy } = await page.locator('.pierscien').evaluate((p) => {
				const r = p.getBoundingClientRect();
				const wnetrze = { left: r.left + r.width * 0.045, right: r.right - r.width * 0.045, top: r.top + r.height * 0.09, bottom: r.bottom - r.height * 0.09 };
				const elementy = [...p.querySelectorAll('.srodek > *')]
					.filter((e) => getComputedStyle(e).display !== 'none')
					.map((e) => {
						const { left, right, top, bottom } = e.getBoundingClientRect();
						return { klasa: e.className, left, right, top, bottom };
					});
				return { wnetrze, elementy };
			});
			expect(elementy.map((e) => e.klasa)).toEqual(oczekiwane);
			for (const [i, e] of elementy.entries()) {
				expect(e.left, e.klasa).toBeGreaterThanOrEqual(wnetrze.left);
				expect(e.right, e.klasa).toBeLessThanOrEqual(wnetrze.right);
				expect(e.top, e.klasa).toBeGreaterThanOrEqual(wnetrze.top);
				expect(e.bottom, e.klasa).toBeLessThanOrEqual(wnetrze.bottom);
				for (const b of elementy.slice(i + 1)) expect(Math.max(b.left - e.right, b.top - e.bottom), `${e.klasa} | ${b.klasa}`).toBeGreaterThanOrEqual(0);
			}
		};
		await wRamce(['cyfry', 'dopisek', 'akceptuj']);
		await przycisk(page, 'Wyłącz miganie').click();
		await wRamce(['cyfry', 'dopisek', 'nazwa']);
	});
}
