import { expect, test, type Page } from '@playwright/test';
import { zakoduj } from '../src/przenoszenie';
import { etap, gleboka, minie, podrobGranice, podrobSchowek, podrobUdostepnianie, przycisk, schowek, sumaPracy, sumaPrzerw, udajPaskiTelefonu, udostepnione, zMenu } from './podrobki';

const grupa = (page: Page) => page.getByRole('group', { name: 'Czytanie i ruch' });
const pasek = (page: Page) => page.locator('.pasek-czytania');
const minutyCzytania = (page: Page) => page.locator('.minuty-czytania');
const seria = (page: Page) => page.locator('.seria-czytania');
const ruch = (page: Page) => grupa(page).getByRole('button', { name: 'Ruch', exact: true });
const okno = (page: Page) => page.getByRole('dialog', { name: 'Czytanie i ruch' });
const wOknie = (page: Page, nazwa: string) => okno(page).getByRole('button', { name: nazwa, exact: true });
const zapis = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('bak.nawyki') ?? 'null'));

function nawykiZCzytaniem(ostatni: string, ile: number, minuty = 30) {
	const [rok, miesiac, dzien] = ostatni.split('-').map(Number);
	const dni = Array.from({ length: ile }, (_, i) => {
		const start = Date.UTC(rok, miesiac - 1, dzien - i, 6);
		return [new Date(start).toISOString().slice(0, 10), { sesje: [{ rodzaj: 'czytanie', start, koniec: start + minuty * 60_000 }] }];
	});
	return { wersja: 1, dni: Object.fromEntries(dni) };
}

const zasiej = (page: Page, nawyki: object) =>
	page.addInitScript((tekst) => {
		if (localStorage.getItem('bak.nawyki') === null) localStorage.setItem('bak.nawyki', tekst);
	}, JSON.stringify(nawyki));

async function poprawMinuty(page: Page, pole: string, minuty: string) {
	await ruch(page).click();
	await okno(page).getByText('Popraw dzisiejsze minuty').click();
	await okno(page).getByRole('spinbutton', { name: pole }).fill(minuty);
	await wOknie(page, 'Zapisz').click();
	await wOknie(page, 'Zamknij').click();
}

test('czytanie: start i stop na pasku, przeżywa przeładowanie, nie wlicza się do pracy ani obecności', async ({ page }) => {
	await podrobGranice(page, '2026-12-31T20:30:00');
	await page.goto('');
	await expect(minutyCzytania(page)).toHaveText('0/30 min');
	await expect(seria(page)).toHaveText('seria 0/7');
	await przycisk(page, 'Zacznij czytanie').click();
	await minie(page, 12);
	await expect(minutyCzytania(page)).toHaveText('12/30 min');
	await page.reload();
	await minie(page, 19);
	await expect(minutyCzytania(page)).toHaveText('31/30 min');
	await expect(seria(page)).toHaveText('seria 1/7');
	await przycisk(page, 'Zakończ czytanie').click();
	await minie(page, 10);
	await expect(minutyCzytania(page)).toHaveText('31/30 min');
	await expect(sumaPracy(page)).toHaveText('0:00');
	await expect(sumaPrzerw(page)).toHaveText('0:00');
	await expect(page.getByRole('timer')).toHaveText('—');
	expect(await page.evaluate(() => window.rytmWyspa!())).toMatchObject({ wersja: 1, etap: null, dzien: { pracaMs: 0 } });
});

test('siódmy dzień z rzędu domyka serię, po północy cel rośnie do 35; sesja przez północ zostaje w dniu startu', async ({ page }) => {
	await podrobGranice(page, '2026-12-31T23:20:00');
	await zasiej(page, nawykiZCzytaniem('2026-12-30', 6));
	await page.goto('');
	await expect(seria(page)).toHaveText('seria 6/7');
	await przycisk(page, 'Zacznij czytanie').click();
	await minie(page, 31);
	await expect(seria(page)).toHaveText('seria 7/7');
	await minie(page, 19);
	await expect(minutyCzytania(page)).toHaveText('0/35 min');
	await expect(seria(page)).toHaveText('seria 0/7');
	await expect(page.locator('.sesja-czytania')).toHaveText(/^wcz\. 50:/);
	await przycisk(page, 'Zakończ czytanie').click();
	expect((await zapis(page)).dni['2026-12-31'].sesje).toHaveLength(1);
	expect((await zapis(page)).dni['2027-01-01']).toBeUndefined();
});

