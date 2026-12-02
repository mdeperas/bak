import { expect, test, type Page } from '@playwright/test';
import { gleboka, minie, podrobGranice, przycisk, udajPaskiTelefonu } from './podrobki';

const min = 60_000;
const rytmWyspa = (page: Page) => page.evaluate(() => window.rytmWyspa?.());

test('rytmWyspa(): blok 2 po nadwyżce ma pełne 1:30, krok z celem i liczbą domkniętych, bez zmian w zapisie', async ({ page }) => {
	await page.setViewportSize({ width: 393, height: 852 });
	await podrobGranice(page, '2026-12-01T08:00:00');
	await page.goto('');
	await udajPaskiTelefonu(page);
	expect(await rytmWyspa(page)).toMatchObject({ wersja: 1, etap: null, blok: { numer: 1, pojemnoscMs: 90 * min, pracaMs: 0 } });

	await gleboka(page, 'Raport gotowy');
	await minie(page, 100);
	await przycisk(page, 'Stop').click();
	await minie(page, 1);
	await gleboka(page);
	await minie(page, 47);

	const zapisy = () => page.evaluate(() => [localStorage.getItem('bak.stan'), localStorage.getItem('bak.akceptacja')]);
	const przed = await zapisy();
	const w = await rytmWyspa(page);
	expect(await zapisy()).toEqual(przed);
	expect(w).toMatchObject({
		wersja: 1,
		etap: { rodzaj: 'praca', celMin: null, pauzaOd: null, przekroczony: false, zaakceptowany: false },
		blok: { numer: 2, pojemnoscMs: 90 * min, trwa: true },
		dzien: { celMs: 270 * min, domknieteKroki: 0 },
		krok: { cel: 'Raport gotowy', faza: 'zwolnij' }
	});
	expect(Math.floor(w!.blok.pracaMs / min)).toBe(47);
	expect(Math.floor(w!.dzien.pracaMs / min)).toBe(147);
	await expect(page.getByRole('button', { name: 'Akceptuję' })).toBeHidden();
});
