import { expect, test } from '@playwright/test';
import { arkuszKroku, etap, minie, nagranie, podrobGranice, poleCelu, przycisk, zMenu } from './podrobki';

const licznik = (page: Parameters<typeof przycisk>[0]) => page.locator('[data-kroki]');

test('krok: Głęboka bez minut pyta w arkuszu o koniec kroku, cel na środku, „Domknięte ✓” liczy krok, przerwany wraca jako podpowiedź', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await expect(licznik(page)).toHaveText('0');
	await expect(page.locator('.pusty-dzien')).toBeVisible();
	await expect(page.locator('.karta-kroku')).toBeHidden();
	await expect(przycisk(page, 'Praca')).toHaveAccessibleDescription('krok ≤ 75 min');
	await przycisk(page, 'Praca').click();
	await expect(arkuszKroku(page)).toBeVisible();
	await expect(poleCelu(page)).toBeFocused();
	await expect(page.getByRole('timer')).toHaveText('—');
	await przycisk(page, 'Anuluj').click();
	await expect(arkuszKroku(page)).toBeHidden();
	await expect(page.getByRole('timer')).toHaveText('—');

	await przycisk(page, 'Praca').click();
	await poleCelu(page).fill('PR z migracją otwarty');
	await poleCelu(page).press('Enter');
	await expect(arkuszKroku(page)).toBeHidden();
	await expect(page.locator('.nazwa')).toHaveText('Głęboka');
	await expect(page.locator('.tresc-celu')).toHaveText('PR z migracją otwarty');
	const domknij = przycisk(page, 'Domknięte ✓');
	const ramkaDomknij = (await domknij.boundingBox())!;
	const ramkaPrzerwij = (await przycisk(page, 'Przerwij').boundingBox())!;
	expect(ramkaDomknij.height).toBeGreaterThanOrEqual(56);
	expect(ramkaDomknij.width).toBeGreaterThan(ramkaPrzerwij.width * 1.5);
	expect(ramkaPrzerwij.height).toBeGreaterThanOrEqual(44);
	await przycisk(page, 'Praca').click();
	await expect(arkuszKroku(page)).toBeHidden();
	await minie(page, 20);
	await domknij.click();
	await expect(licznik(page)).toHaveText('1');
	await expect(page.locator('.podsumowanie')).toHaveAccessibleName('Dziś: ✓ 1 · głęboka 0:20');
	await expect(page.locator('.cel-teraz')).toHaveAttribute('data-pusty', 'true');

	await page.locator('.cel-teraz').click();
	await expect(przycisk(page, 'Zapisz')).toBeVisible();
	await poleCelu(page).fill('Testy e2e zielone');
	await przycisk(page, 'Zapisz').click();
	await expect(page.locator('.tresc-celu')).toHaveText('Testy e2e zielone');
	await minie(page, 10);
	await przycisk(page, 'Przerwij').click();
	await expect(page.locator('.notatka-kroku')).toBeFocused();
	await page.locator('.notatka-kroku').fill('zostały 3 testy');
	await przycisk(page, 'Zapisz i przerwij').click();
	await expect(licznik(page)).toHaveText('1');
	await przycisk(page, 'Stop').click();
	await expect(page.locator('.karta-kroku')).toBeHidden();

	await page.reload();
	await przycisk(page, 'Praca').click();
	const podpowiedz = arkuszKroku(page).locator('.podpowiedz-kroku');
	await expect(podpowiedz).toHaveText('↻ Testy e2e zielone · zostały 3 testy');
	await podpowiedz.click();
	await expect(poleCelu(page)).toHaveValue('Testy e2e zielone');
	await expect(podpowiedz).toBeHidden();
	await przycisk(page, 'Start').click();
	await expect(page.locator('.tresc-celu')).toHaveText('Testy e2e zielone');
	await expect(page.locator('.notatka-kroku')).toHaveValue('zostały 3 testy');
	const stan = await page.evaluate(() => JSON.parse(localStorage.getItem('bak.stan')!));
	expect(stan.wersja).toBe(2);
	expect(stan.etap).toMatchObject({ rodzaj: 'praca', minuty: 0 });
	expect(stan.dni['2026-11-30'].kroki.map((k: { domkniety: boolean }) => k.domkniety)).toEqual([true, false]);
});

