import { koniecLiczenia, kluczDnia, normalizuj, odcinkiDnia, pauzyDnia, type Rodzaj, type Stan } from './bak';
import { chwilaDnia, treningDnia, type Ustawienia } from './dzien';
import { obecnosc, OBECNOSC_MS, type Obecnosc } from './obecnosc';
import { poczatekMinuty } from './stoper';
import { godzina } from './szczegoly';

export interface SegmentOsi {
	rodzaj: Rodzaj | 'nieobecnosc';
	od: number;
	szerokosc: number;
	trwa: boolean;
}

export interface KotwicaOsi {
	rodzaj: 'ruch' | 'koniec' | 'pelna';
	pozycja: number;
	godzina: string;
}

export interface PosilekOsi {
	miejsce: 'przed' | 'na' | 'po';
	pozycja: number;
	godzina: string;
}

export interface OsDnia {
	od: string;
	do: string;
	segmenty: SegmentOsi[];
	teraz?: number;
	kotwice: KotwicaOsi[];
	posilki: PosilekOsi[];
	obecnosc?: Pick<Obecnosc, 'obecnoscMs' | 'pelna'>;
}

export function osDnia(surowy: Stan, teraz: number, u: Ustawienia, posilki: readonly number[] = []): OsDnia {
	const stan = normalizuj(surowy, teraz);
	const klucz = kluczDnia(teraz);
	const odcinki = odcinkiDnia(stan, klucz, teraz);
	const etap = stan.etap;
	const obecnoscDnia = obecnosc([...odcinki, ...pauzyDnia(stan, klucz, teraz)], !!etap, teraz);
	const poczatek = obecnoscDnia ? obecnoscDnia.start : Math.max(teraz, chwilaDnia(teraz, u.poczatek));
	const koniecObecnosci = obecnoscDnia ? obecnoscDnia.koniec : poczatek + OBECNOSC_MS;
	const koniecDnia = koniecLiczenia(teraz);
	const koniec = koniecObecnosci > koniecDnia && koniecDnia > poczatek ? koniecDnia : koniecObecnosci;
	const dlugosc = koniec - poczatek;
	const pozycja = (ms: number) => Math.min(1, Math.max(0, (ms - poczatek) / dlugosc));
	const segment = (rodzaj: SegmentOsi['rodzaj'], od: number, doMs: number, trwa = false): SegmentOsi => ({ rodzaj, od: pozycja(od), szerokosc: pozycja(doMs) - pozycja(od), trwa });
	const ostatni = odcinki.length - 1;
	const kotwice: KotwicaOsi[] = [];
	const ruch = chwilaDnia(teraz, u.oknoRuchu.od);
	if (treningDnia(teraz, u, stan.dni[klucz]?.trening) !== 'brak' && ruch >= poczatek && ruch <= koniec) kotwice.push({ rodzaj: 'ruch', pozycja: pozycja(ruch), godzina: u.oknoRuchu.od });
	kotwice.push({ rodzaj: obecnoscDnia?.pelna ? 'pelna' : 'koniec', pozycja: pozycja(koniec), godzina: godzina(koniec) });
	const miejsce = (o: number): PosilekOsi['miejsce'] => (o < poczatekMinuty(poczatek) ? 'przed' : o > koniec ? 'po' : 'na');
	return {
		od: godzina(poczatek),
		do: godzina(koniec),
		segmenty: [
			...(obecnoscDnia?.nieobecnosci ?? []).map((n) => segment('nieobecnosc', n.start, n.koniec)),
			...odcinki.map((o, i) => segment(o.rodzaj, o.start, o.koniec, i === ostatni && !!etap && !etap.pauzaOd && o.koniec >= teraz))
		],
		...(teraz >= poczatek && teraz <= koniec ? { teraz: pozycja(teraz) } : {}),
		kotwice,
		posilki: posilki.map((o) => ({ miejsce: miejsce(o), pozycja: pozycja(o), godzina: godzina(o) })),
		...(obecnoscDnia ? { obecnosc: { obecnoscMs: obecnoscDnia.obecnoscMs, pelna: obecnoscDnia.pelna } } : {})
	};
}
