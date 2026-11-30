import { MINUTA, normalizuj, PLAN, przedKoncemBloku, zostaloBloku, zostaloEtapu, type Etap, type Rodzaj, type Stan, type WidokEtapu } from './bak';
import { czyFreestyle } from './stoper';

export type Sygnal = Rodzaj | 'ostrzezenie' | 'odliczanie' | 'przypomnienie';

export interface Chwila {
	start: number;
	zostalo: number;
}

const OSTRZEZENIE_MS = PLAN.ostrzezenieMin * MINUTA;
const SPOZNIENIE_DZWIEKU_MS = 2000;
const PROGI_ODLICZANIA = [3000, 2000, 1000];

export function chwila(stan: Stan, teraz: number): Chwila | undefined {
	const etap = normalizuj(stan, teraz).etap;
	return etap && !czyFreestyle(etap.minuty) ? { start: etap.start, zostalo: zostaloEtapu(etap, teraz) } : undefined;
}

export const sygnalKonca = (etap: Etap): Sygnal => (czyFreestyle(etap.minuty) ? 'przypomnienie' : etap.rodzaj);

export function ostrzezenie(stan: Stan, teraz: number): 'zagraj' | 'cicho' | 'uzbroj' | undefined {
	const etap = normalizuj(stan, teraz).etap;
	const zostalo = zostaloBloku(stan, teraz);
	if (!etap || zostalo === undefined) return undefined;
	if (!przedKoncemBloku(zostalo)) return etap.ostrzezony ? 'uzbroj' : undefined;
	if (etap.ostrzezony) return undefined;
	return OSTRZEZENIE_MS - zostalo <= SPOZNIENIE_DZWIEKU_MS ? 'zagraj' : 'cicho';
}

export const ostrzezony = (stan: Stan, czy = true): Stan => (stan.etap ? { ...stan, etap: { ...stan.etap, ostrzezony: czy } } : stan);

export function tykniecie(przed: Chwila | undefined, teraz: Chwila | undefined): boolean {
	if (!przed || !teraz || przed.start !== teraz.start || teraz.zostalo <= 0 || przed.zostalo - teraz.zostalo > SPOZNIENIE_DZWIEKU_MS) return false;
	return PROGI_ODLICZANIA.some((prog) => teraz.zostalo <= prog && prog < przed.zostalo);
}

export const ostatniaMinuta = (etap: WidokEtapu | undefined) => etap?.faza === 'ostatniaMinuta';
