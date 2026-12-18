import { kluczDnia, MINUTA, normalizuj, odcinkiDnia, type Stan } from './bak';

export const PRACY_NA_MINUTE_PRZERWY = 6;
const PRACA_PRZED_UWAGA = 60 * MINUTA;

export function dlugoscPrzerwy(ostatniaPracaMs: number): number {
	if (ostatniaPracaMs <= 30 * MINUTA) return 5;
	if (ostatniaPracaMs <= 60 * MINUTA) return 10;
	return 15;
}

export function ostatniaPraca(stan: Stan, teraz: number): number {
	const odcinki = odcinkiDnia(normalizuj(stan, teraz), kluczDnia(teraz), teraz);
	let suma = 0;
	for (let i = odcinki.length - 1; i >= 0 && odcinki[i].rodzaj !== 'przerwa'; i--) if (odcinki[i].rodzaj === 'praca') suma += odcinki[i].koniec - odcinki[i].start;
	return suma;
}

export function maloPrzerw(pracaMs: number, przerwyMs: number): boolean {
	return pracaMs >= PRACA_PRZED_UWAGA && przerwyMs * PRACY_NA_MINUTE_PRZERWY < pracaMs;
}
