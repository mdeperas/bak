import { MINUTA, krotko, type Blok, type StanBloku } from './bak';
import { DLUGA_PRZERWA_MAX, DLUGA_PRZERWA_MIN, type DlugaPrzerwa } from './os';

export interface Pasek {
	podpis: string;
	nazwa: string;
	etykieta: string;
	stan: StanBloku;
	extra: boolean;
	aktywny: boolean;
	opis: string;
}

export interface WidokDlugiejPrzerwy {
	widoczna: boolean;
	opis: string;
	etykieta: string;
	trwa: boolean;
	wystarczy: boolean;
	pusta: boolean;
	zwinieta: boolean;
}

const nazwaStanu: Record<StanBloku, string> = { zrobiony: 'zrobiony', trwa: 'w toku', zaczety: 'zaczęty', czeka: 'czeka' };
const ZAKRES_DLUGIEJ = `${DLUGA_PRZERWA_MIN}–${DLUGA_PRZERWA_MAX} min`;

export const aktywnyBlok = (bloki: Blok[]) => bloki.findIndex((blok) => blok.stan !== 'zrobiony');

const podpisBloku = (blok: Blok, i: number) => (blok.extra ? 'extra' : String(i + 1));

export interface Sesja {
	podpis: string;
	praca: number;
	cel: number;
	zostalo: string;
	trwa: boolean;
}

export function blokSesji(bloki: Blok[]): number {
	const aktywny = aktywnyBlok(bloki);
	return aktywny === -1 ? bloki.length - 1 : aktywny;
}

export function zostaloPuli(praca: number, pula: number): string {
	if (praca > pula) return `+${krotko(praca - pula)}`;
	return krotko(Math.ceil((pula - praca) / MINUTA) * MINUTA);
}

export function sesja(bloki: Blok[]): Sesja {
	const numer = blokSesji(bloki);
	const blok = bloki[numer];
	return {
		podpis: podpisBloku(blok, numer),
		praca: blok.praca,
		cel: blok.pojemnosc,
		zostalo: zostaloPuli(blok.praca, blok.pojemnosc),
		trwa: blok.stan === 'trwa'
	};
}

export const celDnia = (pojemnosc: number, nadwyzkaDnia: number) => `/ ${krotko(pojemnosc)}${nadwyzkaDnia >= MINUTA ? ` · +${krotko(nadwyzkaDnia)}` : ''}`;

export const zrobioneMinuty = (blok: Blok) => Math.floor(blok.praca / MINUTA);

export function paski(bloki: Blok[], godziny: (string | undefined)[] = []): Pasek[] {
	const aktywny = aktywnyBlok(bloki);
	return bloki.map((blok, i) => {
		const nazwa = `${blok.extra ? 'Extra blok' : 'Blok'} ${i + 1}`;
		const zrobione = krotko(zrobioneMinuty(blok) * MINUTA);
		const zakres = blok.stan === 'zrobiony' ? (godziny[i] ?? zrobione) : undefined;
		return {
			podpis: podpisBloku(blok, i),
			nazwa,
			etykieta: `${nazwa}: ${nazwaStanu[blok.stan]}, ${zakres ?? `praca ${zrobione} z ${krotko(blok.pojemnosc)}`}`,
			stan: blok.stan,
			extra: blok.extra,
			aktywny: i === aktywny,
			opis: zakres ? `✓ ${zakres}` : zrobione
		};
	});
}

export function dlugaPrzerwa(przerwa: DlugaPrzerwa, poBloku: number, ostatnia: boolean, nastepna: boolean): WidokDlugiejPrzerwy {
	const czas = przerwa.ms > 0 ? krotko(przerwa.ms) : undefined;
	return {
		widoczna: !ostatnia || przerwa.ms > 0,
		opis: czas ?? ZAKRES_DLUGIEJ,
		etykieta: `Długa przerwa po bloku ${poBloku + 1}: ${czas ?? '0:00'}, plan ${ZAKRES_DLUGIEJ}`,
		trwa: przerwa.trwa,
		wystarczy: przerwa.ms >= DLUGA_PRZERWA_MIN * MINUTA,
		pusta: przerwa.ms === 0,
		zwinieta: przerwa.ms === 0 && !nastepna
	};
}
