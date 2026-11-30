import { expect, test, type Page } from '@playwright/test';
import { dopisek, etap, minie, nagranie, okolo, podrobGranice, pozycjaMenu, przycisk, udajPaskiTelefonu, zMenu } from './podrobki';

const zostalo = (page: Page) => page.locator('.zostalo b');
const blok = (page: Page, numer: number) => page.getByRole('list', { name: 'Bloki' }).getByRole('listitem').nth(numer - 1);
const pasek = (page: Page, numer: number) => blok(page, numer).getByRole('button');
const paliwo = (page: Page, numer: number) =>
	blok(page, numer).evaluate((li) => li.querySelector('.paliwo')!.getBoundingClientRect().width / li.querySelector('.tor')!.getBoundingClientRect().width);

test('praca liczy w górę, pika raz przy celu, liczy dalej z nadwyżką na czerwono i zjada bak', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await expect(zostalo(page)).toHaveText('4 h 30 min');
	await expect(page.getByText('zużyte 0 min')).toBeVisible();
	await expect(page.getByRole('list', { name: 'Bloki' }).getByRole('listitem')).toHaveCount(3);

	await etap(page, 'Praca', 25);
	await expect(page.locator('.nazwa')).toHaveText('Praca 25');
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(pasek(page, 1)).toHaveAccessibleName('Blok 1: w toku, 1:30 zostało');
	await expect(blok(page, 1).locator('.podpis')).toHaveText('1');
	await minie(page, 10);
	await expect(page.getByRole('timer')).toHaveText(okolo('10:00'));
	expect(await paliwo(page, 1)).toBeCloseTo(80 / 90, 2);
	await expect(zostalo(page)).toHaveText('4 h 20 min');
	expect((await nagranie(page)).sygnaly).toEqual([]);

	await minie(page, 10);
	await expect(page.getByRole('status')).toHaveText('');
	expect((await nagranie(page)).sygnaly).toEqual([]);
	await minie(page, 12);
	await expect(page.getByRole('timer')).toHaveText(okolo('32:00'));
	await expect(dopisek(page)).toHaveText(okolo('+7:00'));
	await expect(page.getByRole('timer')).toHaveCSS('color', /rgb\(2\d\d, \d+, \d+\)/);
	await expect(page.getByText('zużyte 32 min')).toBeVisible();
	expect((await nagranie(page)).sygnaly).toEqual(['praca']);
	expect((await nagranie(page)).trzymania).toBeGreaterThan(0);

	await etap(page, 'Przerwa', 5);
	await minie(page, 6);
	await expect(page.getByText('zużyte 32 min')).toBeVisible();
	expect((await nagranie(page)).sygnaly).toEqual(['praca', 'przerwa']);

	await expect(pasek(page, 1)).toHaveAccessibleName('Blok 1: zaczęty, 0:58 zostało');
	await przycisk(page, 'Stop').click();
	await expect(page.getByRole('timer')).toHaveText('—');
	await expect(przycisk(page, 'Stop')).toBeDisabled();
	await expect(pasek(page, 1)).toHaveAccessibleName('Blok 1: zaczęty, 0:58 zostało');
	expect((await nagranie(page)).puszczenia).toBeGreaterThan(0);
});

test('etap przeżywa zamknięcie apki i liczy od startu, bez drugiego sygnału', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Praca', 20);
	await minie(page, 21);
	expect((await nagranie(page)).sygnaly).toEqual(['praca']);
	await expect(page.getByRole('status')).toHaveText('');
	await page.reload();
	await minie(page, 1);
	await expect(page.getByRole('timer')).toHaveText(okolo('22:00'));
	await expect(dopisek(page)).toHaveText(okolo('+2:00'));
	await expect(page.locator('.nazwa')).toHaveText('Praca 20 · po czasie');
	expect((await nagranie(page)).sygnaly).toEqual([]);
});

