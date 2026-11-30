export interface Migawka {
	startEtapu?: number;
	poCzasie: boolean;
	zrobione: number;
}

export interface Zdarzenia {
	start: boolean;
	koniec: boolean;
	skonczoneBloki: number[];
}

export function migawka(startEtapu: number | undefined, poCzasie: boolean, stanyBlokow: readonly string[]): Migawka {
	return { startEtapu, poCzasie, zrobione: stanyBlokow.filter((s) => s === 'zrobiony').length };
}

export function zdarzenia(poprzednia: Migawka | undefined, obecna: Migawka): Zdarzenia {
	if (!poprzednia) return { start: false, koniec: false, skonczoneBloki: [] };
	const tenSamEtap = obecna.startEtapu !== undefined && obecna.startEtapu === poprzednia.startEtapu;
	const skonczoneBloki: number[] = [];
	for (let i = poprzednia.zrobione; i < obecna.zrobione; i++) skonczoneBloki.push(i);
	return {
		start: obecna.startEtapu !== undefined && !tenSamEtap,
		koniec: tenSamEtap && obecna.poCzasie && !poprzednia.poCzasie,
		skonczoneBloki
	};
}
