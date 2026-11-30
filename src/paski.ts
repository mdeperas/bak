import { blokMs, MINUTA, PLAN, krotko, type Blok, type StanBloku } from './bak';

export type Licznik = 'zostalo' | 'zuzyte';

export interface Pasek {
	podpis: string;
	nazwa: string;
	etykieta: string;
	zostalo: number;
	stan: StanBloku;
	extra: boolean;
	aktywny: boolean;
	liczba: string;
	slowo: string;
}

const nazwaStanu: Record<StanBloku, string> = { zrobiony: 'zrobiony', trwa: 'w toku', zaczety: 'zaczęty', czeka: 'czeka' };
const slowoLicznika: Record<Licznik, string> = { zostalo: 'zostało', zuzyte: 'zużyte' };

export const przelacz = (licznik: Licznik): Licznik => (licznik === 'zostalo' ? 'zuzyte' : 'zostalo');
export const przelacznikLicznika = (licznik: Licznik) => `Pokaż ${slowoLicznika[przelacz(licznik)]}`;
export const aktywnyBlok = (bloki: Blok[]) => bloki.findIndex((blok) => blok.stan !== 'zrobiony');

const zuzyteMinuty = (blok: Blok) => Math.floor(Math.round(blok.wypelnienie * blokMs) / MINUTA);
export const zostaloMinut = (blok: Blok) => PLAN.blokMin - zuzyteMinuty(blok);

export function czasBloku(blok: Blok, licznik: Licznik): string {
	return krotko((licznik === 'zuzyte' ? zuzyteMinuty(blok) : zostaloMinut(blok)) * MINUTA);
}

export function paski(bloki: Blok[], licznik: Licznik = 'zostalo', godziny: (string | undefined)[] = []): Pasek[] {
	const aktywny = aktywnyBlok(bloki);
	return bloki.map((blok, i) => {
		const zakres = blok.stan === 'zrobiony' ? godziny[i] : undefined;
		const czas = zakres ?? czasBloku(blok, licznik);
		const slowo = zakres ? '' : slowoLicznika[licznik];
		const odhaczony = !zakres && licznik === 'zostalo' && blok.stan === 'zrobiony';
		const nazwa = `${blok.extra ? 'Extra blok' : 'Blok'} ${i + 1}`;
		return {
			podpis: blok.extra ? 'extra' : String(i + 1),
			nazwa,
			etykieta: `${nazwa}: ${nazwaStanu[blok.stan]}, ${`${czas} ${slowo}`.trim()}`,
			zostalo: 1 - blok.wypelnienie,
			stan: blok.stan,
			extra: blok.extra,
			aktywny: i === aktywny,
			liczba: odhaczony ? '✓' : czas,
			slowo: odhaczony ? '' : slowo
		};
	});
}
