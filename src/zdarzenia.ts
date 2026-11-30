import type { StanBloku } from './bak';

export interface Migawka {
	startEtapu?: number;
	poCzasie: boolean;
	zrobione: boolean[];
}

export interface Zdarzenia {
	start: boolean;
	koniec: boolean;
	skonczoneBloki: number[];
}

export function migawka(startEtapu: number | undefined, poCzasie: boolean, stanyBlokow: readonly StanBloku[]): Migawka {
	return { startEtapu, poCzasie, zrobione: stanyBlokow.map((s) => s === 'zrobiony') };
}

export function zdarzenia(poprzednia: Migawka | undefined, obecna: Migawka): Zdarzenia {
	if (!poprzednia) return { start: false, koniec: false, skonczoneBloki: [] };
	const tenSamEtap = obecna.startEtapu !== undefined && obecna.startEtapu === poprzednia.startEtapu;
	return {
		start: obecna.startEtapu !== undefined && !tenSamEtap,
		koniec: tenSamEtap && obecna.poCzasie && !poprzednia.poCzasie,
		skonczoneBloki: obecna.zrobione.flatMap((zrobiony, i) => (zrobiony && !poprzednia.zrobione[i] ? [i] : []))
	};
}
