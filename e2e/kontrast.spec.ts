import { expect, test, type Locator } from '@playwright/test';
import { etap, minie, podrobGranice, przycisk, zMenu } from './podrobki';

type Rgba = [number, number, number, number];

const kolor = (css: string): Rgba => {
	const [r, g, b, a = 1] = css.match(/[\d.]+/g)!.map(Number);
	return [r, g, b, a];
};
const naTle = ([r, g, b, a]: Rgba, tlo: Rgba): Rgba => [r * a + tlo[0] * (1 - a), g * a + tlo[1] * (1 - a), b * a + tlo[2] * (1 - a), 1];
const luminancja = ([r, g, b]: Rgba) => {
	const kanal = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
	return 0.2126 * kanal(r) + 0.7152 * kanal(g) + 0.0722 * kanal(b);
};
const kontrast = (a: Rgba, b: Rgba) => {
	const [jasny, ciemny] = [luminancja(a), luminancja(b)].sort((x, y) => y - x);
	return (jasny + 0.05) / (ciemny + 0.05);
};
const CZERN: Rgba = [0, 0, 0, 1];

async function wyglad(p: Locator) {
	const s = await p.evaluate((e) => {
		let nieprzezroczystosc = 1;
		for (let el: Element | null = e; el; el = el.parentElement) nieprzezroczystosc *= parseFloat(getComputedStyle(el).opacity);
		const styl = getComputedStyle(e);
		const ikona = e.querySelector('svg');
		return {
			nieprzezroczystosc,
			tlo: styl.backgroundColor,
			obraz: styl.backgroundImage,
			ramka: styl.borderTopColor,
			znak: ikona ? getComputedStyle(ikona).fill : styl.color
		};
	});
	const tlo = naTle(kolor(s.tlo), CZERN);
	const przyciemnij = ([r, g, b, a]: Rgba): Rgba => [r, g, b, a * s.nieprzezroczystosc];
	const ramka = przyciemnij(kolor(s.ramka));
	return {
		...s,
		kontrastZnaku: kontrast(naTle(przyciemnij(kolor(s.znak)), tlo), tlo),
		kontrastRamki: Math.min(...[CZERN, tlo].map((pod) => kontrast(naTle(ramka, pod), pod)))
	};
}

async function sprawdzNieaktywny(p: Locator) {
	await expect(p).toBeDisabled();
	const w = await wyglad(p);
	expect(w.kontrastZnaku, 'ikona nieaktywnego przycisku na jego tle').toBeGreaterThanOrEqual(3);
	expect(w.kontrastRamki, 'kontur nieaktywnego przycisku na czarnym tle i na jego wypełnieniu').toBeGreaterThanOrEqual(3);
	return w;
}

test('▶ ⏸ ■ nieaktywne: kontur i ikona co najmniej 3:1, wyraźnie inne niż aktywne', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const [start, pauza, stop] = ['Start', 'Pauza', 'Stop'].map((n) => przycisk(page, n));
	for (const p of [start, pauza, stop]) await sprawdzNieaktywny(p);

	await etap(page, 'Praca', 25);
	const wylaczonyStart = await sprawdzNieaktywny(start);
	for (const p of [pauza, stop]) {
		const w = await wyglad(p);
		expect(w.nieprzezroczystosc).toBe(1);
		expect(w.obraz).not.toBe('none');
		expect(w.kontrastZnaku).toBeGreaterThanOrEqual(4.5);
	}
	expect(wylaczonyStart.obraz).toBe('none');

	await page.locator('.przycisk-paska').first().click();
	await sprawdzNieaktywny(page.getByRole('dialog').getByRole('button', { name: 'Oznacz jako wykonany' }));
	await page.keyboard.press('Escape');

	await minie(page, 1);
	await pauza.click();
	await sprawdzNieaktywny(pauza);
	expect((await wyglad(start)).obraz).not.toBe('none');

	await stop.click();
	for (const p of [pauza, stop]) await sprawdzNieaktywny(p);

	await zMenu(page, 'Tydzień');
	await sprawdzNieaktywny(page.getByRole('button', { name: 'Następny tydzień' }));
});

test('róg, „Dziś” i czas do końca bloku: napisy i liczby co najmniej 4,5:1 na tle karty', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Praca', 25);
	await minie(page, 3);
	const LCD: Rgba = [11, 16, 13, 1];
	for (const selektor of ['.sesja .nazwa-sumy', '.numer-sesji', '[data-sesja]', '.cel-sesji', '.naglowek-dnia', '.dzien-sumy .nazwa-sumy', '.dzien-sumy .lcd', '.cel-dnia', '.podpis-do-konca', '.czas-do-konca']) {
		for (const e of await page.locator(selektor).all()) {
			const { znak, tla } = await e.evaluate((el) => {
				const tla: string[] = [];
				for (let x: Element | null = el; x && !x.classList.contains('bak') && !x.classList.contains('etap'); x = x.parentElement) tla.push(getComputedStyle(x).backgroundColor);
				return { znak: getComputedStyle(el).color, tla };
			});
			const tlo = tla.reverse().reduce((pod, t) => naTle(kolor(t), pod), LCD);
			expect(kontrast(naTle(kolor(znak), tlo), tlo), selektor).toBeGreaterThanOrEqual(4.5);
		}
	}
});
