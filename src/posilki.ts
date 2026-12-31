import { kluczDnia } from './bak';
import { chwilaDnia } from './dzien';
import { zDniem, type Nawyki, type Posilek } from './nawyki';
import { poczatekMinuty } from './stoper';

export const BLAD_PRZYSZLOSCI = 'Ta godzina jeszcze nie minęła';

export type WynikPoprawki = { nawyki: Nawyki; o: number } | { blad: string };

export const posilkiDnia = (n: Nawyki, klucz: string): Posilek[] => n.dni[klucz]?.posilki ?? [];

function zmienPosilki(n: Nawyki, teraz: number, zmiana: (posilki: Posilek[]) => Posilek[]): Nawyki {
	return zDniem(n, kluczDnia(teraz), ({ posilki, ...d }) => {
		const nowe = zmiana(posilki ?? []).sort((a, b) => a.o - b.o);
		return nowe.length > 0 ? { ...d, posilki: nowe } : d;
	});
}

export function dodajPosilek(n: Nawyki, teraz: number): Nawyki {
	const o = poczatekMinuty(teraz);
	return zmienPosilki(n, teraz, (posilki) => [...posilki.filter((p) => p.o !== o), { o }]);
}

export const usunPosilek = (n: Nawyki, o: number, teraz: number): Nawyki => zmienPosilki(n, teraz, (posilki) => posilki.filter((p) => p.o !== o));

export function poprawPosilek(n: Nawyki, o: number, godzina: string, teraz: number): WynikPoprawki {
	const obecny = posilkiDnia(n, kluczDnia(teraz)).find((p) => p.o === o);
	if (!obecny || !/^\d\d:\d\d$/.test(godzina)) return { nawyki: n, o };
	const nowe = chwilaDnia(teraz, godzina);
	if (nowe === o) return { nawyki: n, o };
	if (nowe > teraz) return { blad: BLAD_PRZYSZLOSCI };
	const stuknietyO = obecny.kafelek ? o : obecny.stuknietyO;
	const poprawiony: Posilek = { o: nowe, ...(stuknietyO === undefined ? {} : { stuknietyO }) };
	return { nawyki: zmienPosilki(n, teraz, (posilki) => [...posilki.filter((p) => p.o !== o && p.o !== nowe), poprawiony]), o: nowe };
}

export function posilekZKafelka(n: Nawyki, poczatekCiagu: number, zaznaczony: boolean, teraz: number): Nawyki {
	const wCiagu = (p: Posilek) => Math.max(p.o, p.stuknietyO ?? 0) >= poczatekMinuty(poczatekCiagu);
	if (!zaznaczony) return zmienPosilki(n, teraz, (posilki) => posilki.filter((p) => !p.kafelek || !wCiagu(p)));
	if (posilkiDnia(n, kluczDnia(teraz)).some(wCiagu)) return n;
	return zmienPosilki(n, teraz, (posilki) => [...posilki, { o: poczatekMinuty(teraz), kafelek: true }]);
}

export const maPosilki = (n: Nawyki) => Object.values(n.dni).some((d) => d.posilki);

export function zPosilkami(n: Nawyki, zrodlo: Nawyki): Nawyki {
	return Object.entries(zrodlo.dni).reduce((razem, [klucz, { posilki }]) => (posilki ? zDniem(razem, klucz, (d) => ({ ...d, posilki })) : razem), n);
}
