import { expect, test } from '@playwright/test';
import { etap, minie, podrobGranice, pozycjaMenu, przycisk, zMenu } from './podrobki';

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
	await expect(page.getByRole('menuitem')).toHaveText(['Tydzień', '+1,5 h extra blok', 'Popraw czas bloku', 'Resetuj dzień']);
	await expect(pozycjaMenu(page, 'Tydzień')).toBeFocused();
	await page.keyboard.press('ArrowDown');
	await expect(pozycjaMenu(page, '+1,5 h extra blok')).toBeFocused();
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
	await page.locator('.pierscien').click();
	await expect(page.getByRole('menu')).toBeHidden();
	await menu.click();
	await menu.click();
	await expect(page.getByRole('menu')).toBeHidden();
});

test('menu: extra blok, cofnięcie tylko gdy się da, reset z potwierdzeniem, Tydzień i powrót', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const zostalo = page.locator('.zostalo b');
	await zMenu(page, '+1,5 h extra blok');
	await expect(page.getByRole('menu')).toBeHidden();
	await expect(przycisk(page, 'Menu')).toBeFocused();
	await expect(zostalo).toHaveText('6 h');
	await przycisk(page, 'Menu').click();
	await expect(page.getByRole('menuitem')).toHaveText(['Tydzień', '+1,5 h extra blok', 'Cofnij extra blok', 'Popraw czas bloku', 'Resetuj dzień']);
	await pozycjaMenu(page, 'Cofnij extra blok').click();
	await expect(zostalo).toHaveText('4 h 30 min');

	await etap(page, 'Praca', 20);
	await minie(page, 1);
	let pytanie = '';
	page.once('dialog', (d) => {
		pytanie = d.message();
		void d.dismiss();
	});
	await zMenu(page, 'Resetuj dzień');
	expect(pytanie).toBe('Resetować dzień? Dzisiejsza praca, extra bloki i trwający etap znikną.');
	await expect(page.getByText('zużyte 1 min')).toBeVisible();
	page.once('dialog', (d) => void d.accept());
	await zMenu(page, 'Resetuj dzień');
	await expect(page.getByText('zużyte 0 min', { exact: true })).toBeVisible();
	await expect(page.getByRole('timer')).toHaveText('—');

	await zMenu(page, 'Tydzień');
	await expect(page.getByRole('heading', { name: 'Tydzień' })).toBeVisible();
	await przycisk(page, 'Wróć').click();
	await expect(przycisk(page, 'Menu')).toBeFocused();
	await expect(page.getByRole('menu')).toBeHidden();
});
