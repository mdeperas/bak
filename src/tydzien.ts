import { krotko, normalizuj, odcinkiDnia, tydzien, type DzienTygodnia, type Stan } from './bak';
import { stanCzytania, type StanCzytania } from './czytanie';
import { treningDnia, type Ustawienia } from './dzien';
import { historiaCzytania, nawykiDnia, type Nawyki, type RodzajStopera } from './nawyki';
import { ruchRazem } from './ruch';
import { MINUTA } from './stoper';

export const CEL_SILOWYCH = 2;

export interface DzienRazem extends DzienTygodnia {
	nawyki: Record<RodzajStopera, number>;
	czytanie: StanCzytania;
	silowy: boolean;
}

export interface SumaNawykow {
	nawyki: Record<RodzajStopera, number>;
	dniCzytania: number;
	silowe: number;
}

const poludnie = (klucz: string) => new Date(`${klucz}T12:00:00`).getTime();

export function tydzienRazem(surowy: Stan, nawyki: Nawyki, ustawienia: Ustawienia, teraz: number, przesuniecieTygodni: number): DzienRazem[] {
	const stan = normalizuj(surowy, teraz);
	const historia = historiaCzytania(nawyki, teraz);
	return tydzien(stan, teraz, przesuniecieTygodni).map((d) => {
		const n = nawykiDnia(nawyki, d.klucz, teraz);
		const trening = treningDnia(poludnie(d.klucz), ustawienia, d.trening);
		const zapis = stan.dni[d.klucz] ?? { odcinki: [], dolewki: 0 };
		return { ...d, ruch: ruchRazem(odcinkiDnia(stan, d.klucz, teraz), zapis, n, trening), nawyki: n.czasy, czytanie: stanCzytania(historia, d.klucz), silowy: n.silowy };
	});
}

export function sumaNawykow(dni: DzienRazem[]): SumaNawykow {
	const razem = (rodzaj: RodzajStopera) => dni.reduce((suma, d) => suma + d.nawyki[rodzaj], 0);
	return {
		nawyki: { czytanie: razem('czytanie'), bieg: razem('bieg'), rower: razem('rower') },
		dniCzytania: dni.filter((d) => d.czytanie.zaliczony).length,
		silowe: dni.filter((d) => d.silowy).length
	};
}

export const pelneMinuty = (ms: number) => Math.floor(ms / MINUTA);

export function pozycjeNawykow(d: DzienRazem): string[] {
	const { czytanie, bieg, rower } = d.nawyki;
	return [
		czytanie >= MINUTA && `czytanie ${pelneMinuty(czytanie)}/${d.czytanie.celMin} min`,
		bieg >= MINUTA && `bieg ${pelneMinuty(bieg)} min`,
		rower >= MINUTA && `rowerek ${pelneMinuty(rower)} min`,
		d.silowy && 'siłowy ✓'
	].filter((p): p is string => !!p);
}

export const opisSumy = ({ nawyki, dniCzytania, silowe }: SumaNawykow) => ({
	czytanie: `Czytanie: ${krotko(nawyki.czytanie)} · cel ${dniCzytania}/7 dni`,
	ruch: [nawyki.bieg >= MINUTA && `bieg: ${krotko(nawyki.bieg)}`, nawyki.rower >= MINUTA && `rowerek: ${krotko(nawyki.rower)}`, `siłowy ${silowe}/${CEL_SILOWYCH}`].filter(Boolean).join(' · ').replace(/^./, (litera) => litera.toUpperCase())
});
