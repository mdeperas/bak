import { aktywnoscEtapu, widokDnia, type Rodzaj, type Stan } from './bak';
import type { Aktywnosc } from './aktywnosci';
import { zaakceptowany } from './akceptacja';
import { blokSesji } from './paski';

const WERSJA_WYSPY = 1;

export interface EtapWyspy {
	rodzaj: Exclude<Rodzaj, 'plytka'>;
	odmiana: Rodzaj;
	start: number;
	startLicznika: number;
	celMin: number | null;
	pauzaOd: number | null;
	przekroczony: boolean;
	zaakceptowany: boolean;
	aktywnosc: Pick<Aktywnosc, 'id' | 'znak' | 'nazwa'> | null;
}

export interface Wyspa {
	wersja: typeof WERSJA_WYSPY;
	teraz: number;
	etap: EtapWyspy | null;
	blok: { numer: number | 'extra'; pojemnoscMs: number; pracaMs: number; trwa: boolean };
	dzien: { pracaMs: number; celMs: number; domknieteKroki: 0 };
	krok: null;
}

declare global {
	interface Window {
		rytmWyspa?: () => Wyspa;
	}
}

export function wyspa(surowy: Stan, akceptacja: number | undefined, teraz: number): Wyspa {
	const etap = surowy.etap;
	const dzien = widokDnia(surowy, teraz);
	const numer = blokSesji(dzien.bloki);
	const blok = dzien.bloki[numer];
	const odczytEtapu = dzien.etap;
	const aktywnosc = aktywnoscEtapu(surowy);
	return {
		wersja: WERSJA_WYSPY,
		teraz,
		etap:
			etap && odczytEtapu
				? {
						rodzaj: etap.rodzaj === 'plytka' ? 'praca' : etap.rodzaj,
						odmiana: etap.rodzaj,
						start: etap.start,
						startLicznika: etap.start + (etap.wstrzymane ?? 0),
						celMin: odczytEtapu.freestyle ? null : etap.minuty,
						pauzaOd: etap.pauzaOd ?? null,
						przekroczony: odczytEtapu.faza === 'przekroczony' || (etap.rodzaj === 'praca' && odczytEtapu.faza === 'przypomniany'),
						zaakceptowany: zaakceptowany(etap, akceptacja),
						aktywnosc: aktywnosc ? { id: aktywnosc.id, znak: aktywnosc.znak, nazwa: aktywnosc.nazwa } : null
					}
				: null,
		blok: { numer: blok.extra ? 'extra' : numer + 1, pojemnoscMs: blok.pojemnosc, pracaMs: blok.praca, trwa: blok.stan === 'trwa' },
		dzien: { pracaMs: dzien.zuzyte, celMs: dzien.pojemnosc, domknieteKroki: 0 },
		krok: null
	};
}
