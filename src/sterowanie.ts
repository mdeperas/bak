import { normalizuj, wPauzie, wznow, zacznij, type Rodzaj, type Stan, type Wybor } from './bak';
import { dlugoscPrzerwy, ostatniaPraca } from './przerwy';

export function wyborRodzaju(stan: Stan, rodzaj: Rodzaj, teraz: number): Wybor {
	return { rodzaj, minuty: rodzaj === 'przerwa' ? dlugoscPrzerwy(ostatniaPraca(stan, teraz)) : 0 };
}

export const WYBIERZ_DLUGOSC = 'wybierzDlugosc';

export function stuknijRodzaj(stan: Stan, rodzaj: Rodzaj, teraz: number): Stan | typeof WYBIERZ_DLUGOSC {
	const etap = normalizuj(stan, teraz).etap;
	if (etap?.rodzaj === rodzaj) return wPauzie(etap) ? wznow(stan, teraz) : rodzaj === 'przerwa' ? WYBIERZ_DLUGOSC : stan;
	return zacznij(stan, rodzaj, wyborRodzaju(stan, rodzaj, teraz).minuty, teraz);
}
