import { kluczDnia, MINUTA, normalizuj, odcinkiDnia, PLAN, wPauzie, type Krok, type Stan } from './bak';
import { dopisek, stoper } from './stoper';

export const KROK_MS = PLAN.krokMin * MINUTA;
export const DOMKNIECIE_MS = PLAN.domkniecieMin * MINUTA;
const SPOZNIENIE_DZWIEKU_MS = 2000;

export type FazaKroku = 'trwa' | 'domykanie' | 'zwolnij';

export interface WidokKroku {
	cel?: string;
	notatka?: string;
	praca: number;
	faza: FazaKroku;
	nadwyzka: number;
	pracaTrwa: boolean;
}

export function pracaKroku(stan: Stan, teraz: number): number {
	const krok = stan.krok;
	if (!krok) return 0;
	const s = normalizuj(stan, teraz);
	const od = kluczDnia(krok.start);
	const klucze = new Set([...Object.keys(s.dni), kluczDnia(teraz)].filter((k) => k >= od));
	return [...klucze]
		.flatMap((klucz) => odcinkiDnia(s, klucz, teraz))
		.filter((o) => o.rodzaj === 'praca')
		.reduce((suma, o) => suma + Math.max(0, Math.min(o.koniec, teraz) - Math.max(o.start, krok.start)), 0);
}

export function fazaKroku(praca: number): FazaKroku {
	if (praca >= KROK_MS + DOMKNIECIE_MS) return 'zwolnij';
	return praca >= KROK_MS ? 'domykanie' : 'trwa';
}

const pracaBiegnie = (stan: Stan) => stan.etap?.rodzaj === 'praca' && !wPauzie(stan.etap);

export function widokKroku(stan: Stan, teraz: number): WidokKroku | undefined {
	const krok = stan.krok;
	if (!krok) return undefined;
	const praca = pracaKroku(stan, teraz);
	return { cel: krok.cel, notatka: krok.notatka, praca, faza: fazaKroku(praca), nadwyzka: Math.max(0, praca - KROK_MS), pracaTrwa: pracaBiegnie(stan) };
}

export function czasKroku(widok: WidokKroku): { podpis: string; czas: string } {
	if (widok.faza === 'trwa') return { podpis: 'krok', czas: stoper(widok.praca) };
	return { podpis: 'zwolnij', czas: dopisek(widok.nadwyzka) };
}

export function komunikatKroku(widok: WidokKroku | undefined): string | undefined {
	if (!widok?.pracaTrwa) return undefined;
	if (widok.faza === 'domykanie') return `${PLAN.domkniecieMin} min na domknięcie · zapisz, gdzie jesteś`;
	if (widok.faza === 'zwolnij') return 'Zwolnij · domknij albo przerwij krok';
	return undefined;
}

export function sygnalKroku(stan: Stan, teraz: number): 'zagraj' | 'cicho' | undefined {
	const krok = stan.krok;
	if (!krok || krok.zasygnalizowany || !pracaBiegnie(normalizuj(stan, teraz))) return undefined;
	const praca = pracaKroku(stan, teraz);
	if (praca < KROK_MS) return undefined;
	return praca - KROK_MS <= SPOZNIENIE_DZWIEKU_MS ? 'zagraj' : 'cicho';
}

const zamkniete = (stan: Stan) =>
	Object.values(stan.dni)
		.flatMap((d) => d.kroki ?? [])
		.sort((a, b) => (a.koniec ?? a.start) - (b.koniec ?? b.start));

function startZWczoraj(stan: Stan, teraz: number): Krok | undefined {
	const dzis = kluczDnia(teraz);
	const klucz = Object.keys(stan.dni)
		.filter((k) => k < dzis && stan.dni[k].startJutro)
		.sort()
		.at(-1);
	const cel = klucz && stan.dni[klucz].startJutro;
	if (!cel) return undefined;
	const dzisiejsze = [...(stan.dni[dzis]?.kroki ?? []), ...(stan.krok ? [stan.krok] : [])];
	return dzisiejsze.some((k) => k.cel === cel) ? undefined : { start: teraz, cel };
}

export function podpowiedz(stan: Stan, teraz: number): Krok | undefined {
	const kroki = zamkniete(stan);
	const ostatni = [...kroki].reverse().find((k) => !k.domkniety && (k.cel || k.notatka));
	const pozniejsze = ostatni ? [...kroki.filter((k) => k.start >= (ostatni.koniec ?? ostatni.start)), ...(stan.krok ? [stan.krok] : [])] : [];
	const podjety = !ostatni || (ostatni.cel !== undefined && pozniejsze.some((k) => k.cel === ostatni.cel));
	return podjety ? startZWczoraj(stan, teraz) : ostatni;
}

export const domknieteDzisiaj = (stan: Stan, teraz: number) => (stan.dni[kluczDnia(teraz)]?.kroki ?? []).filter((k) => k.domkniety).length;

export function liczbaKrokow(n: number): string {
	if (n === 1) return 'domknięty krok';
	const reszta10 = n % 10;
	const reszta100 = n % 100;
	return reszta10 >= 2 && reszta10 <= 4 && (reszta100 < 12 || reszta100 > 14) ? 'domknięte kroki' : 'domkniętych kroków';
}