test('po bloku 90 min podpowiada dużą przerwę i ostrzega przy krótszej, ale pracę zaczyna', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Praca', 30);
	await minie(page, 90);
	await expect(page.getByRole('status')).toHaveText('Blok zrobiony. Czas na dużą przerwę');
	await etap(page, 'Przerwa', 10);
	await expect(page.getByRole('status')).toHaveText('Duża przerwa: jeszcze 20 min');
	await expect(blok(page, 1)).toHaveAttribute('data-stan', 'zrobiony');
	await minie(page, 10);
	await etap(page, 'Praca', 25);
	await expect(page.getByRole('status')).toHaveText('Przerwa po bloku za krótka: 10 z 20 min');
	await expect(page.getByRole('timer')).toHaveText(okolo('0:00'));
	await expect(blok(page, 2)).toHaveAttribute('data-stan', 'trwa');
});

test('paski: jeden na blok w swoim kolorze, schodzą płynnie w pracy, extra dochodzi na pomarańczowo', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	const lista = page.getByRole('list', { name: 'Bloki' }).getByRole('listitem');
	await expect(lista.locator('.podpis')).toHaveText(['1', '2', '3']);
	const kolory = await lista.evaluateAll((li) => li.map((e) => getComputedStyle(e.querySelector('.paliwo')!).backgroundImage));
	expect(new Set(kolory).size).toBe(3);
	for (let i = 1; i <= 3; i++) {
		await expect(blok(page, i)).toBeInViewport();
		expect(await paliwo(page, i)).toBe(1);
		const ramka = (await blok(page, i).locator('.tor').boundingBox())!;
		expect(ramka.width).toBeGreaterThanOrEqual(200);
		expect(ramka.height).toBeGreaterThanOrEqual(8);
	}

	await etap(page, 'Praca', 30);
	await page.clock.runFor(30_000);
	const poPolMinucie = await paliwo(page, 1);
	expect(poPolMinucie).toBeLessThan(1);
	expect(poPolMinucie).toBeGreaterThan(0.99);
	await expect(blok(page, 1)).toHaveAttribute('data-stan', 'trwa');
	await expect(blok(page, 1).locator('.tor')).not.toHaveCSS('box-shadow', 'none');
	await expect(blok(page, 2).locator('.tor')).toHaveCSS('box-shadow', 'none');

	await zMenu(page, '+1,5 h extra blok');
	await expect(blok(page, 4).locator('.podpis')).toHaveText('extra');
	await expect(pasek(page, 4)).toHaveAccessibleName('Extra blok 4: czeka, 1:30 zostało');
	await expect(blok(page, 4)).toBeInViewport();
	await expect(blok(page, 4).locator('.paliwo')).toHaveCSS('background-image', /rgb\(2[45]\d, 1[3-6]\d, \d{2}\)/);
	await minie(page, 90);
	expect(await paliwo(page, 1)).toBe(0);
	await expect(pasek(page, 1)).toHaveAccessibleName('Blok 1: zrobiony, 8:00–9:30');
	expect(await paliwo(page, 2)).toBeCloseTo(89.5 / 90, 2);
	await etap(page, 'Przerwa', 10);
	const wPrzerwie = await paliwo(page, 2);
	await minie(page, 5);
	expect(await paliwo(page, 2)).toBeCloseTo(wPrzerwie, 3);
	await expect(pasek(page, 2)).toHaveAccessibleName(/^Blok 2: zaczęty, 1:\d\d zostało$/);
});

