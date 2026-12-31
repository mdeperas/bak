import { kluczDnia, NAJKROTSZY_ODCINEK_MS, type Przedzial } from './bak';
import { MINUTA } from './stoper';

export type RodzajStopera = 'czytanie' | 'bieg' | 'rower';
export const RODZAJE_STOPERA: readonly RodzajStopera[] = ['czytanie', 'bieg', 'rower'];
export const NAJDLUZSZA_SESJA_MS = 3 * 60 * MINUTA;
export const NAJWIECEJ_MINUT_DNIA = 24 * 60;

export interface Sesja extends Przedzial {
	rodzaj: RodzajStopera;
}

export interface Posilek {
	o: number;
	kafelek?: true;
	stuknietyO?: number;
}

export interface DzienNawykow {
	sesje: Sesja[];
	korekty?: Partial<Record<RodzajStopera, number>>;
	silowy?: true;
	posilki?: Posilek[];
}

export interface Stoper {
	rodzaj: RodzajStopera;
	start: number;
}

export interface Nawyki {
	wersja: 1;
	dni: Record<string, DzienNawykow>;
	stoper?: Stoper;
}

export interface NawykiDnia {
	sesje: Sesja[];
	czasy: Record<RodzajStopera, number>;
	silowy: boolean;
}

export const pusteNawyki = (): Nawyki => ({ wersja: 1, dni: {} });
export const bezWpisow = (n: Nawyki) => Object.keys(n.dni).length === 0 && !n.stoper;

export function zDniem(n: Nawyki, klucz: string, zmiana: (d: DzienNawykow) => DzienNawykow): Nawyki {
	const d = zmiana(n.dni[klucz] ?? { sesje: [] });
	const { [klucz]: _, ...inne } = n.dni;
	const pusty = d.sesje.length === 0 && !d.korekty && !d.silowy && !d.posilki;
	return { ...n, dni: pusty ? inne : { ...inne, [klucz]: d } };
}

const sesjaStopera = ({ rodzaj, start }: Stoper, teraz: number): Sesja => ({ rodzaj, start, koniec: Math.min(start + NAJDLUZSZA_SESJA_MS, Math.max(start, teraz)) });

export const trwaStopera = (stoper: Stoper, teraz: number) => sesjaStopera(stoper, teraz).koniec - stoper.start;

export function zatrzymajStoper(n: Nawyki, teraz: number): Nawyki {
	if (!n.stoper) return n;
	const { stoper, ...reszta } = n;
	const sesja = sesjaStopera(stoper, teraz);
	if (sesja.koniec - sesja.start < NAJKROTSZY_ODCINEK_MS) return reszta;
	return zDniem(reszta, kluczDnia(sesja.start), (d) => ({ ...d, sesje: [...d.sesje, sesja] }));
}

export const normalizujNawyki = (n: Nawyki, teraz: number): Nawyki => (n.stoper && trwaStopera(n.stoper, teraz) >= NAJDLUZSZA_SESJA_MS ? zatrzymajStoper(n, teraz) : n);

export function przelaczStoper(n: Nawyki, rodzaj: RodzajStopera, teraz: number): Nawyki {
	const trwal = normalizujNawyki(n, teraz).stoper?.rodzaj;
	const zatrzymany = zatrzymajStoper(n, teraz);
	return trwal === rodzaj ? zatrzymany : { ...zatrzymany, stoper: { rodzaj, start: teraz } };
}

function sesjeDnia(n: Nawyki, klucz: string, teraz: number): Sesja[] {
	const zapisane = n.dni[klucz]?.sesje ?? [];
	return n.stoper && kluczDnia(n.stoper.start) === klucz ? [...zapisane, sesjaStopera(n.stoper, teraz)] : zapisane;
}

const czasSesji = (sesje: Sesja[], rodzaj: RodzajStopera) => sesje.filter((s) => s.rodzaj === rodzaj).reduce((suma, s) => suma + (s.koniec - s.start), 0);

