import type { Page } from '@playwright/test';
import { dekoduj, wstrzymaj } from '../src/bak';

export interface Nagranie {
	sygnaly: string[];
	odblokowania: number;
	trzymania: number;
	puszczenia: number;
}

export async function podrobGranice(page: Page, czas: string, { bloki = true } = {}) {
	await page.clock.install({ time: new Date(`${czas}+01:00`) });
	if (bloki) await blokiOtwarte(page);
	await page.addInitScript(() => {
		const nagranie = { sygnaly: [] as string[], odblokowania: 0, trzymania: 0, puszczenia: 0 };
		Object.assign(window, { __nagranie: nagranie });
		window.__bakPodrobki = {
			dzwiek: {
				odblokuj: () => void nagranie.odblokowania++,
				zagraj: (koniec) => (nagranie.sygnaly.push(koniec), true)
			},
			ekran: {
				trzymaj: async () => void nagranie.trzymania++,
				pusc: () => void nagranie.puszczenia++
			}
		};
	});
}

export const nagranie = (page: Page) => page.evaluate(() => (window as unknown as { __nagranie: Nagranie }).__nagranie);

export async function podrobUdostepnianie(page: Page, odmowa?: 'NotAllowedError' | 'AbortError') {
	await page.addInitScript((odmowa) => {
		const udostepnione: { nazwa: string; tekst: string }[] = [];
		Object.assign(window, { __udostepnione: udostepnione, __odmowaUdostepniania: odmowa });
		Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
		Object.defineProperty(navigator, 'share', {
			configurable: true,
			value: async ({ files }: { files: File[] }) => {
				const blad = (window as unknown as { __odmowaUdostepniania?: string }).__odmowaUdostepniania;
				if (blad) throw new DOMException('odmowa', blad);
				for (const plik of files) udostepnione.push({ nazwa: plik.name, tekst: await plik.text() });
			}
		});
	}, odmowa);
}

export const udostepnione = (page: Page) =>
	page.evaluate(() => (window as unknown as { __udostepnione: { nazwa: string; tekst: string }[] }).__udostepnione);

export async function minie(page: Page, minuty: number) {
	await page.clock.fastForward(minuty * 60_000);
	await page.clock.runFor(500);
}

export const nazwaWUi = (nazwa: string) => nazwa.replace(/^Praca/, 'Głęboka').replace(/^Przerwa/, 'Odpoczynek');

export const przycisk = (page: Page, nazwa: string) => page.getByRole('button', { name: nazwaWUi(nazwa), exact: true });

export const arkuszKroku = (page: Page) => page.getByRole('dialog', { name: 'Kiedy krok jest dowieziony?' });
export const poleCelu = (page: Page) => arkuszKroku(page).getByRole('textbox', { name: 'Kiedy krok jest dowieziony?' });

const narysowany = (page: Page) => page.locator('#glowny .dzis').filter({ hasText: /\S/ }).waitFor();

export async function gleboka(page: Page, cel?: string) {
	await narysowany(page);
	const glowny = przycisk(page, 'Praca');
	if ((await glowny.getAttribute('data-wybor')) === 'true') return;
	await glowny.click();
	if (!(await arkuszKroku(page).isVisible())) return;
	if (cel !== undefined) await poleCelu(page).fill(cel);
	await arkuszKroku(page).getByRole('button', { name: 'Start', exact: true }).click();
	await arkuszKroku(page).waitFor({ state: 'hidden' });
}

export async function etap(page: Page, rodzaj: 'Praca' | 'Przerwa', minuty: number | 'Freestyle') {
	if (rodzaj === 'Praca') {
		await narysowany(page);
		if ((await przycisk(page, 'Praca').getAttribute('data-wybor')) === 'true') {
			await przycisk(page, 'Stop').click();
			await page.clock.fastForward(2000);
		}
		return gleboka(page);
	}
	const glowny = przycisk(page, rodzaj);
	const opcja = przycisk(page, `${rodzaj} ${typeof minuty === 'number' ? `${minuty} min` : minuty}`);
	const trwa = async () => (await glowny.getAttribute('data-wybor')) === 'true';
	if (!(await trwa())) {
		await glowny.click();
		if ((await trwa()) && (await glowny.locator('.dlugosc').textContent()) === (minuty === 'Freestyle' ? 'Free' : String(minuty))) return;
	}
	await glowny.click();
	await opcja.click();
}

export async function blokiOtwarte(page: Page) {
	await page.addInitScript(() => localStorage.setItem('bak.bloki', 'otwarte'));
}

