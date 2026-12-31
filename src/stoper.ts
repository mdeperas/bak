import type { Rodzaj } from './bak';

export const MINUTA = 60_000;
export const poczatekMinuty = (ms: number) => Math.floor(ms / MINUTA) * MINUTA;
export const FREESTYLE = 0;
export const PRZYPOMNIENIE_MIN: Record<Rodzaj, number> = { praca: 75, plytka: 60, przerwa: 10 };

export type Faza = 'trwa' | 'ostatniaMinuta' | 'przekroczony' | 'przypomniany';

export interface Odczyt {
	uplynelo: number;
	freestyle: boolean;
	prog: number;
	zostalo: number;
	nadwyzka: number;
	pierscien: number;
	faza: Faza;
}

export const czyFreestyle = (minuty: number) => minuty <= FREESTYLE;
export const progMs = (rodzaj: Rodzaj, minuty: number) => (czyFreestyle(minuty) ? PRZYPOMNIENIE_MIN[rodzaj] : minuty) * MINUTA;

function faza(freestyle: boolean, zostalo: number, pauza: boolean): Faza {
	if (zostalo <= 0) return freestyle ? 'przypomniany' : 'przekroczony';
	return !freestyle && !pauza && zostalo <= MINUTA ? 'ostatniaMinuta' : 'trwa';
}

export function odczyt(rodzaj: Rodzaj, minuty: number, uplynelo: number, pauza: boolean): Odczyt {
	const freestyle = czyFreestyle(minuty);
	const prog = progMs(rodzaj, minuty);
	const doProgu = prog - uplynelo;
	return {
		uplynelo,
		freestyle,
		prog,
		zostalo: Math.max(0, doProgu),
		nadwyzka: freestyle ? 0 : Math.max(0, -doProgu),
		pierscien: Math.min(1, Math.max(0, uplynelo / prog)),
		faza: faza(freestyle, doProgu, pauza)
	};
}

export function stoper(ms: number): string {
	const sekundy = Math.floor(Math.max(0, ms) / 1000);
	return `${Math.floor(sekundy / 60)}:${String(sekundy % 60).padStart(2, '0')}`;
}

export const duchCyfr = (tekst: string) => tekst.replace(/\d/g, '8');

export const dopisek = (ms: number) => `+${stoper(ms)}`;
