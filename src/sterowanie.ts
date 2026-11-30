import { normalizuj, wPauzie, wznow, zacznij, type Odcinek, type Stan, type Wybor } from './bak';

export interface Transport {
	start: boolean;
	pauza: boolean;
	stop: boolean;
}

function ostatniWybor(stan: Stan): Wybor | undefined {
	if (stan.etap) return { rodzaj: stan.etap.rodzaj, minuty: stan.etap.minuty };
	if (stan.ostatni) return stan.ostatni;
	const ostatniOdcinek = Object.values(stan.dni)
		.flatMap((d) => d.odcinki)
		.reduce<Odcinek | undefined>((najpozniejszy, o) => (!najpozniejszy || o.start > najpozniejszy.start ? o : najpozniejszy), undefined);
	return ostatniOdcinek && { rodzaj: ostatniOdcinek.rodzaj, minuty: ostatniOdcinek.minuty };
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
