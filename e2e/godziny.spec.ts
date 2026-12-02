import { expect, test, type Locator, type Page } from '@playwright/test';
import { etap, minie, odcinkiPaska, opisyPaskow, podrobGranice, przycisk, udajPaskiTelefonu, wstrzymajZapisem, ZIELONY } from './podrobki';

const paski = (page: Page) => page.getByRole('list', { name: 'Bloki' }).getByRole('button');
const czasy = opisyPaskow;
const zrzuty = process.env.BAK_QA;

async function zrzut(page: Page, nazwa: string) {
	if (zrzuty) await page.screenshot({ path: `${zrzuty}/${nazwa}.png` });
}

const pola = { Start: 'start', Koniec: 'koniec', Praca: 'praca', 'Przerwy i pauzy': 'przerwy' } as const;
const pole = (okno: Locator, nazwa: keyof typeof pola) => okno.locator(`[data-pole="${pola[nazwa]}"]`);

async function dzienZPauzaIPrzerwa(page: Page) {
	await etap(page, 'Praca', 30);
	await minie(page, 20);
	await wstrzymajZapisem(page);
	await minie(page, 5);
	await przycisk(page, 'Praca').click();
	await minie(page, 40);
	await etap(page, 'Przerwa', 10);
	await minie(page, 10);
	await etap(page, 'Praca', 30);
	await minie(page, 30);
	await etap(page, 'Praca', 30);
	await minie(page, 5);
}

test('zakończony blok ma ✓ z „9:05–10:50” i nie jest zielony, stuknięcie pokazuje etapy i pauzę, stan przeżywa przeładowanie', async ({ page }) => {
	await page.setViewportSize({ width: 393, height: 852 });
	await podrobGranice(page, '2026-11-30T09:05:00');
	await page.goto('');
	await udajPaskiTelefonu(page);
	await dzienZPauzaIPrzerwa(page);

	await expect(czasy(page)).toHaveText(['✓ 9:05–10:50', '0:05', '0:00']);
	await expect(paski(page).first()).toHaveAccessibleName('Blok 1: zrobiony, 9:05–10:50');
	await expect(czasy(page).first()).toHaveCSS('color', 'rgb(255, 255, 255)');
	await expect(page.locator('.pasek-bloku').first().locator('.tor')).not.toHaveCSS('background-color', ZIELONY);
	expect((await odcinkiPaska(page, 1)).map((o) => o.rodzaj)).toEqual(['praca', 'praca', 'przerwa', 'praca']);
	await zrzut(page, 'zakonczony-pasek');

	await paski(page).first().click();
	const okno = page.getByRole('dialog', { name: 'Blok 1' });
	await expect(pole(okno, 'Start')).toHaveText('9:05');
	await expect(pole(okno, 'Koniec')).toHaveText('10:50');
	await expect(pole(okno, 'Praca')).toHaveText('1 h 30 min');
	await expect(pole(okno, 'Przerwy i pauzy')).toHaveText('15 min');
	await expect(okno.getByRole('listitem')).toHaveText([
		'9:05–9:25 Praca 20 min',
		'9:25–9:30 ⏸ Pauza 5 min',
		'9:30–10:10 Praca 40 min',
		'10:10–10:20 Przerwa 10 min',
		'10:20–10:50 Praca 30 min'
	]);
	await expect(okno.getByRole('button', { name: 'Oznacz jako wykonany' })).toHaveCount(0);
	await expect(okno.getByRole('button', { name: 'Popraw czas…' })).toBeDisabled();
	await expect(okno.getByText('Najpierw zatrzymaj etap ■')).toBeVisible();
	await expect(okno.getByRole('button', { name: 'Zamknij' })).toBeInViewport();
	await zrzut(page, 'szczegoly-bloku');
	await okno.getByRole('button', { name: 'Zamknij' }).click();
	await expect(okno).toBeHidden();
	await expect(paski(page).first()).toBeFocused();

	await przycisk(page, 'Stop').click();
	await paski(page).nth(1).click();
	const arkusz = page.getByRole('dialog', { name: 'Blok 2' });
	await expect(arkusz.getByRole('button', { name: 'Oznacz jako wykonany' })).toBeEnabled();
	await arkusz.getByRole('button', { name: 'Szczegóły' }).click();
	const drugi = page.getByRole('dialog', { name: 'Blok 2' });
	await expect(pole(drugi, 'Start')).toHaveText('10:50');
	await expect(pole(drugi, 'Koniec')).toHaveText('—');
	await expect(drugi.getByRole('listitem')).toHaveText(['10:50–10:55 Praca 5 min']);
	await drugi.getByRole('button', { name: 'Zamknij' }).click();
	await paski(page).nth(2).click();
	await expect(page.getByRole('dialog', { name: 'Blok 3' }).getByRole('button', { name: 'Szczegóły' })).toBeHidden();
	await page.getByRole('button', { name: 'Anuluj' }).click();

	await page.reload();
	await expect(czasy(page)).toHaveText(['✓ 9:05–10:50', '0:05', '0:00']);
	await paski(page).first().click();
	await expect(page.getByRole('dialog', { name: 'Blok 1' }).getByRole('listitem')).toHaveCount(5);
	expect(await page.evaluate(() => localStorage.getItem('bak.dziennik'))).toBeNull();
});

