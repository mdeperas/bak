import { kluczDnia, type Odcinek, type Stan } from './bak';

export interface KorektyDnia {
	dopisane: number[];
	skrocone: number[];
}

export interface Dziennik {
	wersja: 1;
	dni: Record<string, KorektyDnia>;
}

export const pustyDziennik = (): Dziennik => ({ wersja: 1, dni: {} });

const starty = (w: unknown): w is number[] => Array.isArray(w) && w.every((x) => typeof x === 'number' && Number.isFinite(x));

export function dekodujDziennik(tekst: string | null): Dziennik {
	if (tekst === null) return pustyDziennik();
	try {
		const w = JSON.parse(tekst) as Dziennik;
		if (w?.wersja !== 1 || typeof w.dni !== 'object' || w.dni === null || Array.isArray(w.dni)) return pustyDziennik();
		const dni: Record<string, KorektyDnia> = {};
		for (const [klucz, d] of Object.entries(w.dni)) {
			if (/^\d{4}-\d\d-\d\d$/.test(klucz) && starty(d?.dopisane) && starty(d?.skrocone)) dni[klucz] = { dopisane: d.dopisane, skrocone: d.skrocone };
		}
		return { wersja: 1, dni };
	} catch {
		return pustyDziennik();
	}
}

const prace = (odcinki: Odcinek[] = []) => odcinki.filter((o) => o.rodzaj === 'praca');

export function zKorekta(dziennik: Dziennik, przed: Stan, po: Stan, teraz: number): Dziennik {
	const klucz = kluczDnia(teraz);
	const koniecPrzed = new Map(prace(przed.dni[klucz]?.odcinki).map((o) => [o.start, o.koniec]));
	const dzis = dziennik.dni[klucz];
	const dopisane = new Set(dzis?.dopisane);
	const skrocone = new Set(dzis?.skrocone);
	const pracePo = prace(po.dni[klucz]?.odcinki);
	for (const o of pracePo) {
		const koniec = koniecPrzed.get(o.start);
		if (koniec === undefined) dopisane.add(o.start);
		else if (o.koniec < koniec) skrocone.add(o.start);
	}
	const obecne = new Set(pracePo.map((o) => o.start));
	const dni = Object.fromEntries(Object.entries(dziennik.dni).filter(([k]) => k !== klucz && k in po.dni));
	const nowe = { dopisane: [...dopisane].filter((s) => obecne.has(s)), skrocone: [...skrocone].filter((s) => obecne.has(s) && !dopisane.has(s)) };
	if (nowe.dopisane.length > 0 || nowe.skrocone.length > 0) dni[klucz] = nowe;
	return { wersja: 1, dni };
}
