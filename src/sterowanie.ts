import { normalizuj, PLAN, wPauzie, wznow, zacznij, type Odcinek, type Rodzaj, type Stan, type Wybor } from './bak';
import { dlugoscPrzerwy, ostatniaPraca } from './przerwy';

const domyslne: Record<Rodzaj, number> = { praca: PLAN.praca[0], plytka: 0, przerwa: PLAN.przerwy[0] };

function najpozniejszyOdcinek(stan: Stan, rodzaj: Rodzaj): Odcinek | undefined {
	return Object.values(stan.dni)
		.flatMap((d) => d.odcinki)
		.filter((o) => o.rodzaj === rodzaj)
		.reduce<Odcinek | undefined>((najpozniejszy, o) => (!najpozniejszy || o.start > najpozniejszy.start ? o : najpozniejszy), undefined);
}

export function wyborRodzaju(stan: Stan, rodzaj: Rodzaj, teraz: number): Wybor {
	if (rodzaj === 'przerwa') return { rodzaj, minuty: dlugoscPrzerwy(ostatniaPraca(stan, teraz)) };
	if (rodzaj === 'plytka') return { rodzaj, minuty: 0 };
	if (stan.ostatni?.rodzaj === rodzaj) return stan.ostatni;
	return { rodzaj, minuty: najpozniejszyOdcinek(stan, rodzaj)?.minuty ?? domyslne[rodzaj] };
}

export const WYBIERZ_DLUGOSC = 'wybierzDlugosc';

export function stuknijRodzaj(stan: Stan, rodzaj: Rodzaj, teraz: number): Stan | typeof WYBIERZ_DLUGOSC {
	const etap = normalizuj(stan, teraz).etap;
	if (etap?.rodzaj === rodzaj) return wPauzie(etap) ? wznow(stan, teraz) : rodzaj === 'plytka' ? stan : WYBIERZ_DLUGOSC;
	return zacznij(stan, rodzaj, wyborRodzaju(stan, rodzaj, teraz).minuty, teraz);
}