test('Głęboka kończy stoper, stoper kończy Głęboką, w Odpoczynku biegną razem; nieudany start Głębokiej go nie rusza', async ({ page }) => {
	await podrobGranice(page, '2026-12-31T08:00:00');
	await page.goto('');
	await przycisk(page, 'Zacznij czytanie').click();
	await minie(page, 5);
	await gleboka(page);
	await expect(przycisk(page, 'Zacznij czytanie')).toBeVisible();
	await minie(page, 10);
	await expect(minutyCzytania(page)).toHaveText('5/30 min');
	await przycisk(page, 'Zacznij czytanie').click();
	await expect(page.getByRole('timer')).toHaveText('—');
	await minie(page, 3);
	await expect(sumaPracy(page)).toHaveText('0:10');
	await etap(page, 'Przerwa', 10);
	await minie(page, 4);
	await expect(minutyCzytania(page)).toHaveText('12/30 min');
	await expect(sumaPrzerw(page)).toHaveText('0:04');
	await przycisk(page, 'Stop').click();
	await expect(przycisk(page, 'Zakończ czytanie')).toBeVisible();
	await przycisk(page, 'Zakończ czytanie').click();
	await minie(page, 12 * 60);
	await przycisk(page, 'Zacznij czytanie').click();
	await gleboka(page);
	await expect(page.getByRole('timer')).toHaveText('—');
	await expect(przycisk(page, 'Zakończ czytanie')).toBeVisible();
});

test('zapomniany stoper staje po 3 h', async ({ page }) => {
	await podrobGranice(page, '2026-12-31T08:00:00');
	await page.goto('');
	await przycisk(page, 'Zacznij czytanie').click();
	await page.reload();
	await minie(page, 10 * 60);
	await expect(przycisk(page, 'Zacznij czytanie')).toBeVisible();
	await expect(minutyCzytania(page)).toHaveText('180/30 min');
});

test('okno ruchu: bieg przełącza się na rowerek, siłowy odhacza się i cofa, ruch liczy się raz razem z kafelkiem, Tydzień i eksport mają sumy', async ({ page }) => {
	await podrobGranice(page, '2026-12-31T08:00:00');
	await podrobUdostepnianie(page);
	await page.goto('');
	await etap(page, 'Przerwa', 20);
	await page.getByRole('group', { name: 'Co robię w przerwie' }).getByRole('button', { name: 'Bieg', exact: true }).click();
	await ruch(page).click();
	await wOknie(page, 'Zacznij: Bieg').click();
	await minie(page, 15);
	await expect(page.locator('[data-ruch]')).toHaveText('1×');
	await wOknie(page, 'Zacznij: Rowerek').click();
	await expect(wOknie(page, 'Zacznij: Bieg')).toBeVisible();
	await page.keyboard.press('Escape');
	await przycisk(page, 'Stop').click();
	await minie(page, 10);
	await ruch(page).click();
	await wOknie(page, 'Zatrzymaj: Rowerek').click();
	await expect(okno(page).locator('[data-rodzaj="bieg"]')).toContainText('dziś 15 · tydzień 15 min');
	const silowy = wOknie(page, 'Siłowy zrobiony dziś');
	await silowy.click();
	await expect(silowy).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('.silowe-tygodnia')).toHaveText('siłowy 1/2');
	await silowy.click();
	await expect(page.locator('.silowe-tygodnia')).toHaveText('siłowy 0/2');
	await silowy.click();
	await wOknie(page, 'Zamknij').click();
	await expect(page.locator('.minuty-ruchu')).toHaveText('🏃 25 min');

	await zMenu(page, 'Tydzień');
	await expect(page.getByText('Czytanie: 0:00 · cel 0/7 dni')).toBeVisible();
	await expect(page.getByText('Bieg: 0:15 · rowerek: 0:10 · siłowy 1/2')).toBeVisible();
	await expect(page.getByRole('list', { name: 'Tydzień w liczbach' }).getByRole('listitem').nth(3)).toContainText('bieg 15 min rowerek 10 min siłowy ✓');
	await przycisk(page, 'Eksportuj dane').click();
	await expect.poll(async () => (await udostepnione(page)).length).toBe(1);
	const dane = JSON.parse((await udostepnione(page))[0].tekst);
	expect(dane.nawyki).toEqual(await zapis(page));
	expect(dane.tydzien[3]).toMatchObject({ klucz: '2026-12-31', silowy: true });
});

