import { normalizuj, widokDnia, type Rodzaj, type Stan } from './bak';
import { zaakceptowany } from './akceptacja';
import { sesja } from './paski';

export const WERSJA_WYSPY = 1;

export interface EtapWyspy {
	rodzaj: Rodzaj;
	start: number;
	startLicznika: number;
	celMin: number | null;
	pauzaOd: number | null;
	przekroczony: boolean;
	zaakceptowany: boolean;
}

export interface Wyspa {
	wersja: typeof WERSJA_WYSPY;
	etap: EtapWyspy | null;
	blok: { numer: number | 'extra'; pojemnoscMs: number; pracaMs: number; trwa: boolean };
	dzien: { pracaMs: number; celMs: number };
}

declare global {
	interface Window {
		rytmWyspa?: () => Wyspa;
	}
}

export function wyspa(surowy: Stan, akceptacja: number | undefined, teraz: number): Wyspa {
	const etap = normalizuj(surowy, teraz).etap;
	const dzien = widokDnia(surowy, teraz);
	const blok = sesja(dzien.bloki);
	const odczyt = dzien.etap;
	return {
		wersja: WERSJA_WYSPY,
		etap:
			etap && odczyt
				? {
						rodzaj: etap.rodzaj,
						start: etap.start,
						startLicznika: etap.start + (etap.wstrzymane ?? 0),
						celMin: odczyt.freestyle ? null : etap.minuty,
						pauzaOd: etap.pauzaOd ?? null,
						przekroczony: odczyt.faza === 'przekroczony',
						zaakceptowany: zaakceptowany(etap, akceptacja)
					}
				: null,
		blok: { numer: blok.podpis === 'extra' ? 'extra' : Number(blok.podpis), pojemnoscMs: blok.cel, pracaMs: blok.praca, trwa: blok.trwa },
		dzien: { pracaMs: dzien.zuzyte, celMs: dzien.pojemnosc }
	};
}