test('zapis wersji 1 działa po aktualizacji: praca to głęboka, pierwszy zapis podnosi wersję', async ({ page }) => {
	const ms = (g: string) => new Date(`2026-11-30T${g}:00+01:00`).getTime();
	const v1 = JSON.stringify({ wersja: 1, dni: { '2026-11-30': { odcinki: [{ rodzaj: 'praca', minuty: 30, start: ms('08:00'), koniec: ms('08:45') }], dolewki: 0 } }, ostatni: { rodzaj: 'praca', minuty: 30 } });
	await podrobGranice(page, '2026-11-30T09:00:00');
	await page.addInitScript((zapis) => {
		if (!sessionStorage.getItem('zasiane')) localStorage.setItem('bak.stan', zapis);
		sessionStorage.setItem('zasiane', '1');
	}, v1);
	await page.goto('');
	await expect(page.locator('[data-suma="praca"]')).toHaveText('0:45');
	await expect(przycisk(page, 'Przerwa')).toHaveAccessibleDescription(/^10/);
	await etap(page, 'Praca', 30);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bak.stan')!).wersja)).toBe(2);
});

test('odpoczynek: długość z ostatniej pracy, propozycja z menu, „Inna”, ✓ z ruchem liczy „Ruch”; mało przerw', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await etap(page, 'Praca', 30);
	await minie(page, 70);
	await expect(page.locator('.uwaga-przerw')).toHaveText('(mało)');
	await expect(przycisk(page, 'Przerwa')).toHaveAccessibleDescription('15 bez ekranu');
	await przycisk(page, 'Przerwa').click();
	await expect(page.locator('.nazwa')).toHaveText('Odpoczynek 15');
	const propozycja = page.locator('.tresc-propozycji');
	await expect(page.locator('.zasada')).toHaveText('Przerwa bez ekranu');
	await expect(propozycja).toHaveText(/^(Spacer z Mrówką dookoła bloku · ruch|Szybkie zadanie domowe|Krótka seria ćwiczeń · ruch)$/);
	const pierwsza = await propozycja.textContent();
	await przycisk(page, 'Inna').click();
	await expect(propozycja).not.toHaveText(pierwsza!);
	await page.reload();
	const poPrzeladowaniu = await propozycja.textContent();
	await page.reload();
	await expect(propozycja).toHaveText(poPrzeladowaniu!);
	while (!(await propozycja.textContent())!.endsWith('ruch')) await przycisk(page, 'Inna').click();
	await przycisk(page, 'Zrobione').click();
	await expect(przycisk(page, 'Zrobione')).toHaveAttribute('aria-pressed', 'true');
	await minie(page, 15);
	await expect(page.locator('[data-ruch]')).toHaveText('1×');
	await expect(page.locator('.uwaga-przerw')).toHaveText('');
	await expect(page.locator('.podsumowanie')).toHaveAccessibleName('Dziś: głęboka 1:10 · odpocz. 0:15 · ruch 1×');
});

