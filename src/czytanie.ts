import { MINUTA } from './stoper';

export const CEL_STARTOWY_MIN = 30;
export const WZROST_CELU_MIN = 5;
export const DNI_SERII = 7;

export interface StanCzytania {
	celMin: number;
	seria: number;
	zaliczony: boolean;
}

function numerDnia(klucz: string): number {
	const [rok, miesiac, dzien] = klucz.split('-').map(Number);
	return Date.UTC(rok, miesiac - 1, dzien) / 86_400_000;
}

export function stanCzytania(historia: Record<string, number>, klucz: string): StanCzytania {
	let celMin = CEL_STARTOWY_MIN;
	let seria = 0;
	let ostatniZaliczony = -Infinity;
	for (const dzien of Object.keys(historia).sort()) {
		if (dzien >= klucz) break;
		if (historia[dzien] < celMin * MINUTA) continue;
		const numer = numerDnia(dzien);
		seria = ostatniZaliczony === numer - 1 ? seria + 1 : 1;
		ostatniZaliczony = numer;
		if (seria < DNI_SERII) continue;
		celMin += WZROST_CELU_MIN;
		seria = 0;
	}
	const doWczoraj = ostatniZaliczony === numerDnia(klucz) - 1 ? seria : 0;
	const zaliczony = (historia[klucz] ?? 0) >= celMin * MINUTA;
	return { celMin, seria: doWczoraj + (zaliczony ? 1 : 0), zaliczony };
}
