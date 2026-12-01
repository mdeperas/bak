import { krotko } from './bak';
import { dopisek, MINUTA } from './stoper';

export const ZAKRES_PRZERW = { od: 90 * MINUTA, do: 130 * MINUTA };

export type StanPrzerw = 'ponizej' | 'wZakresie' | 'powyzej';

export interface LimitPrzerw {
	stan: StanPrzerw;
	zakres: string;
	znak: string;
}

const zakres = `${krotko(ZAKRES_PRZERW.od)}–${krotko(ZAKRES_PRZERW.do)}`;

export function limitPrzerw(przerwyMs: number): LimitPrzerw {
	if (przerwyMs > ZAKRES_PRZERW.do) return { stan: 'powyzej', zakres, znak: dopisek(przerwyMs - ZAKRES_PRZERW.do) };
	if (przerwyMs >= ZAKRES_PRZERW.od) return { stan: 'wZakresie', zakres, znak: '✓' };
	return { stan: 'ponizej', zakres, znak: '' };
}

export function tonPrzerw(przerwyMs: number, przerwaTrwa: boolean, dzien: string, zagranyDzien: string | null): 'zagraj' | 'zapamietaj' | undefined {
	if (przerwyMs <= ZAKRES_PRZERW.do || zagranyDzien === dzien) return undefined;
	return przerwaTrwa ? 'zagraj' : 'zapamietaj';
}
