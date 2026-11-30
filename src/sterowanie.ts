import { normalizuj, wPauzie, wznow, zacznij, type Stan, type Wybor } from './bak';

export interface Transport {
	start: boolean;
	pauza: boolean;
	stop: boolean;
}

export function ostatniWybor(stan: Stan): Wybor | undefined {
	return stan.etap ? { rodzaj: stan.etap.rodzaj, minuty: stan.etap.minuty } : stan.ostatni;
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
