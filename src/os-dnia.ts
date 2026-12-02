import { kluczDnia, normalizuj, odcinkiDnia, type Rodzaj, type Stan } from './bak';
import { chwilaDnia, treningDnia, type Ustawienia } from './dzien';

export interface SegmentOsi {
	rodzaj: Rodzaj;
	od: number;
	szerokosc: number;
	trwa: boolean;
}

export interface KotwicaOsi {
	rodzaj: 'ruch' | 'domkniecie';
	pozycja: number;
	godzina: string;
}

export interface OsDnia {
	od: string;
	do: string;
	segmenty: SegmentOsi[];
	teraz?: number;
	kotwice: KotwicaOsi[];
}

const hhmm = (ms: number) => {
	const d = new Date(ms);
	return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export function osDnia(surowy: Stan, teraz: number, u: Ustawienia): OsDnia {
	const stan = normalizuj(surowy, teraz);
	const odcinki = odcinkiDnia(stan, kluczDnia(teraz), teraz);
	const etap = stan.etap;
	const poczatek = Math.min(chwilaDnia(teraz, u.poczatek), ...odcinki.map((o) => o.start));
	const koniec = Math.max(chwilaDnia(teraz, u.domkniecie), ...odcinki.map((o) => o.koniec), poczatek + 60_000);
	const dlugosc = koniec - poczatek;
	const pozycja = (ms: number) => Math.min(1, Math.max(0, (ms - poczatek) / dlugosc));
	const ostatni = odcinki.length - 1;
	const kotwice: KotwicaOsi[] = [];
	if (treningDnia(teraz, u, stan.dni[kluczDnia(teraz)]?.trening) !== 'brak') kotwice.push({ rodzaj: 'ruch', pozycja: pozycja(chwilaDnia(teraz, u.oknoRuchu.od)), godzina: u.oknoRuchu.od });
	kotwice.push({ rodzaj: 'domkniecie', pozycja: pozycja(chwilaDnia(teraz, u.domkniecie)), godzina: u.domkniecie });
	return {
		od: hhmm(poczatek),
		do: hhmm(koniec),
		segmenty: odcinki.map((o, i) => ({ rodzaj: o.rodzaj, od: pozycja(o.start), szerokosc: pozycja(o.koniec) - pozycja(o.start), trwa: i === ostatni && !!etap && !etap.pauzaOd && o.koniec >= teraz })),
		...(teraz >= poczatek && teraz <= koniec ? { teraz: pozycja(teraz) } : {}),
		kotwice
	};
}
