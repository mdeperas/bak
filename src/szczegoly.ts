import { czas, kluczDnia, MINUTA, normalizuj, odcinkiDnia, pauzyDnia, podzialDzisiaj, type Stan } from './bak';
import { aktywnoscPrzerwy, opisAktywnosci, type Aktywnosc } from './aktywnosci';
import type { Dziennik } from './dziennik';

export type RodzajPozycji = 'praca' | 'przerwa' | 'pauza';
export type Korekta = 'dopisana' | 'skrocona';

export interface Pozycja {
	rodzaj: RodzajPozycji;
	start: number;
	koniec: number;
	korekta?: Korekta;
	aktywnosc?: Aktywnosc;
}

export interface SzczegolyBloku {
	start?: number;
	koniec?: number;
	praca: number;
	przerwy: number;
	pozycje: Pozycja[];
}

const dopisana = (p: Pozycja) => p.korekta === 'dopisana';
const kolejnosc = (a: Pozycja, b: Pozycja) => Number(dopisana(a)) - Number(dopisana(b)) || a.start - b.start;

export function szczegolyBlokow(surowy: Stan, dziennik: Dziennik, teraz: number): SzczegolyBloku[] {
	const stan = normalizuj(surowy, teraz);
	const klucz = kluczDnia(teraz);
	const korekty = dziennik.dni[klucz];
	const korektaOdcinka = (start: number): Korekta | undefined =>
		korekty?.dopisane.includes(start) ? 'dopisana' : korekty?.skrocone.includes(start) ? 'skrocona' : undefined;
	const odcinki = odcinkiDnia(stan, klucz, teraz);
	const podzial = podzialDzisiaj(stan, klucz, teraz);
	const bloki: SzczegolyBloku[] = [];
	const poczatki: number[] = [];
	for (const c of podzial.czesci) {
		const korekta = korektaOdcinka(odcinki[c.odcinek].start);
		const pozycja: Pozycja = { rodzaj: 'praca', start: c.start, koniec: c.koniec, ...(korekta ? { korekta } : {}) };
		poczatki[c.blok] ??= dopisana(pozycja) ? c.koniec : c.start;
		const blok = (bloki[c.blok] ??= { praca: 0, przerwy: 0, pozycje: [] });
		blok.pozycje.push(pozycja);
		blok.praca += c.koniec - c.start;
		if (blok.start === undefined && !dopisana(pozycja)) blok.start = c.start;
		if (c.zamyka) blok.koniec = c.koniec;
	}
	const reszta: Pozycja[] = [
		...odcinki
			.filter((o) => o.rodzaj === 'przerwa')
			.map((o): Pozycja => {
				const aktywnosc = aktywnoscPrzerwy(stan.dni[klucz], o.start);
				return { rodzaj: 'przerwa', start: o.start, koniec: o.koniec, ...(aktywnosc ? { aktywnosc } : {}) };
			}),
		...pauzyDnia(stan, klucz, teraz).map((p): Pozycja => ({ rodzaj: 'pauza', start: p.start, koniec: p.koniec }))
	];
	for (const p of reszta) {
		const i = bloki.findIndex((_, i) => p.start >= poczatki[i] && p.start < (poczatki[i + 1] ?? Infinity));
		if (i < 0) continue;
		bloki[i].pozycje.push(p);
		bloki[i].przerwy += p.koniec - p.start;
	}
	for (const b of bloki) b.pozycje.sort(kolejnosc);
	return bloki;
}

export function godzina(ms: number): string {
	const d = new Date(ms);
	return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const zakres = (od: number, koniec: number) => `${godzina(od)}–${godzina(koniec)}`;

export const zakresBloku = (b: SzczegolyBloku | undefined) => (b?.start !== undefined && b.koniec !== undefined ? zakres(b.start, b.koniec) : undefined);

const nazwaPozycji: Record<RodzajPozycji, string> = { praca: 'Praca', przerwa: 'Przerwa', pauza: '⏸ Pauza' };

export function opisPozycji(p: Pozycja): { godziny: string; opis: string } {
	const trwanie = czas(Math.round((p.koniec - p.start) / MINUTA) * MINUTA);
	return {
		godziny: p.korekta === 'dopisana' ? 'korekta' : zakres(p.start, p.koniec),
		opis: `${nazwaPozycji[p.rodzaj]} ${trwanie}${p.korekta === 'skrocona' ? ' · skrócona korektą' : ''}${p.aktywnosc ? ` · ${opisAktywnosci(p.aktywnosc)}` : ''}`
	};
}
