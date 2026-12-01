import type { Etap } from './bak';
import type { Faza } from './stoper';

export function dekodujAkceptacje(tekst: string | null): number | undefined {
	if (tekst === null) return undefined;
	const start = Number(tekst);
	return tekst.trim() !== '' && Number.isFinite(start) ? start : undefined;
}

export const zaakceptowany = (etap: Pick<Etap, 'start'> | undefined, akceptacja: number | undefined) => !!etap && etap.start === akceptacja;

export const moznaZaakceptowac = (etap: Pick<Etap, 'start'> | undefined, faza: Faza | undefined, pauza: boolean, akceptacja: number | undefined) =>
	faza === 'przekroczony' && !pauza && !zaakceptowany(etap, akceptacja);
