import { expect, test } from '@playwright/test';
import { etap, minie, podrobGranice, pozycjaMenu, przycisk, sumaPracy, zMenu } from './podrobki';

test('menu ☰ zamiast przycisków: dostępność, Esc, stuknięcie obok, klawisze strzałek', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const menu = przycisk(page, 'Menu');
	await expect(page.getByRole('button', { name: /Tydzień|Resetuj|1,5 h|extra/ })).toHaveCount(0);
	await expect(menu).toHaveAttribute('aria-haspopup', 'menu');
	await expect(menu).toHaveAttribute('aria-expanded', 'false');
	const naglowek = (await page.locator('#glowny > .pasek').boundingBox())!;
	const ramkaMenu = (await menu.boundingBox())!;
	expect(ramkaMenu.x + ramkaMenu.width).toBeGreaterThan(naglowek.x + naglowek.width - 2);
	expect(ramkaMenu.height).toBeGreaterThanOrEqual(44);

	await menu.click();
	await expect(menu).toHaveAttribute('aria-expanded', 'true');
	await expect(page.getByRole('menu')).toBeVisible();
	await expect(page.getByRole('menuitem')).toHaveText(['Tydzień', 'Domknij dzień', 'Trening dziś: bez treningu', 'Ustawienia', 'Popraw czas bloku', 'Przenieś dane', 'Resetuj dzień']);
	await expect(pozycjaMenu(page, 'Tydzień')).toBeFocused();
	await page.keyboard.press('ArrowDown');
	await expect(pozycjaMenu(page, 'Domknij dzień')).toBeFocused();
	await page.keyboard.press('ArrowUp');
	await page.keyboard.press('ArrowUp');
	await expect(pozycjaMenu(page, 'Resetuj dzień')).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('menu')).toBeHidden();
	await expect(menu).toHaveAttribute('aria-expanded', 'false');
	await expect(menu).toBeFocused();

	await menu.click();
	await page.keyboard.press('End');
	await page.keyboard.press('Alt+Tab');
	await expect(page.getByRole('menu')).toBeHidden();
	await expect(menu).toHaveAttribute('aria-expanded', 'false');

	await menu.click();
	await page.mouse.click(4, 400);
	await expect(page.getByRole('menu')).toBeHidden();
	await menu.click();
	await menu.click();
	await expect(page.getByRole('menu')).toBeHidden();
});

test('menu: trening dziś przełącza rodzaj, reset z potwierdzeniem, Tydzień i powrót', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await zMenu(page, 'Trening dziś: bez treningu');
	await expect(page.getByRole('menu')).toBeVisible();
	await expect(pozycjaMenu(page, 'Trening dziś: bieg')).toBeFocused();
	await pozycjaMenu(page, 'Trening dziś: bieg').click();
	await expect(pozycjaMenu(page, 'Trening dziś: siłowe')).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('menu')).toBeHidden();
	await expect(przycisk(page, 'Menu')).toBeFocused();

	await etap(page, 'Praca', 20);
	await minie(page, 1);
	let pytanie = '';
	page.once('dialog', (d) => {
		pytanie = d.message();
		void d.dismiss();
	});
	await zMenu(page, 'Resetuj dzień');
	expect(pytanie).toBe('Resetować dzień? Dzisiejsza praca, czytanie, ruch, siłowy i posiłki znikną, razem z trwającym etapem i dzisiejszym stoperem.');
	await expect(sumaPracy(page)).toHaveText('0:01');
	page.once('dialog', (d) => void d.accept());
	await zMenu(page, 'Resetuj dzień');
	await expect(sumaPracy(page)).toHaveText('0:00');
	await expect(page.getByRole('timer')).toHaveText('—');

	await zMenu(page, 'Tydzień');
	await expect(page.getByRole('heading', { name: 'Tydzień' })).toBeVisible();
	await przycisk(page, 'Wróć').click();
	await expect(przycisk(page, 'Menu')).toBeFocused();
	await expect(page.getByRole('menu')).toBeHidden();
});

for (const szerokosc of [393, 375]) {
	test(`Ustawienia i Domknięcie dnia na ${szerokosc} px: nic nie wystaje w bok, pola i przyciski ≥ 44 px`, async ({ page }) => {
		await page.setViewportSize({ width: szerokosc, height: 667 });
		await podrobGranice(page, '2026-12-30T08:40:00');
		await page.goto('');
		for (const [pozycja, ekran] of [['Ustawienia', '#ustawienia'], ['Domknij dzień', '#domkniecie']] as const) {
			await zMenu(page, pozycja);
			const widok = page.locator(ekran);
			const { prawaKrawedz, pola } = await widok.evaluate((e) => ({
				prawaKrawedz: e.getBoundingClientRect().right - parseFloat(getComputedStyle(e).paddingRight),
				pola: [...e.querySelectorAll('button, select, textarea, input:not([type="checkbox"])')].map((p) => {
					const { right, height, width } = p.getBoundingClientRect();
					return { opis: p.getAttribute('aria-label') ?? p.textContent, right, height, width };
				})
			}));
			for (const p of pola) {
				expect(p.right, `${pozycja}: „${p.opis}” w granicach ekranu`).toBeLessThanOrEqual(prawaKrawedz + 0.5);
				expect(Math.min(p.height, p.width), `${pozycja}: „${p.opis}” do trafienia kciukiem`).toBeGreaterThanOrEqual(44);
			}
			await widok.getByRole('button', { name: 'Wróć', exact: true }).click();
		}
	});
}

test('Ustawienia: ✕ kroku rytuału działa od razu po wpisaniu godziny w innym polu', async ({ page }) => {
	await podrobGranice(page, '2026-12-31T08:40:00');
	await page.goto('');
	await zMenu(page, 'Ustawienia');
	const domkniecie = page.locator('[data-ustawienie="domkniecie"]');
	const kroki = page.locator('.kroki-rytualu li');
	const przed = await kroki.count();
	await domkniecie.focus();
	await page.keyboard.press('ArrowUp');
	await przycisk(page, 'Usuń krok 1').click();
	await expect(kroki).toHaveCount(przed - 1);
	await expect(domkniecie).toHaveValue('17:30');
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bak.ustawienia')!).domkniecie)).toBe('17:30');
});
