import { normalizuj, PLAN, wPauzie, wznow, zacznij, type Odcinek, type Rodzaj, type Stan, type Wybor } from './bak';

export interface Transport {
	start: boolean;
	pauza: boolean;
	stop: boolean;
}

const domyslne: Record<Rodzaj, number> = { praca: PLAN.praca[0], przerwa: PLAN.przerwy[0] };

function najpozniejszyOdcinek(stan: Stan, rodzaj?: Rodzaj): Odcinek | undefined {
	return Object.values(stan.dni)
		.flatMap((d) => d.odcinki)
		.filter((o) => !rodzaj || o.rodzaj === rodzaj)
		.reduce<Odcinek | undefined>((najpozniejszy, o) => (!najpozniejszy || o.start > najpozniejszy.start ? o : najpozniejszy), undefined);
}

function ostatniWybor(stan: Stan): Wybor | undefined {
	if (stan.etap) return { rodzaj: stan.etap.rodzaj, minuty: stan.etap.minuty };
	if (stan.ostatni) return stan.ostatni;
	const ostatniOdcinek = najpozniejszyOdcinek(stan);
	return ostatniOdcinek && { rodzaj: ostatniOdcinek.rodzaj, minuty: ostatniOdcinek.minuty };
}

export function wyborRodzaju(stan: Stan, rodzaj: Rodzaj): Wybor {
	if (stan.ostatni?.rodzaj === rodzaj) return stan.ostatni;
	return { rodzaj, minuty: najpozniejszyOdcinek(stan, rodzaj)?.minuty ?? domyslne[rodzaj] };
}

export function przelaczRodzaj(stan: Stan, rodzaj: Rodzaj, teraz: number): Stan | undefined {
	const etap = normalizuj(stan, teraz).etap;
	if (!etap || etap.rodzaj === rodzaj) return undefined;
	return zacznij(stan, rodzaj, wyborRodzaju(stan, rodzaj).minuty, teraz);
}

export function transport(stan: Stan, teraz: number): Transport {
	const etap = normalizuj(stan, teraz).etap;
	if (!etap) return { start: !!ostatniWybor(stan), pauza: false, stop: false };
	const spauzowany = wPauzie(etap);
	return { start: spauzowany, pauza: !spauzowany, stop: true };
}

export function start(stan: Stan, teraz: number): Stan {
	const s = normalizuj(stan, teraz);
	if (s.etap) return wPauzie(s.etap) ? wznow(s, teraz) : s;
	const wybor = ostatniWybor(s);
	return wybor ? zacznij(s, wybor.rodzaj, wybor.minuty, teraz) : s;
}