export async function wstrzymajZapisem(page: Page) {
	const { tekst, teraz, telefon } = await page.evaluate(() => ({
		tekst: localStorage.getItem('bak.stan'),
		teraz: Date.now(),
		telefon: [...document.querySelectorAll('style')].some((styl) => styl.textContent?.includes('--inset-gory'))
	}));
	const wstrzymany = JSON.stringify(wstrzymaj(dekoduj(tekst)!, teraz));
	await page.evaluate((zapis) => localStorage.setItem('bak.stan', zapis), wstrzymany);
	await page.reload();
	if (telefon) await udajPaskiTelefonu(page);
}

export const dopisek = (page: Page) => page.locator('.dopisek');

const ZAPAS_ZEGARA_S = 15;

export function okolo(stoper: string): RegExp {
	const [znak, minuty, sekundy] = stoper.match(/^(\+?)(\d+):(\d\d)$/)!.slice(1);
	const od = Number(minuty) * 60 + Number(sekundy);
	const warianty = Array.from({ length: ZAPAS_ZEGARA_S + 1 }, (_, i) => `${Math.floor((od + i) / 60)}:${String((od + i) % 60).padStart(2, '0')}`);
	return new RegExp(`^${znak ? '\\+' : ''}(${warianty.join('|')})$`);
}

export const pozycjaMenu = (page: Page, nazwa: string) => page.getByRole('menuitem', { name: nazwa, exact: true });

export async function zMenu(page: Page, nazwa: string) {
	await przycisk(page, 'Menu').click();
	await pozycjaMenu(page, nazwa).click();
}

export async function extraBlok(page: Page, ile = 1) {
	const telefon = await page.evaluate((ile) => {
		const stan = JSON.parse(localStorage.getItem('bak.stan') ?? '{"wersja":2,"dni":{}}');
		const d = new Date();
		const klucz = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
		const dzien = (stan.dni[klucz] ??= { odcinki: [], dolewki: 0 });
		dzien.dolewki += ile;
		localStorage.setItem('bak.stan', JSON.stringify(stan));
		return [...document.querySelectorAll('style')].some((styl) => styl.textContent?.includes('--inset-gory'));
	}, ile);
	await page.reload();
	if (telefon) await udajPaskiTelefonu(page);
}

export const PASKI_IPHONE_15 = { gora: 59, dol: 34 };

export async function udajPaskiTelefonu(page: Page) {
	await page.addStyleTag({ content: `:root { --inset-gory: ${PASKI_IPHONE_15.gora}px; --inset-dolu: ${PASKI_IPHONE_15.dol}px; }` });
}

export const sumaPracy = (page: Page) => page.locator('[data-suma="praca"]');
export const sumaPrzerw = (page: Page) => page.locator('[data-suma="przerwy"]');
export const celDnia = (page: Page) => page.locator('.cel-dnia');
export const opisyPaskow = (page: Page) => page.locator('.opis-paska');
export const blok = (page: Page, numer: number) => page.getByRole('list', { name: 'Bloki' }).getByRole('listitem').nth(numer - 1);
export const pasek = (page: Page, numer: number) => blok(page, numer).getByRole('button');

export interface OdcinekNaPasku {
	rodzaj: string;
	od: number;
	szerokosc: number;
	kolor: string;
}

export const odcinkiPaska = (page: Page, numer: number) =>
	blok(page, numer).evaluate((li): OdcinekNaPasku[] => {
		const tor = li.querySelector('.tor')!.getBoundingClientRect();
		return [...li.querySelectorAll<HTMLElement>('.odcinek')].map((e) => {
			const r = e.getBoundingClientRect();
			return { rodzaj: e.dataset.rodzaj!, od: (r.left - tor.left) / tor.width, szerokosc: r.width / tor.width, kolor: getComputedStyle(e).backgroundImage };
		});
	});

export const CZERWONY = /rgb\(2[2-5]\d, [4-9]\d, [3-7]\d\)/;
export const ZIELONY = /rgb\([2-6]\d, 1[89]\d, [7-9]\d\)/;
export const JASNY = 'rgb(255, 251, 234)';

export async function podrobSchowek(page: Page, poczatkowy?: string, niedostepny = false) {
	await page.addInitScript(
		({ poczatkowy, niedostepny }) => {
			const schowek = { tekst: poczatkowy };
			Object.assign(window, { __schowek: schowek });
			window.__bakPodrobki = {
				...window.__bakPodrobki,
				schowek: {
					kopiuj: async (tekst) => {
						if (niedostepny) return false;
						schowek.tekst = tekst;
						return true;
					},
					wklej: async () => (niedostepny ? undefined : schowek.tekst)
				}
			};
		},
		{ poczatkowy, niedostepny }
	);
}

export const schowek = (page: Page) => page.evaluate(() => (window as unknown as { __schowek: { tekst?: string } }).__schowek.tekst);