test('kafelek „Siłowy” w przerwie nie odhacza treningu siłowego', async ({ page }) => {
	await podrobGranice(page, '2026-12-31T08:00:00');
	await page.goto('');
	await etap(page, 'Przerwa', 5);
	await page.getByRole('button', { name: 'Trening siłowy', exact: true }).click();
	await expect(page.locator('[data-ruch]')).toHaveText('1×');
	await expect(page.locator('.silowe-tygodnia')).toHaveText('siłowy 0/2');
});

test('ręczna poprawka minut zostaje po przeładowaniu, a reset po potwierdzeniu czyści dziś i nie rusza wczoraj', async ({ page }) => {
	await podrobGranice(page, '2026-12-31T08:00:00');
	await zasiej(page, nawykiZCzytaniem('2026-12-30', 2));
	await page.goto('');
	await poprawMinuty(page, 'Czytanie', '45');
	await expect(minutyCzytania(page)).toHaveText('45/30 min');
	await page.reload();
	await expect(minutyCzytania(page)).toHaveText('45/30 min');
	await expect(seria(page)).toHaveText('seria 3/7');
	await poprawMinuty(page, 'Czytanie', '10');
	await expect(minutyCzytania(page)).toHaveText('10/30 min');
	await przycisk(page, 'Zacznij czytanie').click();
	page.once('dialog', (d) => void d.accept());
	await zMenu(page, 'Resetuj dzień');
	await expect(minutyCzytania(page)).toHaveText('0/30 min');
	await expect(przycisk(page, 'Zacznij czytanie')).toBeVisible();
	await expect(seria(page)).toHaveText('seria 2/7');
});

test('Przenieś dane: kopia niesie czytanie, stara paczka go nie kasuje, a zapas przywraca', async ({ page }) => {
	await podrobGranice(page, '2026-12-31T08:00:00');
	await zasiej(page, nawykiZCzytaniem('2026-12-30', 3));
	await podrobSchowek(page);
	await page.goto('');
	const przenies = page.getByRole('dialog', { name: 'Przenieś dane' });
	const wklej = async (tekst: string, opis: string) => {
		await przenies.getByLabel('Dane z innego urządzenia').fill(tekst);
		await expect(przenies).toContainText(opis);
		await przenies.getByRole('button', { name: 'Zastąp dane na tym urządzeniu' }).click();
		await expect(przenies).toContainText('Zastąpiono');
	};
	const przed = await zapis(page);
	await zMenu(page, 'Przenieś dane');
	await przenies.getByRole('button', { name: 'Kopiuj dane' }).click();
	await expect(przenies.getByRole('status').first()).toHaveText(/^Skopiowano/);
	const kopia = (await schowek(page))!;

	await wklej(zakoduj({ stan: JSON.stringify({ wersja: 1, dni: {} }) }), 'czytanie, ruch i posiłki bez zmian');
	expect(await zapis(page)).toEqual(przed);
	await wklej(zakoduj({ stan: JSON.stringify({ wersja: 2, dni: {} }), nawyki: JSON.stringify(nawykiZCzytaniem('2026-12-30', 1)) }), 'czytanie, ruch i posiłki: 1 dzień');
	await expect(seria(page)).toHaveText('seria 1/7');
	page.once('dialog', (d) => void d.accept());
	await przenies.getByRole('button', { name: 'Przywróć poprzednie' }).click();
	await expect(seria(page)).toHaveText('seria 3/7');
	await wklej(kopia, 'czytanie, ruch i posiłki: 3 dni');
	expect(await zapis(page)).toEqual(przed);
});

