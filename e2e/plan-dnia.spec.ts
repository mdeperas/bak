import { expect, test, type Page } from '@playwright/test';
import { gleboka, minie, podrobGranice, przycisk, zMenu } from './podrobki';

const SOBOTA = '2026-12-12';
const plan = (page: Page) => page.locator('.plan-dnia');
const kartaPolowy = (page: Page) => page.getByRole('region', { name: 'Przerwa po pierwszej połowie' });
const odpocznij = (page: Page) => kartaPolowy(page).getByRole('button', { name: 'Odpocznij', exact: true });
const kafelki = (page: Page) => page.getByRole('group', { name: 'Co robię w przerwie' });

async function dwaBlokiDo12(page: Page) {
	await gleboka(page);
	await minie(page, 90);
	await przycisk(page, 'Przerwa').click();
	await minie(page, 20);
	await gleboka(page);
	await minie(page, 90);
	await przycisk(page, 'Przerwa').click();
}

test('dzień z celem 13:00: postęp bloków i prognoza, po drugim bloku przerwa do 14:30 z kafelkami treningu, potem druga połowa', async ({ page }) => {
	await podrobGranice(page, `${SOBOTA}T08:40:00`, { bloki: false });
	await page.goto('');
	await expect(plan(page)).toHaveText('Do 13:00 · blok 1/2 · zdążysz · ~12:40');
	await expect(page.locator('.nazwa-blokow')).toBeHidden();
	await gleboka(page);
	await minie(page, 90);
	await przycisk(page, 'Przerwa').click();
	await expect(plan(page)).toHaveText('Do 13:00 · blok 2/2 · zdążysz · ~11:40');
	await expect(kartaPolowy(page)).toBeHidden();
	await expect(kafelki(page).locator('[data-polecany="true"]')).toHaveCount(0);
	await minie(page, 20);
	await gleboka(page);
	await minie(page, 90);
	await przycisk(page, 'Przerwa').click();

	await expect(plan(page)).toHaveText('Przerwa do 14:30 · zostało 2:30');
	await expect(kafelki(page).locator('[data-polecany="true"]')).toHaveCount(3);
	for (const nazwa of ['Trening siłowy', 'Bieg', 'Obiad / posiłek']) await expect(kafelki(page).getByRole('button', { name: nazwa, exact: true })).toHaveAttribute('data-polecany', 'true');
	await przycisk(page, 'Stop').click();
	await expect(plan(page)).toHaveText('Bloki 1–2 ✓ · czas na przerwę do 14:30');
	await expect(kartaPolowy(page)).toContainText('Trening i obiad · do 14:30');
	await expect(odpocznij(page)).toBeInViewport({ ratio: 1 });
	await odpocznij(page).click();
	await expect(przycisk(page, 'Przerwa')).toHaveAttribute('data-wybor', 'true');
	await expect(przycisk(page, 'Przerwa').locator('.dlugosc')).toHaveText('Free');
	await expect(kartaPolowy(page)).toBeHidden();

	await minie(page, 70);
	await expect(plan(page)).toHaveText('Przerwa do 14:30 · zostało 1:20');
	await gleboka(page);
	await expect(plan(page)).toHaveText('Druga połowa · dokończ robotę');
	await expect(page.locator('.odcinek-dnia[data-rodzaj="nieobecnosc"]')).toHaveCount(0);
});

test('spóźniony start: prognoza pokazuje spóźnienie na bursztynowo; dzień zaczęty po 13:00 ma zwykłe „Bloki 90 min”', async ({ page }) => {
	await podrobGranice(page, `${SOBOTA}T11:00:00`, { bloki: false });
	await page.goto('');
	await expect(plan(page)).toHaveText('Do 13:00 · blok 1/2 · spóźnienie ~120 min');
	await expect(page.locator('.plan-dnia')).toHaveAttribute('data-spoznienie', 'true');
	await minie(page, 125);
	await expect(plan(page)).toBeHidden();
	await expect(page.locator('.nazwa-blokow')).toBeVisible();
});

test('Ustawienia: godzina celu i koniec przerwy zapisują się i zmieniają plan', async ({ page }) => {
	await podrobGranice(page, `${SOBOTA}T08:40:00`, { bloki: false });
	await page.goto('');
	await zMenu(page, 'Ustawienia');
	await page.locator('[data-ustawienie="celBlokow"]').fill('12:30');
	await page.locator('[data-ustawienie="koniecPrzerwy"]').fill('15:00');
	await page.reload();
	await zMenu(page, 'Ustawienia');
	await expect(page.locator('[data-ustawienie="celBlokow"]')).toHaveValue('12:30');
	await expect(page.locator('[data-ustawienie="koniecPrzerwy"]')).toHaveValue('15:00');
	await przycisk(page, 'Wróć').last().click();
	await expect(plan(page)).toHaveText('Do 12:30 · blok 1/2 · spóźnienie ~10 min');
	await dwaBlokiDo12(page);
	await expect(plan(page)).toHaveText('Przerwa do 15:00 · zostało 3:00');
});

for (const [szerokosc, wysokosc, czcionka] of [[393, 659, 16], [393, 659, 20], [393, 568, 16], [375, 480, 16]] as const) {
	test(`karta przerwy po połowie na ${szerokosc} × ${wysokosc}${czcionka > 16 ? ', duża czcionka' : ''}: mieści się bez przewijania, „Odpocznij” ≥ 44 px`, async ({ page }) => {
		await page.setViewportSize({ width: szerokosc, height: wysokosc });
		await podrobGranice(page, `${SOBOTA}T08:40:00`, { bloki: false });
		await page.goto('');
		await page.addStyleTag({ content: `html { font-size: ${czcionka}px; }` });
		await expect(plan(page)).toBeInViewport({ ratio: 1 });
		await dwaBlokiDo12(page);
		await przycisk(page, 'Stop').click();
		await expect(kartaPolowy(page)).toBeVisible();
		await expect(page.locator('.domknij-dzien')).toBeHidden();
		expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
		await expect(plan(page)).toBeInViewport({ ratio: 1 });
		await expect(odpocznij(page)).toBeInViewport({ ratio: 1 });
		const cel = (await odpocznij(page).boundingBox())!;
		expect(Math.min(cel.width, cel.height)).toBeGreaterThanOrEqual(44);
		const karta = (await kartaPolowy(page).boundingBox())!;
		const sterowanie = (await page.getByRole('group', { name: 'Sterowanie' }).boundingBox())!;
		expect(sterowanie.y).toBeGreaterThanOrEqual(karta.y + karta.height - 0.5);
		const tekst = await page.locator('.tekst-polowy').evaluate((e) => ({ ucięty: e.scrollWidth > e.clientWidth }));
		expect(tekst.ucięty).toBe(false);
	});
}
