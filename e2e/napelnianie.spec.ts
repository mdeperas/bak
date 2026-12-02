import { expect, test, type Page } from '@playwright/test';
import { blok, CZERWONY, etap, minie, odcinkiPaska, podrobGranice, przycisk, sumaPracy, sumaPrzerw, udajPaskiTelefonu, wstrzymajZapisem, ZIELONY, zMenu } from './podrobki';

const zrzuty = process.env.BAK_QA;
const zrzut = async (page: Page, nazwa: string) => void (zrzuty && (await page.screenshot({ path: `${zrzuty}/${nazwa}.png` })));
const suma = (page: Page, pozycja: 'gleboka' | 'plytka' | 'przerwy') => page.locator(`.podsumowanie [data-pozycja="${pozycja}"]`);
const dlugaPrzerwa = (page: Page, poBloku: number) => blok(page, poBloku).locator('.dluga-przerwa');

async function telefon(page: Page, czas: string) {
	await page.setViewportSize({ width: 393, height: 852 });
	await podrobGranice(page, czas);
	await page.goto('');
	await udajPaskiTelefonu(page);
}

test('pusty pasek pokazuje szablon: praca 30, przerwa 10, praca 30, przerwa 10, praca 30 z wyraźnymi granicami', async ({ page }) => {
	await telefon(page, '2026-11-30T08:00:00');
	const tor = (await blok(page, 1).locator('.tor').boundingBox())!;
	const sloty = await blok(page, 1).locator('.slot').evaluateAll((e) =>
		e.map((s) => ({ rodzaj: (s as HTMLElement).dataset.rodzaj, ...s.getBoundingClientRect().toJSON(), ramka: getComputedStyle(s).borderTopWidth, styl: getComputedStyle(s).borderTopStyle }))
	);
	expect(sloty.map((s) => s.rodzaj)).toEqual(['praca', 'przerwa', 'praca', 'przerwa', 'praca']);
	expect(sloty.map((s) => Math.round(((s.x - tor.x) / tor.width) * 110))).toEqual([0, 30, 40, 70, 80]);
	expect(sloty.map((s) => Math.round((s.width / tor.width) * 110))).toEqual([30, 10, 30, 10, 30]);
	expect(sloty.every((s) => s.ramka === '1px')).toBe(true);
	expect(sloty.map((s) => s.styl)).toEqual(['solid', 'dashed', 'solid', 'dashed', 'solid']);
	const podzialki = await blok(page, 1).locator('.podzialka').evaluateAll((e) => e.map((p) => p.getBoundingClientRect().x + p.getBoundingClientRect().width / 2));
	expect(podzialki.map((x) => Math.round(((x - tor.x) / tor.width) * 110))).toEqual([30, 40, 70, 80]);
	await expect(dlugaPrzerwa(page, 1)).toHaveAccessibleName('Długa przerwa po bloku 1: 0:00, plan 20–30 min');
	await expect(dlugaPrzerwa(page, 1).locator('.opis-przerwy')).toHaveText('20–30 min');
	await expect(dlugaPrzerwa(page, 2).locator('.opis-przerwy')).toBeHidden();
	await expect(dlugaPrzerwa(page, 3)).toBeHidden();
	await zrzut(page, 'napelnianie-pusty');
});