test('dzień treningowy: rytuał krok po kroku, w oknie ruchu trzy wersje treningu, wybrana liczy się jako ruch', async ({ page }) => {
	await podrobGranice(page, '2026-12-01T12:30:00');
	await page.goto('');
	const karta = page.getByRole('region', { name: 'Rytuał treningu' });
	await expect(karta).toBeHidden();
	await minie(page, 6);
	await expect(karta).toBeHidden();
	await minie(page, 4);
	await expect(karta).toBeVisible();
	await expect(karta).toContainText('12:40 · 1/6');
	await expect(karta).toContainText('Domknij krok');
	expect((await nagranie(page)).sygnaly).toEqual(['przypomnienie']);
	await expect(page.getByRole('status')).toHaveText('');
	await przycisk(page, 'Dalej ✓').click();
	await expect(karta).toBeHidden();
	await minie(page, 11);
	await expect(karta).toContainText('Przejście');
	await przycisk(page, 'Dalej ✓').click();
	await minie(page, 10);
	await etap(page, 'Przerwa', 'Freestyle');
	await expect(page.locator('.nazwa-treningu')).toHaveText('Trening: siłowe · siłowe 30 min / 3 serie');
	await expect(page.locator('.propozycja')).toBeHidden();
	await przycisk(page, 'Pół gwizdka: 3 serie').click();
	await expect(page.locator('[data-ruch]')).toHaveText('1×');
	await zMenu(page, 'Trening dziś: siłowe');
	await przycisk(page, 'Menu').click();
	await expect(page.getByRole('menuitem', { name: 'Trening dziś: bez treningu' })).toBeVisible();
});

test('domknięcie dnia: progi, „start jutro” i zmęczenie; Stop po 16:30 otwiera ekran; jutro podpowiedź z „start jutro”', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T16:00:00');
	await page.goto('');
	await zMenu(page, 'Domknij dzień');
	await expect(page.locator('.wynik-dnia')).toHaveText('Cel był przestrzelony — jutro mniejszy krok');
	await przycisk(page, 'Gotowe').click();
	await etap(page, 'Praca', 25);
	await minie(page, 20);
	await przycisk(page, 'Domknięte ✓').click();
	await minie(page, 15);
	await przycisk(page, 'Stop').click();
	await expect(page.getByRole('heading', { name: 'Domknięcie dnia' })).toBeVisible();
	await expect(page.locator('.wynik-dnia')).toHaveText('Dzień zaliczony · minimum');
	await expect(page.locator('.progi [data-osiagniety="true"]')).toHaveText('minimum: 1 krok głęboki');
	await page.locator('.start-jutro').fill('Raport dla zespołu');
	await przycisk(page, '3').click();
	await przycisk(page, 'Gotowe').click();
	await expect(page.locator('.domknij-dzien')).toBeHidden();
	await zMenu(page, 'Tydzień');
	await expect(page.getByRole('list', { name: 'Tydzień w liczbach' }).getByRole('listitem').first()).toHaveText('Pn głęboka 1 ✓ 0:35 · płytka 0:00 · zmęczenie 3/5');
	await przycisk(page, 'Wróć').click();

	await minie(page, 16 * 60);
	await przycisk(page, 'Praca').click();
	await expect(arkuszKroku(page).locator('.podpowiedz-kroku')).toHaveText('↻ Raport dla zespołu');
});

test('ustawienia: godziny i rytuał zapisują się, menu przerw można dopisać', async ({ page }) => {
	await podrobGranice(page, '2026-11-30T08:00:00');
	await page.goto('');
	await zMenu(page, 'Ustawienia');
	await page.locator('[data-ustawienie="domkniecie"]').fill('17:15');
	await page.getByRole('combobox').nth(0).selectOption('bieg');
	await przycisk(page, '+ Dodaj (5 min)').click();
	await page.keyboard.type('Herbata bez telefonu');
	await page.reload();
	await zMenu(page, 'Ustawienia');
	await expect(page.locator('[data-ustawienie="domkniecie"]')).toHaveValue('17:15');
	await expect(page.locator('.grupa-menu[data-zakres="krotka"] input[type="text"]').last()).toHaveValue('Herbata bez telefonu');
	await przycisk(page, 'Wróć').last().click();
	await przycisk(page, 'Menu').click();
	await expect(page.getByRole('menuitem', { name: 'Trening dziś: bieg' })).toBeVisible();
});
