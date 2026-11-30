import { type Blok, type StanBloku } from './bak';

export interface Pasek {
	podpis: string;
	etykieta: string;
	zostalo: number;
	stan: StanBloku;
	extra: boolean;
}

const nazwaStanu: Record<StanBloku, string> = { zrobiony: 'zrobiony', trwa: 'w toku', zaczety: 'zaczęty', czeka: 'czeka' };

export function paski(bloki: Blok[]): Pasek[] {
	return bloki.map((blok, i) => ({
		podpis: blok.extra ? 'extra' : String(i + 1),
		etykieta: `${blok.extra ? 'Extra blok' : 'Blok'} ${i + 1}: ${nazwaStanu[blok.stan]}`,
		zostalo: 1 - blok.wypelnienie,
		stan: blok.stan,
		extra: blok.extra
	}));
}