test('+1,5 h dolewa extra bloki wielokrotnie, cofnięcie do zużycia, reset czyści dzień po potwierdzeniu', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await przycisk(page, 'Menu').click();
	await expect(pozycjaMenu(page, 'Cofnij extra blok')).toBeHidden();
	await page.keyboard.press('Escape');
	await zMenu(page, '+1,5 h extra blok');
	await zMenu(page, '+1,5 h extra blok');
	await zMenu(page, '+1,5 h extra blok');
	await expect(zostalo(page)).toHaveText('9 h');
	await zMenu(page, 'Cofnij extra blok');
	await expect(zostalo(page)).toHaveText('7 h 30 min');
	await expect(page.locator('.pasek-bloku[data-extra="true"]')).toHaveCount(2);
	await expect(blok(page, 5)).toBeVisible();
	await etap(page, 'Praca', 30);
	await minie(page, 359);
	await przycisk(page, 'Menu').click();
	await expect(pozycjaMenu(page, 'Cofnij extra blok')).toBeVisible();
	await minie(page, 2);
	await expect(pozycjaMenu(page, 'Cofnij extra blok')).toBeHidden();
	await page.keyboard.press('Escape');
	await przycisk(page, 'Stop').click();

	let pytanie = '';
	page.once('dialog', (d) => {
		pytanie = d.message();
		void d.dismiss();
	});
	await zMenu(page, 'Resetuj dzień');
	expect(pytanie).toBe('Resetować dzień? Dzisiejsza praca, extra bloki i trwający etap znikną.');
	await expect(zostalo(page)).toHaveText('1 h 29 min');
	page.once('dialog', (d) => void d.accept());
	await zMenu(page, 'Resetuj dzień');
	await expect(zostalo(page)).toHaveText('4 h 30 min');
	await expect(page.getByRole('list', { name: 'Bloki' }).getByRole('listitem')).toHaveCount(3);

	await etap(page, 'Praca', 20);
	await minie(page, 1);
	await expect(page.getByText('zużyte 1 min')).toBeVisible();
	page.once('dialog', (d) => void d.accept());
	await zMenu(page, 'Resetuj dzień');
	await expect(page.getByText('zużyte 0 min', { exact: true })).toBeVisible();
	await expect(page.getByRole('timer')).toHaveText('—');
	await expect(pasek(page, 1)).toHaveAccessibleName('Blok 1: czeka, 1:30 zostało');
});

test('o północy bak sam wraca do pełna, praca po północy idzie na nowy dzień', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T23:00:00');
	await page.goto('');
	await etap(page, 'Praca', 30);
	await minie(page, 40);
	await expect(zostalo(page)).toHaveText('3 h 50 min');
	await minie(page, 25);
	await expect(zostalo(page)).toHaveText('4 h 25 min');
	await expect(page.getByRole('timer')).toHaveText(okolo('65:00'));
	await expect(dopisek(page)).toHaveText(okolo('+35:00'));
});

for (const [opis, rozmiar, paskiTelefonu] of [
	['iPhone 15', undefined, false],
	['iPhone 15 z ekranu początkowego', { width: 393, height: 852 }, true],
	['niski ekran 480 px', { width: 375, height: 480 }, false]
] as const) {
	test(`${opis}: ekran główny z 6 paskami, otwartą Pracą i menu mieści się bez przewijania, przyciski mają co najmniej 44 pt`, async ({ page }) => {
		if (rozmiar) await page.setViewportSize(rozmiar);
		await podrobGranice(page, '2026-11-30T08:00:00');
		await page.goto('');
		if (paskiTelefonu) await udajPaskiTelefonu(page);
		await expect(zostalo(page)).toHaveText('4 h 30 min');
		for (let i = 0; i < 3; i++) await zMenu(page, '+1,5 h extra blok');
		await etap(page, 'Praca', 25);
		await minie(page, 1);
		const przewijanie = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
		expect(await przewijanie()).toBeLessThanOrEqual(0);
		for (let i = 1; i <= 6; i++) {
			await expect(blok(page, i)).toBeInViewport();
			const tor = (await blok(page, i).locator('.tor').boundingBox())!;
			expect(tor.width).toBeGreaterThanOrEqual(rozmiar && rozmiar.height < 640 ? 50 : 200);
			expect(tor.height).toBeGreaterThanOrEqual(8);
		}
		const widoczneMaja44pt = async () => {
			for (const p of await page.locator('#glowny button:visible').all()) {
				await expect(p).toBeInViewport({ ratio: 1 });
				expect((await p.boundingBox())!.height).toBeGreaterThanOrEqual(44);
			}
		};
		await widoczneMaja44pt();
		await przycisk(page, 'Praca').click();
		await widoczneMaja44pt();
		expect(await przewijanie()).toBeLessThanOrEqual(0);
		await przycisk(page, 'Menu').click();
		await expect(pozycjaMenu(page, 'Cofnij extra blok')).toBeVisible();
		await widoczneMaja44pt();
		expect(await przewijanie()).toBeLessThanOrEqual(0);
	});
}
