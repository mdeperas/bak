import { expect, test, type Page } from '@playwright/test';
import { etap, minie, podrobGranice, udajPaskiTelefonu, zMenu } from './podrobki';

const paski = (page: Page) => page.getByRole('list', { name: 'Bloki' }).getByRole('button');
const czasy = (page: Page) => page.locator('.czas-paska');

async function zArkusza(page: Page, akcja: string) {
	await page.getByRole('dialog').getByRole('button', { name: akcja, exact: true }).click();
	await expect(page.getByRole('dialog')).toBeHidden();
}

async function sprawdzCzasyIWysokosciPaskow(page: Page, liczba: number, aktywny: number) {
	await page.waitForFunction(() =>
		document.getAnimations().every((a) => !(a instanceof CSSTransition && a.transitionProperty === 'height') && !(a instanceof CSSAnimation && a.effect?.getTiming().iterations !== Infinity))
	);
	const wysokosci: number[] = [];
	for (let i = 0; i < liczba; i++) {
		const czas = czasy(page).nth(i);
		await expect(czas).toBeInViewport({ ratio: 1 });
		expect(await czas.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
		const tor = (await page.locator('.pasek-bloku').nth(i).locator('.tor').boundingBox())!;
		const tekst = (await czas.evaluate((e) => {
			const zakres = document.createRange();
			zakres.selectNodeContents(e);
			const { left, top, right, bottom } = zakres.getBoundingClientRect();
			return { left, top, right, bottom };
		}))!;
		expect(tekst.left).toBeGreaterThanOrEqual(tor.x);
		expect(tekst.right).toBeLessThanOrEqual(tor.x + tor.width);
		expect(tekst.top).toBeGreaterThanOrEqual(tor.y - 0.5);
		expect(tekst.bottom).toBeLessThanOrEqual(tor.y + tor.height + 0.5);
		wysokosci.push(tor.height);
	}
	const nieaktywne = wysokosci.filter((_, i) => i !== aktywny);
	expect(wysokosci[aktywny]).toBeGreaterThanOrEqual(Math.max(...nieaktywne) * 1.25);
	expect(Math.min(...nieaktywne)).toBeGreaterThanOrEqual(18);
}

test('każdy pasek pokazuje czas, który został, arkusz paska przełącza wszystkie na zużyte i z powrotem', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await expect(czasy(page)).toHaveText(['1:30 zostało', '1:30 zostało', '1:30 zostało']);

	await etap(page, 'Praca', 30);
	await minie(page, 95);
	await zMenu(page, '+1,5 h extra blok');
	await expect(czasy(page)).toHaveText(['8:00–9:30', '1:25 zostało', '1:30 zostało', '1:30 zostało']);
	await expect(paski(page).nth(1)).toHaveAccessibleName('Blok 2: w toku, 1:25 zostało');
	await sprawdzCzasyIWysokosciPaskow(page, 4, 1);
	for (let i = 0; i < 4; i++) {
		expect(parseFloat(await czasy(page).nth(i).evaluate((e) => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(12);
	}
	const tor = (await page.locator('.pasek-bloku').nth(1).locator('.tor').boundingBox())!;
	expect(tor.width).toBeGreaterThanOrEqual(200);

	await paski(page).nth(2).click();
	await expect(page.getByRole('dialog', { name: 'Blok 3' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Oznacz jako wykonany' })).toBeDisabled();
	await expect(page.getByRole('button', { name: 'Popraw czas…' })).toBeDisabled();
	await expect(page.locator('#arkusz-bloku .podpowiedz-arkusza')).toHaveText('Najpierw zatrzymaj etap ■');
	await zArkusza(page, 'Anuluj');
	await expect(czasy(page).nth(1)).toHaveText('1:25 zostało');
	await expect(paski(page).nth(2)).toBeFocused();
	await paski(page).nth(2).click();
	await zArkusza(page, 'Pokaż zużyte');
	await expect(czasy(page)).toHaveText(['8:00–9:30', '0:05 zużyte', '0:00 zużyte', '0:00 zużyte']);
	await expect(paski(page).nth(1)).toHaveAccessibleName('Blok 2: w toku, 0:05 zużyte');
	await minie(page, 10);
	await expect(czasy(page).nth(1)).toHaveText('0:15 zużyte');
	expect(await page.evaluate(() => localStorage.getItem('bak.stan'))).not.toContain('zuzyte');

	await paski(page).nth(2).click();
	await zArkusza(page, 'Pokaż zostało');
	await expect(czasy(page)).toHaveText(['8:00–9:30', '1:15 zostało', '1:30 zostało', '1:30 zostało']);

	await paski(page).nth(3).focus();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('dialog', { name: 'Extra blok 4' })).toBeVisible();
	await zArkusza(page, 'Pokaż zużyte');
	await expect(czasy(page).nth(3)).toHaveText('0:00 zużyte');

	await page.reload();
	await expect(czasy(page).nth(1)).toHaveText('1:15 zostało');
});

test('iPhone 15 z ekranu początkowego: czas w paskach, aktywny wyższy, pierścień duży także przy 6 paskach', async ({ page }) => {
	await page.setViewportSize({ width: 393, height: 852 });
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await udajPaskiTelefonu(page);
	await sprawdzCzasyIWysokosciPaskow(page, 3, 0);
	for (let i = 0; i < 3; i++) await zMenu(page, '+1,5 h extra blok');
	await etap(page, 'Praca', 30);
	await minie(page, 125);
	await expect(czasy(page)).toHaveText(['8:00–9:30', '0:55 zostało', '1:30 zostało', '1:30 zostało', '1:30 zostało', '1:30 zostało']);
	await sprawdzCzasyIWysokosciPaskow(page, 6, 1);
	const pierscien = (await page.locator('.pierscien svg').boundingBox())!;
	expect(pierscien.width).toBeGreaterThanOrEqual(200);
	expect(pierscien.height).toBeGreaterThanOrEqual(140);
	await expect(page.getByRole('timer')).toHaveAttribute('data-duch', '888:88');
	expect(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('40px DSEG7') && [...document.fonts].some((f) => f.family.includes('DSEG7') && f.status === 'loaded')))).toBe(true);
	expect(parseFloat(await page.getByRole('timer').evaluate((e) => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(44);
	expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
});

test('niski ekran 480 px: czas ze słowem w każdym z 6 pasków, nic nie przycięte, bez przewijania', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 480 });
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	for (let i = 0; i < 3; i++) await zMenu(page, '+1,5 h extra blok');
	await etap(page, 'Praca', 25);
	await minie(page, 95);
	await expect(czasy(page)).toHaveText(['8:00–9:30', '1:25 zostało', '1:30 zostało', '1:30 zostało', '1:30 zostało', '1:30 zostało'], { useInnerText: true });
	await sprawdzCzasyIWysokosciPaskow(page, 6, 1);
	expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
	await paski(page).nth(1).click();
	await zArkusza(page, 'Pokaż zużyte');
	await expect(czasy(page).nth(1)).toHaveText('0:05 zużyte', { useInnerText: true });
	await sprawdzCzasyIWysokosciPaskow(page, 6, 1);
	await expect(paski(page).nth(1)).toHaveAccessibleName('Blok 2: w toku, 0:05 zużyte');
});
