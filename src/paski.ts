import { blokMs, MINUTA, PLAN, krotko, type Blok, type StanBloku } from './bak';

export type Licznik = 'zostalo' | 'zuzyte';

export interface Pasek {
	podpis: string;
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

export function czasBloku(blok: Blok, licznik: Licznik): string {
	const zuzyteMinuty = Math.floor(Math.round(blok.wypelnienie * blokMs) / MINUTA);
	return krotko((licznik === 'zuzyte' ? zuzyteMinuty : PLAN.blokMin - zuzyteMinuty) * MINUTA);
}

export function paski(bloki: Blok[], licznik: Licznik = 'zostalo'): Pasek[] {
	const aktywny = bloki.findIndex((blok) => blok.stan !== 'zrobiony');
	return bloki.map((blok, i) => {
		const czas = czasBloku(blok, licznik);
		const slowo = slowoLicznika[licznik];
		const odhaczony = licznik === 'zostalo' && blok.stan === 'zrobiony';
		return {
			podpis: blok.extra ? 'extra' : String(i + 1),
			etykieta: `${blok.extra ? 'Extra blok' : 'Blok'} ${i + 1}: ${nazwaStanu[blok.stan]}, ${czas} ${slowo}`,
			zostalo: 1 - blok.wypelnienie,
			stan: blok.stan,
			extra: blok.extra,
			aktywny: i === aktywny,
			liczba: odhaczony ? '✓' : czas,
			slowo: odhaczony ? '' : slowo
		};
	});
}