test('podsumowanie w jednej linii rośnie na żywo, zera ukryte, trwający rodzaj w kolorze, zwykła czcionka', async ({ page }) => {
	await telefon(page, '2026-11-30T08:00:00');
	await expect(page.locator('.pusty-dzien')).toHaveText('Dziś jeszcze nic');
	for (const p of ['gleboka', 'plytka', 'przerwy'] as const) await expect(suma(page, p)).toBeHidden();
	await expect(page.locator('.podsumowanie')).not.toHaveCSS('font-family', /DSEG/);
	await etap(page, 'Praca', 25);
	await minie(page, 7);
	await expect(page.locator('.pusty-dzien')).toBeHidden();
	await expect(sumaPracy(page)).toHaveText('0:07');
	await expect(suma(page, 'gleboka')).toHaveAttribute('data-trwa', 'true');
	await expect(suma(page, 'plytka')).toBeHidden();
	await minie(page, 1);
	await expect(sumaPracy(page)).toHaveText('0:08');

	await etap(page, 'Przerwa', 5);
	await minie(page, 3);
	await expect(sumaPracy(page)).toHaveText('0:08');
	await expect(sumaPrzerw(page)).toHaveText('0:03');
	await expect(suma(page, 'przerwy')).toHaveAttribute('data-trwa', 'true');
	await expect(suma(page, 'gleboka')).toHaveAttribute('data-trwa', 'false');
	await expect(page.locator('.podsumowanie')).toHaveAccessibleName('Dziś: głęboka 0:08 · odpocz. 0:03');
	const wysokosc = (await page.locator('.podsumowanie').boundingBox())!.height;
	expect(wysokosc).toBeLessThan(2 * parseFloat(await page.locator('.podsumowanie').evaluate((e) => getComputedStyle(e).lineHeight)));
	const odcinki = await odcinkiPaska(page, 1);
	expect(odcinki.map((o) => o.rodzaj)).toEqual(['praca', 'przerwa']);
	expect(odcinki[1].kolor).toMatch(ZIELONY);
	await wstrzymajZapisem(page);
	await expect(suma(page, 'przerwy')).toHaveAttribute('data-trwa', 'false');
	await przycisk(page, 'Stop').click();
	await expect(przycisk(page, 'Stop')).toBeDisabled();
	await zrzut(page, 'napelnianie-sumy');
});


test('po bloku 90 min długa przerwa między paskami napełnia się na zielono i pokazuje czas, od 20 min wystarczy', async ({ page }) => {
	await telefon(page, '2026-11-30T08:00:00');
	await etap(page, 'Praca', 30);
	await minie(page, 92);
	await etap(page, 'Przerwa', 10);
	await minie(page, 12);
	const przerwa = dlugaPrzerwa(page, 1);
	await expect(przerwa).toHaveAccessibleName('Długa przerwa po bloku 1: 0:12, plan 20–30 min');
	await expect(przerwa.locator('.opis-przerwy')).toHaveText('0:12');
	await expect(przerwa).toHaveAttribute('data-trwa', 'true');
	await expect(przerwa.locator('.wypelnienie-przerwy')).toHaveCSS('background-color', ZIELONY);
	const tor = (await przerwa.locator('.tor-przerwy').boundingBox())!;
	const wypelnienie = (await przerwa.locator('.wypelnienie-przerwy').boundingBox())!;
	expect(wypelnienie.width / tor.width).toBeCloseTo(12 / 30, 1);
	const torBloku = (await blok(page, 1).locator('.tor').boundingBox())!;
	expect(tor.y).toBeGreaterThan(torBloku.y + torBloku.height);
	expect(tor.y + tor.height).toBeLessThan((await blok(page, 2).locator('.tor').boundingBox())!.y);
	expect(await odcinkiPaska(page, 2)).toEqual([]);
	await expect(sumaPrzerw(page)).toHaveText('0:12');
	await zrzut(page, 'napelnianie-dluga-przerwa');
	await minie(page, 9);
	await expect(przerwa).toHaveAttribute('data-wystarczy', 'true');
	await etap(page, 'Praca', 25);
	await minie(page, 1);
	await expect(przerwa).toHaveAttribute('data-trwa', 'false');
	await expect(przerwa.locator('.opis-przerwy')).toHaveText('0:21');
	expect((await odcinkiPaska(page, 2)).map((o) => o.rodzaj)).toEqual(['praca']);
});

test('Tydzień: praca na czerwono, przerwy na zielono', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Praca', 30);
	await minie(page, 30);
	await etap(page, 'Przerwa', 10);
	await minie(page, 10);
	await przycisk(page, 'Stop').click();
	await zMenu(page, 'Tydzień');
	const dzis = page.getByRole('list', { name: 'Dni' }).getByRole('listitem').first();
	await expect(dzis).toHaveAccessibleName('Pn: głęboka 0 domkniętych kroków, 30 min, płytka 0 min, przerwy 10 min');
	await expect(dzis.locator('.czesc.plan')).toHaveCSS('background-image', CZERWONY);
	await expect(dzis.locator('.czesc.przerwy')).toHaveCSS('background-image', ZIELONY);
	await expect(dzis.locator('.czesc.przerwy')).not.toHaveCSS('height', '0px');
});
