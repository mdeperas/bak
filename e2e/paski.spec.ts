import { expect, test, type Page } from '@playwright/test';
import { blok, etap, gleboka, minie, opisyPaskow, PASKI_IPHONE_SE, podrobGranice, przycisk, sumaPracy, udajPaskiTelefonu, zMenu, extraBlok } from './podrobki';

const paski = (page: Page) => page.getByRole('list', { name: 'Bloki' }).getByRole('button');

async function zArkusza(page: Page, akcja: string) {
	await page.getByRole('dialog').getByRole('button', { name: akcja, exact: true }).click();
	await expect(page.getByRole('dialog')).toBeHidden();
}

async function sprawdzOpisyIWysokosciPaskow(page: Page, liczba: number, aktywny: number) {
	await page.waitForFunction(() =>
		document.getAnimations().every((a) => !(a instanceof CSSTransition && a.transitionProperty === 'height') && !(a instanceof CSSAnimation && a.effect?.getTiming().iterations !== Infinity))
	);
	const wysokosci: number[] = [];
	for (let i = 0; i < liczba; i++) {
		const opis = opisyPaskow(page).nth(i);
		await opis.scrollIntoViewIfNeeded();
		await expect(opis).toBeInViewport({ ratio: 1 });
		expect(await opis.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
		expect(parseFloat(await opis.evaluate((e) => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(11);
		const tor = (await page.locator('.pasek-bloku').nth(i).locator('.tor').boundingBox())!;
		const ramkaOpisu = (await opis.boundingBox())!;
		expect(ramkaOpisu.x).toBeGreaterThanOrEqual(tor.x + tor.width);
		wysokosci.push(tor.height);
	}
	const nieaktywne = wysokosci.filter((_, i) => i !== aktywny);
	expect(wysokosci[aktywny]).toBeGreaterThanOrEqual(Math.max(...nieaktywne) * 1.25);
	expect(Math.min(...nieaktywne)).toBeGreaterThanOrEqual(8);
}

test('obok paska ile pracy zrobione w bloku, zrobiony blok ✓ z godzinami; arkusz bez przełącznika zostało/zużyte', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await expect(opisyPaskow(page)).toHaveText(['0:00', '0:00', '0:00']);

	await etap(page, 'Praca', 30);
	await minie(page, 95);
	await extraBlok(page);
	await expect(opisyPaskow(page)).toHaveText(['1:35', '0:00', '0:00', '0:00']);
	await etap(page, 'Praca', 30);
	await minie(page, 5);
	await expect(opisyPaskow(page)).toHaveText(['✓ 8:00–9:35', '0:05', '0:00', '0:00']);
	await expect(paski(page).nth(1)).toHaveAccessibleName('Blok 2: w toku, praca 0:05 z 1:30');
	await expect(paski(page).nth(3)).toHaveAccessibleName('Extra blok 4: czeka, praca 0:00 z 1:30');
	await sprawdzOpisyIWysokosciPaskow(page, 4, 1);
	const tor = (await page.locator('.pasek-bloku').nth(3).locator('.tor').boundingBox())!;
	expect(tor.width).toBeGreaterThanOrEqual(200);

	await paski(page).nth(2).click();
	await expect(page.getByRole('dialog', { name: 'Blok 3' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Oznacz jako wykonany' })).toBeDisabled();
	await expect(page.getByRole('button', { name: 'Popraw czas…' })).toBeDisabled();
	await expect(page.getByRole('dialog').getByRole('button', { name: /Pokaż/ })).toHaveCount(0);
	await expect(page.locator('#arkusz-bloku .podpowiedz-arkusza')).toHaveText('Najpierw zatrzymaj etap ■');
	await zArkusza(page, 'Anuluj');
	await expect(paski(page).nth(2)).toBeFocused();

	await minie(page, 10);
	await expect(opisyPaskow(page).nth(1)).toHaveText('0:15');
	await expect(sumaPracy(page)).toHaveText('1:50');

	await paski(page).nth(3).focus();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('dialog', { name: 'Extra blok 4' })).toBeVisible();
	await zArkusza(page, 'Anuluj');

	await page.reload();
	await expect(opisyPaskow(page)).toHaveText(['✓ 8:00–9:35', '0:15', '0:00', '0:00']);
});

test('iPhone 15 z ekranu początkowego: rozwinięte bloki z opisami, aktywny wyższy, zegar czytelny także przy 6 paskach', async ({ page }) => {
	await page.setViewportSize({ width: 393, height: 852 });
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await udajPaskiTelefonu(page);
	await sprawdzOpisyIWysokosciPaskow(page, 3, 0);
	await extraBlok(page, 3);
	await etap(page, 'Praca', 30);
	await minie(page, 125);
	await expect(opisyPaskow(page)).toHaveText(['2:05', '0:00', '0:00', '0:00', '0:00', '0:00']);
	await sprawdzOpisyIWysokosciPaskow(page, 6, 0);
	const pierscien = (await page.locator('.pierscien svg').boundingBox())!;
	expect(pierscien.width).toBeGreaterThanOrEqual(200);
	expect(pierscien.height).toBeGreaterThanOrEqual(80);
	await expect(page.getByRole('timer')).toHaveAttribute('data-duch', '888:88');
	expect(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('40px DSEG7') && [...document.fonts].some((f) => f.family.includes('DSEG7') && f.status === 'loaded')))).toBe(true);
	expect(parseFloat(await page.getByRole('timer').evaluate((e) => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(36);
	await page.locator('.bloki-dnia > summary').click();
	await expect(page.getByRole('list', { name: 'Bloki' })).toBeHidden();
	expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
});

test('niski ekran 480 px: opis przy każdym z 6 pasków, nic nie przycięte', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 480 });
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await extraBlok(page, 3);
	await etap(page, 'Praca', 25);
	await minie(page, 90);
	await etap(page, 'Praca', 25);
	await minie(page, 5);
	await expect(opisyPaskow(page)).toHaveText(['✓ 8:00–9:30', '0:05', '0:00', '0:00', '0:00', '0:00'], { useInnerText: true });
	await sprawdzOpisyIWysokosciPaskow(page, 6, 1);
});

test('oś dnia to 8 h obecności od pierwszego zadania; czas po Stop przesuwa koniec dnia', async ({ page }) => {
	await podrobGranice(page, '2026-12-02T09:00:00', { bloki: false });
	await page.goto('');
	await gleboka(page);
	await minie(page, 60);
	await expect(page.getByRole('img', { name: 'Oś dnia 9:00–17:00, teraz 10:00, ruch 13:00, koniec obecności 17:00, obecność 1:00 z 8:00' })).toBeVisible();
	await przycisk(page, 'Stop').click();
	await minie(page, 30);
	await gleboka(page);
	await minie(page, 10);
	await expect(page.locator('.podpis-osi')).toHaveText(['9:00', '+ 🍳', '🏃 13:00', 'koniec 17:30']);
	await expect(page.locator('.odcinek-dnia[data-rodzaj="nieobecnosc"]')).toHaveCount(1);
});

test('bloki 90 min domyślnie zwinięte pod osią dnia, rozwinięcie zostaje po przeładowaniu', async ({ page }) => {
	await podrobGranice(page, '2026-12-02T10:00:00', { bloki: false });
	await page.goto('');
	const bloki = page.getByRole('list', { name: 'Bloki' });
	await expect(bloki).toBeHidden();
	await expect(page.getByRole('img', { name: 'Oś dnia 10:00–18:00, teraz 10:00, ruch 13:00, koniec obecności 18:00' })).toBeVisible();
	await expect(page.locator('.podpis-osi')).toHaveText(['10:00', '+ 🍳', '🏃 13:00', 'koniec 18:00']);
	await page.locator('.bloki-dnia > summary').click();
	await expect(bloki).toBeVisible();
	await page.reload();
	await expect(bloki).toBeVisible();
});


test('375 × 667 z 6 blokami: każdy pasek ma cel ≥ 44 px, lista przewija się w karcie, strona nie, a ostatni blok da się stuknąć', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 667 });
	await podrobGranice(page, '2026-12-02T10:00:00');
	await page.goto('');
	await udajPaskiTelefonu(page, PASKI_IPHONE_SE);
	await gleboka(page);
	await minie(page, 20);
	await extraBlok(page, 3);
	await expect(paski(page)).toHaveCount(6);
	for (const p of await paski(page).all()) expect((await p.boundingBox())!.height).toBeGreaterThanOrEqual(44);
	expect(await page.locator('.bak').evaluate((k) => k.scrollHeight - k.clientHeight)).toBeGreaterThan(0);
	expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(667);
	await blok(page, 6).getByRole('button').click();
	await expect(page.getByRole('dialog', { name: 'Extra blok 6' })).toBeVisible();
	expect(await page.evaluate(() => [document.documentElement.scrollHeight, scrollY])).toEqual([667, 0]);
});