test('korekta zapisuje bak.dziennik obok bak.stan, detale mówią „korekta” także po przeładowaniu', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T09:05:00');
	await page.goto('');
	await etap(page, 'Praca', 30);
	await minie(page, 60);
	await przycisk(page, 'Stop').click();
	await paski(page).first().click();
	await page.getByRole('button', { name: 'Oznacz jako wykonany' }).click();
	await expect(czasy(page).first()).toHaveText('✓ 9:05–10:05');

	const stan = JSON.parse((await page.evaluate(() => localStorage.getItem('bak.stan')))!);
	expect(Object.keys(stan).sort()).toEqual(['dni', 'krok', 'ostatni', 'wersja']);
	expect(stan.wersja).toBe(2);
	expect(Object.keys(stan.dni['2026-11-30']).sort()).toEqual(['dolewki', 'odcinki']);
	const dopisana = stan.dni['2026-11-30'].odcinki[1].start;
	expect(JSON.parse((await page.evaluate(() => localStorage.getItem('bak.dziennik')))!)).toEqual({ wersja: 1, dni: { '2026-11-30': { dopisane: [dopisana], skrocone: [] } } });

	await page.reload();
	await paski(page).first().click();
	await expect(page.getByRole('dialog', { name: 'Blok 1' }).getByRole('listitem')).toHaveText(['9:05–10:05 Praca 1 h', 'korekta Praca 30 min']);
});

test('uszkodzony bak.dziennik i stan sprzed wdrożenia: apka działa, detale z samego bak.stan', async ({ page }) => {
	const ms = (godzina: string) => new Date(`2026-11-30T${godzina}:00+01:00`).getTime();
	const stanSprzed = JSON.stringify({
		wersja: 1,
		dni: {
			'2026-11-30': {
				odcinki: [
					{ rodzaj: 'praca', minuty: 30, start: ms('08:00'), koniec: ms('08:10') },
					{ rodzaj: 'praca', minuty: 30, start: ms('08:15'), koniec: ms('09:45') }
				],
				dolewki: 0,
				pauzy: [{ start: ms('08:10'), koniec: ms('08:15') }]
			}
		}
	});
	await podrobGranice(page, '2026-11-30T10:00:00');
	await page.addInitScript((zapis) => {
		localStorage.setItem('bak.stan', zapis);
		localStorage.setItem('bak.dziennik', '{"wersja":1,"dni":{"2026-11-30":{"dopisane":"zepsute"');
	}, stanSprzed);
	await page.goto('');
	await expect(czasy(page)).toHaveText(['✓ 8:00–9:45', '0:00', '0:00']);
	await expect(paski(page).nth(1)).toHaveAccessibleName('Blok 2: czeka, praca 0:00 z 1:30');
	await expect(page.locator('.sesja')).toHaveAttribute('aria-label', 'Głęboka: 0 domkniętych kroków, 1 h 40 min');
	await paski(page).first().click();
	await expect(page.getByRole('dialog', { name: 'Blok 1' }).getByRole('listitem')).toHaveText(['8:00–8:10 Praca 10 min', '8:10–8:15 ⏸ Pauza 5 min', '8:15–9:45 Praca 1 h 30 min']);
	expect(await page.evaluate(() => localStorage.getItem('bak.stan'))).toBe(stanSprzed);
	expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('bak.stan.nieczytelny')))).toEqual([]);
});
