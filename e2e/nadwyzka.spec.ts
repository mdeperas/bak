import { expect, test, type Page } from '@playwright/test';
import { blok, celDnia, etap, minie, odcinkiPaska, opisyPaskow, podrobGranice, przycisk, sumaPracy, udajPaskiTelefonu, zMenu } from './podrobki';

const sesja = (page: Page) => page.locator('.sesja');
const pasek = (page: Page, numer: number) => blok(page, numer).getByRole('button');
const szerokoscToru = (page: Page, numer: number) => blok(page, numer).locator('.tor').evaluate((e) => (e as HTMLElement).offsetWidth);

async function telefon(page: Page) {
	await page.setViewportSize({ width: 393, height: 852 });
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await udajPaskiTelefonu(page);
}

test('blok 1 z 1:40: nadwyżka zostaje w nim, paski 2 i 3 mają po 1:25, a pasek 2 jest pusty', async ({ page }) => {
	await telefon(page);
	await etap(page, 'Praca', 30);
	await minie(page, 100);
	await expect(sesja(page)).toHaveText('Praca 1 +0:10 / 1:30');
	await expect(page.locator('.do-konca-bloku')).toHaveText('blok pełny');
	await expect(pasek(page, 2)).toHaveAccessibleName('Blok 2: czeka, praca 0:00 z 1:30');

	await przycisk(page, 'Stop').click();
	await expect(pasek(page, 1)).toHaveAccessibleName('Blok 1: zrobiony, 8:00–9:40');
	await expect(pasek(page, 2)).toHaveAccessibleName('Blok 2: czeka, praca 0:00 z 1:25');
	await expect(pasek(page, 3)).toHaveAccessibleName('Blok 3: czeka, praca 0:00 z 1:25');
	await expect(sesja(page)).toHaveText('Praca 2 1:25 / 1:25');
	await expect(sumaPracy(page)).toHaveText('1:40');
	await expect(celDnia(page)).toHaveText('/ 4:30');
	expect((await odcinkiPaska(page, 1)).map((o) => o.rodzaj)).toEqual(['praca']);
	expect(await odcinkiPaska(page, 2)).toEqual([]);
	expect((await szerokoscToru(page, 2)) / (await szerokoscToru(page, 1))).toBeCloseTo(85 / 90, 2);

	await minie(page, 1);
	await etap(page, 'Praca', 30);
	await minie(page, 2);
	await expect(page.locator('.do-konca-bloku')).toHaveText(/^do końca bloku 83:\d\d$/);
	await expect(sesja(page)).toHaveText('Praca 2 1:23 / 1:25');
	await expect(opisyPaskow(page)).toHaveText(['✓ 8:00–9:40', '0:02', '0:00']);
	await przycisk(page, 'Stop').click();

	await zMenu(page, 'Popraw czas bloku');
	const okno = page.getByRole('dialog', { name: 'Popraw czas bloku' });
	await expect(okno.getByRole('combobox')).toHaveValue('1');
	await expect(okno.getByLabel('Praca w bloku (min)')).toHaveAttribute('max', '85');
	await okno.getByRole('combobox').selectOption({ label: 'Blok 1' });
	await expect(okno.getByLabel('Praca w bloku (min)')).toHaveValue('100');
	await expect(okno.getByLabel('Praca w bloku (min)')).toHaveAttribute('max', '100');
	await okno.getByRole('button', { name: 'Anuluj' }).click();

	await page.reload();
	await expect(pasek(page, 2)).toHaveAccessibleName('Blok 2: zaczęty, praca 0:02 z 1:25');
});

test('3 extra bloki na iPhonie 15: godziny zrobionych bloków i podpis „extra” nie są ucięte ani nie wchodzą na pasek', async ({ page }) => {
	await telefon(page);
	for (let i = 0; i < 3; i++) await zMenu(page, '+1,5 h extra blok');
	await page.clock.fastForward((3 * 60 - 5) * 60_000);
	for (let i = 0; i < 4; i++) {
		await etap(page, 'Praca', 30);
		await minie(page, 90);
	}
	await etap(page, 'Praca', 30);
	await minie(page, 5);
	await expect(opisyPaskow(page).nth(3)).toHaveText(/^✓ \d\d:\d\d–\d\d:\d\d$/);
	await expect(blok(page, 5)).toHaveAttribute('data-aktywny', 'true');
	for (let i = 1; i <= 6; i++) {
		const opis = blok(page, i).locator('.opis-paska');
		const podpis = blok(page, i).locator('.podpis');
		const tor = (await blok(page, i).locator('.tor').boundingBox())!;
		expect(await opis.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
		await expect(opis).toBeInViewport({ ratio: 1 });
		expect((await podpis.boundingBox())!.x + (await podpis.boundingBox())!.width).toBeLessThanOrEqual(tor.x);
		expect((await opis.boundingBox())!.x).toBeGreaterThanOrEqual(tor.x + tor.width);
		expect(await blok(page, i).locator('.tor').evaluate((e) => (e as HTMLElement).offsetWidth)).toBeGreaterThanOrEqual(200);
	}
});

test('„Akceptuję” ma cel dotyku co najmniej 44 pt', async ({ page }) => {
	await telefon(page);
	await etap(page, 'Praca', 20);
	await minie(page, 21);
	const akceptuj = page.getByRole('button', { name: 'Akceptuję' });
	await expect(akceptuj).toBeVisible();
	const ramka = (await akceptuj.boundingBox())!;
	const srodek = { x: ramka.x + ramka.width / 2, y: ramka.y + ramka.height / 2 };
	const trafione = await page.evaluate(
		({ x, y }) => [[0, -21.5], [0, 21.5], [-21.5, 0], [21.5, 0]].map(([dx, dy]) => (document.elementFromPoint(x + dx, y + dy)?.closest('.akceptuj') ?? null) !== null),
		srodek
	);
	expect(trafione).toEqual([true, true, true, true]);
	await page.mouse.click(srodek.x, srodek.y + 21);
	await expect(akceptuj).toBeHidden();
	await expect(page.locator('#glowny')).toHaveAttribute('data-zaakceptowany', 'true');
});