export function nawykiDnia(n: Nawyki, klucz: string, teraz: number): NawykiDnia {
	const d = n.dni[klucz];
	const sesje = sesjeDnia(n, klucz, teraz);
	const czas = (rodzaj: RodzajStopera) => Math.max(0, czasSesji(sesje, rodzaj) + (d?.korekty?.[rodzaj] ?? 0));
	return { sesje, czasy: { czytanie: czas('czytanie'), bieg: czas('bieg'), rower: czas('rower') }, silowy: !!d?.silowy };
}

export const dniNawykow = (n: Nawyki) => [...new Set([...Object.keys(n.dni), ...(n.stoper ? [kluczDnia(n.stoper.start)] : [])])];

export function historiaCzytania(n: Nawyki, teraz: number): Record<string, number> {
	return Object.fromEntries(dniNawykow(n).map((klucz) => [klucz, nawykiDnia(n, klucz, teraz).czasy.czytanie]));
}

export function poprawMinuty(n: Nawyki, klucz: string, rodzaj: RodzajStopera, minuty: number, teraz: number): Nawyki {
	if (!Number.isInteger(minuty) || minuty < 0 || minuty > NAJWIECEJ_MINUT_DNIA) return n;
	const roznica = minuty * MINUTA - czasSesji(sesjeDnia(n, klucz, teraz), rodzaj);
	return zDniem(n, klucz, ({ korekty, ...d }) => {
		const { [rodzaj]: _, ...inne } = korekty ?? {};
		const nowe = roznica === 0 ? inne : { ...inne, [rodzaj]: roznica };
		return Object.keys(nowe).length > 0 ? { ...d, korekty: nowe } : d;
	});
}

export function przelaczSilowy(n: Nawyki, teraz: number): Nawyki {
	return zDniem(n, kluczDnia(teraz), ({ silowy, ...d }) => (silowy ? d : { ...d, silowy: true }));
}

export function wyzerujNawykiDnia(n: Nawyki, teraz: number): Nawyki {
	const dzis = kluczDnia(teraz);
	const { [dzis]: _, ...dni } = n.dni;
	const { stoper, ...reszta } = n;
	return { ...reszta, dni, ...(stoper && kluczDnia(stoper.start) !== dzis ? { stoper } : {}) };
}

const obiekt = (w: unknown): w is Record<string, unknown> => typeof w === 'object' && w !== null && !Array.isArray(w);
const liczba = (w: unknown): w is number => typeof w === 'number' && Number.isFinite(w);
const rodzajStopera = (w: unknown): w is RodzajStopera => RODZAJE_STOPERA.includes(w as RodzajStopera);
const sesja = (w: unknown) => obiekt(w) && rodzajStopera(w.rodzaj) && liczba(w.start) && liczba(w.koniec) && w.koniec >= w.start;
const korekty = (w: unknown) => w === undefined || (obiekt(w) && Object.entries(w).every(([rodzaj, ms]) => rodzajStopera(rodzaj) && liczba(ms)));
const posilek = (w: unknown) => obiekt(w) && liczba(w.o) && (w.kafelek === undefined || w.kafelek === true) && (w.stuknietyO === undefined || liczba(w.stuknietyO));
const posilki = (w: unknown) => w === undefined || (Array.isArray(w) && w.every(posilek));
const dzien = (w: unknown) => obiekt(w) && Array.isArray(w.sesje) && w.sesje.every(sesja) && korekty(w.korekty) && (w.silowy === undefined || w.silowy === true) && posilki(w.posilki);
const stoper = (w: unknown) => w === undefined || (obiekt(w) && rodzajStopera(w.rodzaj) && liczba(w.start));

export function dekodujNawyki(tekst: string | null): Nawyki | undefined {
	if (tekst === null) return pusteNawyki();
	try {
		const w: unknown = JSON.parse(tekst);
		if (!obiekt(w) || w.wersja !== 1 || !obiekt(w.dni) || !stoper(w.stoper)) return undefined;
		if (!Object.entries(w.dni).every(([klucz, d]) => /^\d{4}-\d\d-\d\d$/.test(klucz) && dzien(d))) return undefined;
		return w as unknown as Nawyki;
	} catch {
		return undefined;
	}
}
