import type { Page } from '@playwright/test';

export interface Nagranie {
	sygnaly: string[];
	odblokowania: number;
	trzymania: number;
	puszczenia: number;
}

export async function podrobGranice(page: Page, czas: string) {
	await page.clock.install({ time: new Date(`${czas}+01:00`) });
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

export const przycisk = (page: Page, nazwa: string) => page.getByRole('button', { name: nazwa, exact: true });

export async function etap(page: Page, rodzaj: 'Praca' | 'Przerwa', minuty: number) {
	await przycisk(page, rodzaj).click();
	await przycisk(page, `${rodzaj} ${minuty} min`).click();
}

export const pozycjaMenu = (page: Page, nazwa: string) => page.getByRole('menuitem', { name: nazwa, exact: true });

export async function zMenu(page: Page, nazwa: string) {
	await przycisk(page, 'Menu').click();
	await pozycjaMenu(page, nazwa).click();
}

export const PASKI_IPHONE_15 = { gora: 59, dol: 34 };

export async function udajPaskiTelefonu(page: Page) {
	await page.addStyleTag({ content: `:root { --inset-gory: ${PASKI_IPHONE_15.gora}px; --inset-dolu: ${PASKI_IPHONE_15.dol}px; }` });
}