test('nieczytelny zapis nawyków jest odkładany, nie kasowany', async ({ page }) => {
	await podrobGranice(page, '2026-12-31T08:00:00');
	await page.addInitScript(() => localStorage.setItem('bak.nawyki', '{"wersja":9}'));
	await page.goto('');
	await expect(minutyCzytania(page)).toHaveText('0/30 min');
	expect(await page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('bak.nawyki.nieczytelny.')).map(([, v]) => v))).toEqual(['{"wersja":9}']);
});

for (const [szerokosc, wysokosc, czcionka, paskiTelefonu] of [[393, 852, 17, true], [393, 852, 20, false], [375, 667, 17, true], [375, 667, 17, false], [393, 640, 20, false], [375, 480, 17, false], [320, 568, 17, false]] as const) {
	test(`pasek czytania na ${szerokosc} × ${wysokosc}, czcionka ${czcionka}${paskiTelefonu ? ', z paskami telefonu' : ''}: cały na ekranie, napisy w środku, cele ≥ 44 px, okno się mieści`, async ({ page }) => {
		await page.setViewportSize({ width: szerokosc, height: wysokosc });
		await podrobGranice(page, '2026-12-31T23:30:00', { bloki: false });
		await zasiej(page, nawykiZCzytaniem('2026-12-30', 6));
		await page.goto('');
		await page.addStyleTag({ content: `html { font-size: ${czcionka}px; }` });
		if (paskiTelefonu) await udajPaskiTelefonu(page);
		const naMiejscu = async () => {
			expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
			for (const p of [pasek(page), ruch(page), przycisk(page, 'Co robią przyciski'), przycisk(page, 'Menu')]) {
				await expect(p).toBeInViewport({ ratio: 1 });
				const ramka = (await p.boundingBox())!;
				expect(Math.min(ramka.width, ramka.height)).toBeGreaterThanOrEqual(44);
			}
			const wystajace = await grupa(page).evaluate((g) =>
				[...g.querySelectorAll('button')].flatMap((b) => {
					const r = b.getBoundingClientRect();
					return [...b.querySelectorAll('b, .seria-czytania, .sesja-czytania, .silowe-tygodnia')].filter((e) => {
						const n = e.getBoundingClientRect();
						return n.width > 0 && (n.left < r.left + 2 || n.right > r.right - 2 || n.top < r.top || n.bottom > r.bottom);
					}).map((e) => `${e.className}: ${e.textContent}`);
				})
			);
			expect(wystajace).toEqual([]);
		};
		await naMiejscu();
		await poprawMinuty(page, 'Czytanie', '130');
		await expect(page.locator('.sesja-czytania')).toHaveText('jutro 35');
		await naMiejscu();
		await przycisk(page, 'Zacznij czytanie').click();
		await minie(page, 150);
		await expect(page.locator('.sesja-czytania')).toHaveText(/^wcz\. 150:/);
		await naMiejscu();
		await ruch(page).click();
		await okno(page).getByText('Popraw dzisiejsze minuty').click();
		const ramka = (await okno(page).boundingBox())!;
		expect(ramka.y).toBeGreaterThanOrEqual(0);
		expect(ramka.y + ramka.height).toBeLessThanOrEqual(wysokosc);
		for (const p of await okno(page).locator('button, summary, input').all()) {
			await p.scrollIntoViewIfNeeded();
			expect((await p.boundingBox())!.height).toBeGreaterThanOrEqual(44);
		}
	});
}
