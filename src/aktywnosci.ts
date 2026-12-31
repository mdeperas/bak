import type { Dzien } from './bak';

export interface Aktywnosc {
	id: string;
	znak: string;
	nazwa: string;
	podpis: string;
	ruch: boolean;
}

export const ID_POSILKU = 'posilek';

export const AKTYWNOSCI: readonly Aktywnosc[] = [
	{ id: 'toaleta', znak: '🚽', nazwa: 'Toaleta', podpis: 'Toaleta', ruch: false },
	{ id: 'zmywarka', znak: '🍽️', nazwa: 'Zmywarka', podpis: 'Zmywarka', ruch: false },
	{ id: 'pralka', znak: '🧺', nazwa: 'Pralka', podpis: 'Pralka', ruch: false },
	{ id: 'mata', znak: '🦔', nazwa: 'Igły (mata z kolcami)', podpis: 'Igły', ruch: false },
	{ id: 'prysznic', znak: '🚿', nazwa: 'Prysznic', podpis: 'Prysznic', ruch: false },
	{ id: 'silowy', znak: '🏋️', nazwa: 'Trening siłowy', podpis: 'Siłowy', ruch: true },
	{ id: 'bieg', znak: '🏃', nazwa: 'Bieg', podpis: 'Bieg', ruch: true },
	{ id: 'pies', znak: '🐕', nazwa: 'Spacer z psem', podpis: 'Spacer', ruch: true },
	{ id: ID_POSILKU, znak: '🍳', nazwa: 'Obiad / posiłek', podpis: 'Posiłek', ruch: false }
];

export const aktywnoscWgId = (id: string | undefined) => AKTYWNOSCI.find((a) => a.id === id);

export const aktywnoscPrzerwy = (d: Pick<Dzien, 'aktywnosci'> | undefined, start: number) => aktywnoscWgId(d?.aktywnosci?.find((w) => w.start === start)?.id);

export const startyRuchowychAktywnosci = (d: Pick<Dzien, 'aktywnosci'>) => (d.aktywnosci ?? []).filter((w) => aktywnoscWgId(w.id)?.ruch).map((w) => w.start);

export const opisAktywnosci = (a: Aktywnosc) => `${a.znak} ${a.nazwa}`;
