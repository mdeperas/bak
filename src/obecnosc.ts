import type { Przedzial } from './bak';
import { MINUTA } from './stoper';

export const OBECNOSC_MS = 8 * 60 * MINUTA;
const NAJKROTSZA_NIEOBECNOSC_MS = MINUTA;

export interface Obecnosc {
	start: number;
	obecnoscMs: number;
	koniec: number;
	nieobecnosci: Przedzial[];
	pelna: boolean;
}

function scal(przedzialy: Przedzial[]): Przedzial[] {
	const posortowane = [...przedzialy].filter((p) => p.koniec > p.start).sort((a, b) => a.start - b.start);
	const wynik: Przedzial[] = [];
	for (const p of posortowane) {
		const ostatni = wynik.at(-1);
		if (ostatni && p.start - ostatni.koniec < NAJKROTSZA_NIEOBECNOSC_MS) ostatni.koniec = Math.max(ostatni.koniec, p.koniec);
		else wynik.push({ ...p });
	}
	return wynik;
}

export function obecnosc(obecne: Przedzial[], wToku: boolean, teraz: number): Obecnosc | undefined {
	const przedzialy = scal(obecne);
	if (przedzialy.length === 0) return undefined;
	const nieobecnosci: Przedzial[] = [];
	let obecnoscMs = 0;
	let chwilaPelnej: number | undefined;
	przedzialy.forEach((p, i) => {
		if (i > 0 && chwilaPelnej === undefined) nieobecnosci.push({ start: przedzialy[i - 1].koniec, koniec: p.start });
		if (chwilaPelnej === undefined && obecnoscMs + (p.koniec - p.start) >= OBECNOSC_MS) chwilaPelnej = p.start + (OBECNOSC_MS - obecnoscMs);
		obecnoscMs += p.koniec - p.start;
	});
	const ostatniKoniec = przedzialy.at(-1)!.koniec;
	if (!wToku && chwilaPelnej === undefined && teraz - ostatniKoniec >= NAJKROTSZA_NIEOBECNOSC_MS) nieobecnosci.push({ start: ostatniKoniec, koniec: teraz });
	const start = przedzialy[0].start;
	const nieobecnoscMs = nieobecnosci.reduce((suma, n) => suma + (n.koniec - n.start), 0);
	return {
		start,
		obecnoscMs,
		koniec: chwilaPelnej ?? start + OBECNOSC_MS + nieobecnoscMs,
		nieobecnosci,
		pelna: chwilaPelnej !== undefined
	};
}

export function chwilaPelnejObecnosci(obecne: Przedzial[], trwaOd: number): number {
	return obecnosc([...obecne, { start: trwaOd, koniec: trwaOd + OBECNOSC_MS }], true, trwaOd)!.koniec;
}
