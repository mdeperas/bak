import { expect, test } from '@playwright/test';
import { CZERWONY, minie, odcinkiPaska, okolo, podrobGranice, przycisk, sumaPracy, sumaPrzerw, ZIELONY, zMenu } from './podrobki';

const ms = (godzina: string) => new Date(`2026-11-30T${godzina}:00+01:00`).getTime();

const ZAPIS_Z_236D253 = JSON.stringify({
	wersja: 1,
	dni: {
		'2026-11-30': {
			odcinki: [
				{ rodzaj: 'praca', minuty: 25, start: ms('08:00'), koniec: ms('08:25') },
				{ rodzaj: 'przerwa', minuty: 5, start: ms('08:25'), koniec: ms('08:30') },
				{ rodzaj: 'praca', minuty: 30, start: ms('08:30'), koniec: ms('09:00') }
			],
			dolewki: 0
		}
	},
	etap: { rodzaj: 'praca', minuty: 25, start: ms('09:50'), zasygnalizowany: false },
	ostatni: { rodzaj: 'praca', minuty: 25 }
});

test('stan dnia zapisany przez poprzednią wersję trwa dalej po aktualizacji', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T10:00:00');
	await page.addInitScript((zapis) => localStorage.setItem('bak.stan', zapis), ZAPIS_Z_236D253);
	await page.goto('');
	await expect(page.locator('.nazwa')).toHaveText('Gleboka 25');
	await expect(page.getByRole('timer')).toHaveText(okolo('10:00'));
	await expect(sumaPracy(page)).toHaveText('1:05');
	await expect(sumaPrzerw(page)).toHaveText('0:05');
	const odcinki = await odcinkiPaska(page, 1);
	expect(odcinki.map((o) => o.rodzaj)).toEqual(['praca', 'przerwa', 'praca', 'praca']);
	expect(odcinki.map((o) => [CZERWONY.test(o.kolor), ZIELONY.test(o.kolor)])).toEqual([
		[true, false],
		[false, true],
		[true, false],
		[true, false]
	]);
	expect(odcinki.map((o) => Math.round(o.szerokosc * 110))).toEqual([25, 5, 30, 10]);

	await minie(page, 5);
	await expect(page.getByRole('timer')).toHaveText(okolo('15:00'));
	await expect(sumaPracy(page)).toHaveText('1:10');

	const zapis = JSON.parse((await page.evaluate(() => localStorage.getItem('bak.stan')))!);
	expect(zapis).toEqual(JSON.parse(ZAPIS_Z_236D253));
	expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('bak.stan.nieczytelny')))).toEqual([]);

	await przycisk(page, 'Stop').click();
	await zMenu(page, 'Tydzień');
	await expect(page.getByText(/^Głęboka: 0 domkniętych kroków · 1:10/)).toBeVisible();
});
