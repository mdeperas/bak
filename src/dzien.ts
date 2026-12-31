import { aktywnoscEtapu, kluczDnia, type Stan, type WersjaRuchu } from './bak';

export type Trening = 'bieg' | 'silowe' | 'brak';
export const TRENINGI: readonly Trening[] = ['bieg', 'silowe', 'brak'];
export const NAZWA_TRENINGU: Record<Trening, string> = { bieg: 'bieg', silowe: 'siłowe', brak: 'bez treningu' };

export interface KrokRytualu {
	godzina: string;
	tekst: string;
	sygnal: boolean;
}

export interface Ustawienia {
	poczatek: string;
	celBlokow: string;
	koniecPrzerwy: string;
	oknoRuchu: { od: string; do: string };
	treningi: Trening[];
	rytual: KrokRytualu[];
	przygotowanie: string;
	domkniecie: string;
}

export const DOMYSLNE_USTAWIENIA: Ustawienia = {
	poczatek: '08:40',
	celBlokow: '13:00',
	koniecPrzerwy: '14:30',
	oknoRuchu: { od: '13:00', do: '14:00' },
	treningi: ['brak', 'silowe', 'bieg', 'bieg', 'silowe', 'brak', 'brak'],
	rytual: [
		{ godzina: '12:40', tekst: 'Domknij krok: 5 min, notatka „gdzie jestem”', sygnal: true },
		{ godzina: '12:50', tekst: 'Przejście: status „trening 13:00–14:00, pilne: telefon”, woda, przebranie, słuchawki', sygnal: true },
		{ godzina: '13:00', tekst: 'Start treningu: Odpoczynek/ruch, wybierz wersję', sygnal: true },
		{ godzina: '13:25', tekst: 'Jedno zerknięcie w komunikator', sygnal: true },
		{ godzina: '13:50', tekst: 'Rozciąganie, prysznic', sygnal: true },
		{ godzina: '14:00', tekst: 'Obiad', sygnal: false }
	],
	przygotowanie: '20:30',
	domkniecie: '16:30'
};

export const TEKST_PRZYGOTOWANIA = 'Jutro trening: przygotuj strój, plan treningu, naładowane słuchawki, butelkę';
const SPOZNIENIE_MS = 60_000;
const KOMUNIKAT_MS = 10 * 60_000;
const RYTUAL_PO_OKNIE_MS = 15 * 60_000;

const godzina = (w: unknown): w is string => typeof w === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(w);
const trening = (w: unknown): w is Trening => TRENINGI.includes(w as Trening);
const krokRytualu = (w: unknown): w is KrokRytualu => {
	const k = w as KrokRytualu;
	return typeof w === 'object' && w !== null && godzina(k.godzina) && typeof k.tekst === 'string' && typeof k.sygnal === 'boolean';
};

export function dekodujUstawienia(tekst: string | null): Ustawienia {
	const d = DOMYSLNE_USTAWIENIA;
	try {
		const w = (JSON.parse(tekst ?? 'null') ?? {}) as Partial<Ustawienia>;
		return {
			poczatek: godzina(w.poczatek) ? w.poczatek : d.poczatek,
			celBlokow: godzina(w.celBlokow) ? w.celBlokow : d.celBlokow,
			koniecPrzerwy: godzina(w.koniecPrzerwy) ? w.koniecPrzerwy : d.koniecPrzerwy,
			oknoRuchu: { od: godzina(w.oknoRuchu?.od) ? w.oknoRuchu.od : d.oknoRuchu.od, do: godzina(w.oknoRuchu?.do) ? w.oknoRuchu.do : d.oknoRuchu.do },
			treningi: Array.isArray(w.treningi) && w.treningi.length === 7 && w.treningi.every(trening) ? w.treningi : d.treningi,
			rytual: Array.isArray(w.rytual) && w.rytual.every(krokRytualu) ? w.rytual : d.rytual,
			przygotowanie: godzina(w.przygotowanie) ? w.przygotowanie : d.przygotowanie,
			domkniecie: godzina(w.domkniecie) ? w.domkniecie : d.domkniecie
		};
	} catch {
		return d;
	}
}

export function chwilaDnia(teraz: number, hhmm: string, przesuniecieDni = 0): number {
	const [h, m] = hhmm.split(':').map(Number);
	const d = new Date(teraz);
	return new Date(d.getFullYear(), d.getMonth(), d.getDate() + przesuniecieDni, h, m).getTime();
}

const dzienTygodnia = (teraz: number, przesuniecieDni = 0) => (new Date(chwilaDnia(teraz, '12:00', przesuniecieDni)).getDay() + 6) % 7;

export function treningDnia(teraz: number, u: Ustawienia, zamiana: Trening | undefined, przesuniecieDni = 0): Trening {
	return (przesuniecieDni === 0 ? zamiana : undefined) ?? u.treningi[dzienTygodnia(teraz, przesuniecieDni)];
}

export const nastepnyTrening = (t: Trening): Trening => TRENINGI[(TRENINGI.indexOf(t) + 1) % TRENINGI.length];

