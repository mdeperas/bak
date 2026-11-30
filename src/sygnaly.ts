import { MINUTA, normalizuj, PLAN, uplynelo, type Rodzaj, type Stan, type WidokEtapu } from './bak';

export type Sygnal = Rodzaj | 'ostrzezenie' | 'odliczanie';

export interface Chwila {
	start: number;
	zostalo: number;
}

const OSTRZEZENIE_MS = PLAN.ostrzezenieMin * MINUTA;
const SPOZNIENIE_DZWIEKU_MS = 2000;
const PROGI_ODLICZANIA = [3000, 2000, 1000];

export function chwila(stan: Stan, teraz: number): Chwila | undefined {
	const etap = normalizuj(stan, teraz).etap;
	return etap && { start: etap.start, zostalo: etap.minuty * MINUTA - uplynelo(etap, teraz) };
}

export function ostrzezenie(stan: Stan, teraz: number): 'zagraj' | 'cicho' | undefined {
	const etap = normalizuj(stan, teraz).etap;
	if (!etap || etap.rodzaj !== 'praca' || etap.ostrzezony || etap.minuty * MINUTA <= OSTRZEZENIE_MS) return undefined;
	const zostalo = etap.minuty * MINUTA - uplynelo(etap, teraz);
	if (zostalo > OSTRZEZENIE_MS) return undefined;
	return zostalo > 0 && OSTRZEZENIE_MS - zostalo <= SPOZNIENIE_DZWIEKU_MS ? 'zagraj' : 'cicho';
}

export const ostrzezony = (stan: Stan): Stan => (stan.etap ? { ...stan, etap: { ...stan.etap, ostrzezony: true } } : stan);

export function tykniecie(przed: Chwila | undefined, teraz: Chwila | undefined): boolean {
	if (!przed || !teraz || przed.start !== teraz.start || teraz.zostalo <= 0 || przed.zostalo - teraz.zostalo > SPOZNIENIE_DZWIEKU_MS) return false;
	return PROGI_ODLICZANIA.some((prog) => teraz.zostalo <= prog && prog < przed.zostalo);
}

export const ostatniaMinuta = (etap: WidokEtapu | undefined) => !!etap && !etap.pauza && etap.zostalo > 0 && etap.zostalo <= MINUTA;