export const WERSJE_RUCHU_OPIS: Record<WersjaRuchu, { znak: string; nazwa: string; podpis: Record<Exclude<Trening, 'brak'>, string>; opis: Record<Exclude<Trening, 'brak'>, string> }> = {
	pelna: { znak: '🟢', nazwa: 'Pełna', podpis: { bieg: '40 min', silowe: '30 min' }, opis: { bieg: 'bieg 40 min', silowe: 'siłowe 30 min' } },
	pol: { znak: '🟡', nazwa: 'Pół gwizdka', podpis: { bieg: '15 min', silowe: '3 serie' }, opis: { bieg: '15 min truchtu', silowe: '3 serie' } },
	awaria: { znak: '🔴', nazwa: 'Awaria', podpis: { bieg: '3 przekąski', silowe: '3 przekąski' }, opis: { bieg: '3 przekąski siłowe po południu', silowe: '3 przekąski siłowe po południu' } }
};

export const wOknieRuchu = (teraz: number, u: Ustawienia) => teraz >= chwilaDnia(teraz, u.oknoRuchu.od) && teraz < chwilaDnia(teraz, u.oknoRuchu.do);

export const treningDzis = (stan: Stan, teraz: number, u: Ustawienia): Trening => treningDnia(teraz, u, stan.dni[kluczDnia(teraz)]?.trening);

export function treningWPrzerwie(stan: Stan, teraz: number, u: Ustawienia): Exclude<Trening, 'brak'> | undefined {
	const trening = treningDzis(stan, teraz, u);
	return stan.etap?.rodzaj === 'przerwa' && trening !== 'brak' && wOknieRuchu(teraz, u) ? trening : undefined;
}

export function kafelkiWidoczne(stan: Stan, teraz: number, u: Ustawienia): boolean {
	if (stan.etap?.rodzaj !== 'przerwa') return false;
	const czekaNaWersje = !!treningWPrzerwie(stan, teraz, u) && !stan.dni[kluczDnia(teraz)]?.oknoRuchu;
	return !czekaNaWersje || !!aktywnoscEtapu(stan);
}

export interface Przypomnienie {
	id: string;
	chwila: number;
	tekst: string;
	sygnal: boolean;
}

export function przypomnieniaDnia(teraz: number, u: Ustawienia, zamiana: Trening | undefined): Przypomnienie[] {
	const lista: Przypomnienie[] = [];
	if (treningDnia(teraz, u, zamiana) !== 'brak')
		u.rytual.forEach((k, i) => lista.push({ id: `rytual-${i}`, chwila: chwilaDnia(teraz, k.godzina), tekst: k.tekst, sygnal: k.sygnal }));
	lista.push({ id: 'domkniecie', chwila: chwilaDnia(teraz, u.domkniecie), tekst: 'Czas domknąć dzień', sygnal: true });
	if (treningDnia(teraz, u, undefined, 1) !== 'brak') lista.push({ id: 'przygotowanie', chwila: chwilaDnia(teraz, u.przygotowanie), tekst: TEKST_PRZYGOTOWANIA, sygnal: true });
	return lista.sort((a, b) => a.chwila - b.chwila);
}

export interface Zagrane {
	dzien: string;
	id: string[];
}

export function dekodujZagrane(tekst: string | null, dzien: string): Zagrane {
	try {
		const w = JSON.parse(tekst ?? 'null') as Zagrane | null;
		return w?.dzien === dzien && Array.isArray(w.id) ? { dzien, id: w.id.filter((x) => typeof x === 'string') } : { dzien, id: [] };
	} catch {
		return { dzien, id: [] };
	}
}

export function doZagrania(lista: Przypomnienie[], teraz: number, zagrane: Zagrane): { przypomnienie: Przypomnienie; glosno: boolean } | undefined {
	const p = lista.find((x) => !zagrane.id.includes(x.id) && teraz >= x.chwila);
	return p && { przypomnienie: p, glosno: p.sygnal && teraz - p.chwila <= SPOZNIENIE_MS };
}

export function komunikatPrzypomnienia(lista: Przypomnienie[], teraz: number): string | undefined {
	const ostatnie = lista.filter((p) => p.chwila <= teraz && teraz - p.chwila < (p.id === 'przygotowanie' ? 3 * KOMUNIKAT_MS : KOMUNIKAT_MS)).at(-1);
	return ostatnie?.tekst;
}

export interface KrokRytualuDzis {
	przypomnienie: Przypomnienie;
	numer: number;
	z: number;
}

export function biezacyKrokRytualu(lista: Przypomnienie[], teraz: number, odhaczone: string[], u: Ustawienia): KrokRytualuDzis | undefined {
	const kroki = lista.filter((p) => p.id.startsWith('rytual-'));
	const koniecOkna = chwilaDnia(teraz, u.oknoRuchu.do);
	const aktualny = (p: Przypomnienie) => p.chwila <= teraz && teraz < Math.max(koniecOkna, p.chwila) + RYTUAL_PO_OKNIE_MS;
	const numer = kroki.findIndex((p) => aktualny(p) && !odhaczone.includes(p.id));
	return numer < 0 ? undefined : { przypomnienie: kroki[numer], numer: numer + 1, z: kroki.length };
}

export const poDomknieciu = (teraz: number, u: Ustawienia) => teraz >= chwilaDnia(teraz, u.domkniecie);
