export const PLAN = {
	bloki: 3,
	blokMin: 90,
	duzaPrzerwaMin: 20,
	praca: [20, 25, 30],
	przerwy: [5, 10],
	dolewkaMin: 90
} as const;

export const MINUTA = 60_000;
export const NAJKROTSZY_ODCINEK_MS = 1000;

export type Rodzaj = 'praca' | 'przerwa';

export interface Odcinek {
	rodzaj: Rodzaj;
	minuty: number;
	start: number;
	koniec: number;
}

export interface Etap {
	rodzaj: Rodzaj;
	minuty: number;
	start: number;
	liczonyOd?: number;
	zasygnalizowany: boolean;
}

export interface Dzien {
	odcinki: Odcinek[];
	dolewki: number;
}

export interface Stan {
	wersja: 1;
	dni: Record<string, Dzien>;
	etap?: Etap;
}

export type StanBloku = 'zrobiony' | 'trwa' | 'zaczety' | 'czeka';

export interface Blok {
	stan: StanBloku;
	extra: boolean;
	wypelnienie: number;
}

export interface WidokEtapu {
	rodzaj: Rodzaj;
	minuty: number;
	uplynelo: number;
	zostalo: number;
	nadwyzka: number;
}

export interface WidokDnia {
	napisZostalo: string;
	pojemnosc: number;
	zuzyte: number;
	zostalo: number;
	rezerwaZostalo: number;
	planZostalo: number;
	ponad: number;
	dolewki: number;
	moznaCofnacDolewke: boolean;
	bloki: Blok[];
	etap?: WidokEtapu;
	komunikat?: string;
}

export interface DzienTygodnia {
	klucz: string;
	praca: number;
	plan: number;
	ponadPlan: number;
}

export const pustyStan = (): Stan => ({ wersja: 1, dni: {} });

export function kluczDnia(ms: number): string {
	const d = new Date(ms);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function polnocPo(ms: number): number {
	const d = new Date(ms);
	return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
}

const pustyDzien = (): Dzien => ({ odcinki: [], dolewki: 0 });

function dzien(stan: Stan, klucz: string): Dzien {
	return stan.dni[klucz] ?? pustyDzien();
}

const liczonyOd = (etap: Etap) => etap.liczonyOd ?? etap.start;

function zZamknietym(stan: Stan, koniec: number): Stan {
	if (!stan.etap) return stan;
	const { rodzaj, minuty } = stan.etap;
	const start = liczonyOd(stan.etap);
	const klucz = kluczDnia(start);
	const d = dzien(stan, klucz);
	if (koniec - start < NAJKROTSZY_ODCINEK_MS) return { wersja: 1, dni: stan.dni };
	const odcinek: Odcinek = { rodzaj, minuty, start, koniec };
	return { wersja: 1, dni: { ...stan.dni, [klucz]: { ...d, odcinki: [...d.odcinki, odcinek] } } };
}

export function normalizuj(stan: Stan, teraz: number): Stan {
	let wynik = stan;
	while (wynik.etap && teraz >= polnocPo(liczonyOd(wynik.etap))) {
		const polnoc = polnocPo(liczonyOd(wynik.etap));
		wynik = { ...zZamknietym(wynik, polnoc), etap: { ...wynik.etap, liczonyOd: polnoc } };
	}
	return wynik;
}

export function zacznij(stan: Stan, rodzaj: Rodzaj, minuty: number, teraz: number): Stan {
	const zamkniety = zZamknietym(normalizuj(stan, teraz), teraz);
	return { ...zamkniety, etap: { rodzaj, minuty, start: teraz, zasygnalizowany: false } };
}

export function zatrzymaj(stan: Stan, teraz: number): Stan {
	return zZamknietym(normalizuj(stan, teraz), teraz);
}

export function dolej(stan: Stan, teraz: number): Stan {
	const s = normalizuj(stan, teraz);
	const klucz = kluczDnia(teraz);
	const d = dzien(s, klucz);
	return { ...s, dni: { ...s.dni, [klucz]: { ...d, dolewki: d.dolewki + 1 } } };
}

export function cofnijDolewke(stan: Stan, teraz: number): Stan {
	const s = normalizuj(stan, teraz);
	if (!widokDnia(s, teraz).moznaCofnacDolewke) return s;
	const klucz = kluczDnia(teraz);
	const d = dzien(s, klucz);
	return { ...s, dni: { ...s.dni, [klucz]: { ...d, dolewki: d.dolewki - 1 } } };
}

export function wyzeruj(stan: Stan, teraz: number): Stan {
	const s = normalizuj(stan, teraz);
	const klucz = kluczDnia(teraz);
	const dni = { ...s.dni };
	delete dni[klucz];
	return { wersja: 1, dni };
}

export function doSygnalu(stan: Stan, teraz: number): boolean {
	const etap = normalizuj(stan, teraz).etap;
	return !!etap && !etap.zasygnalizowany && teraz - etap.start >= etap.minuty * MINUTA;
}

export function zasygnalizowany(stan: Stan): Stan {
	return stan.etap ? { ...stan, etap: { ...stan.etap, zasygnalizowany: true } } : stan;
}

function odcinkiDnia(stan: Stan, klucz: string, teraz: number): Odcinek[] {
	const odcinki = [...dzien(stan, klucz).odcinki];
	const etap = stan.etap;
	if (etap && kluczDnia(liczonyOd(etap)) === klucz) odcinki.push({ rodzaj: etap.rodzaj, minuty: etap.minuty, start: liczonyOd(etap), koniec: Math.max(liczonyOd(etap), teraz) });
	return odcinki;
}

const pracaW = (odcinki: Odcinek[]) => odcinki.filter((o) => o.rodzaj === 'praca').reduce((suma, o) => suma + (o.koniec - o.start), 0);

const blokMs = PLAN.blokMin * MINUTA;
const dolewkaMs = PLAN.dolewkaMin * MINUTA;
const planMs = PLAN.bloki * blokMs;
const duzaPrzerwaMs = PLAN.duzaPrzerwaMin * MINUTA;

function ostatniaPracaZBlokiem(odcinki: Odcinek[]): Odcinek | undefined {
	let przed = 0;
	let ostatnia: Odcinek | undefined;
	let zBlokiem = false;
	for (const o of odcinki) {
		if (o.rodzaj !== 'praca') continue;
		const po = przed + (o.koniec - o.start);
		ostatnia = o;
		zBlokiem = Math.floor(po / blokMs) > Math.floor(przed / blokMs);
		przed = po;
	}
	return zBlokiem ? ostatnia : undefined;
}

const minuty = (ms: number) => Math.ceil(ms / MINUTA);

function komunikat(etap: Etap | undefined, odcinki: Odcinek[], teraz: number, pusty: boolean): string | undefined {
	const zamkniete = etap ? odcinki.slice(0, -1) : odcinki;
	const blok = ostatniaPracaZBlokiem(zamkniete);
	if (etap?.rodzaj === 'praca') {
		if (ostatniaPracaZBlokiem(odcinki) === odcinki.at(-1)) return 'Blok zrobiony. Czas na dużą przerwę';
		const przerwa = blok ? etap.start - blok.koniec : Infinity;
		if (przerwa < duzaPrzerwaMs) return `Przerwa po bloku za krótka: ${Math.floor(przerwa / MINUTA)} z ${PLAN.duzaPrzerwaMin} min`;
	} else if (blok) {
		const zostalo = duzaPrzerwaMs - (teraz - blok.koniec);
		if (zostalo > 0) return `Duża przerwa: jeszcze ${minuty(zostalo)} min`;
	}
	return pusty ? 'Bak pusty' : undefined;
}

export function widokDnia(surowy: Stan, teraz: number): WidokDnia {
	const stan = normalizuj(surowy, teraz);
	const klucz = kluczDnia(teraz);
	const odcinki = odcinkiDnia(stan, klucz, teraz);
	const dolewki = dzien(stan, klucz).dolewki;
	const zuzyte = pracaW(odcinki);
	const rezerwa = dolewki * dolewkaMs;
	const pojemnosc = planMs + rezerwa;
	const zostalo = Math.max(0, pojemnosc - zuzyte);
	const rezerwaZostalo = Math.min(rezerwa, zostalo);
	const ponad = Math.max(0, zuzyte - pojemnosc);
	const etap = stan.etap && kluczDnia(liczonyOd(stan.etap)) === klucz ? stan.etap : undefined;
	const wToku: StanBloku = etap?.rodzaj === 'praca' ? 'trwa' : 'zaczety';
	const liczbaBlokow = Math.max(PLAN.bloki + dolewki, Math.ceil(zuzyte / blokMs));
	const bloki: Blok[] = Array.from({ length: liczbaBlokow }, (_, i) => {
		const wypelnienie = Math.min(1, Math.max(0, (zuzyte - i * blokMs) / blokMs));
		return { stan: wypelnienie >= 1 ? 'zrobiony' : wypelnienie > 0 ? wToku : 'czeka', extra: i >= PLAN.bloki, wypelnienie };
	});
	const widokEtapu = etap && {
		rodzaj: etap.rodzaj,
		minuty: etap.minuty,
		uplynelo: teraz - etap.start,
		zostalo: Math.max(0, etap.minuty * MINUTA - (teraz - etap.start)),
		nadwyzka: Math.max(0, teraz - etap.start - etap.minuty * MINUTA)
	};
	return {
		napisZostalo: czas(Math.max(0, pojemnosc - Math.floor(zuzyte / MINUTA) * MINUTA)),
		pojemnosc,
		zuzyte,
		zostalo,
		rezerwaZostalo,
		planZostalo: zostalo - rezerwaZostalo,
		ponad,
		dolewki,
		moznaCofnacDolewke: dolewki > 0 && zuzyte <= pojemnosc - dolewkaMs,
		bloki,
		etap: widokEtapu,
		komunikat: komunikat(etap, odcinki, teraz, zuzyte > 0 && zostalo === 0)
	};
}

export function poniedzialek(ms: number, przesuniecieTygodni = 0): number {
	const d = new Date(ms);
	const odPoniedzialku = (d.getDay() + 6) % 7;
	return new Date(d.getFullYear(), d.getMonth(), d.getDate() - odPoniedzialku + 7 * przesuniecieTygodni).getTime();
}

export function tydzien(surowy: Stan, teraz: number, przesuniecieTygodni: number): DzienTygodnia[] {
	const stan = normalizuj(surowy, teraz);
	const start = new Date(poniedzialek(teraz, przesuniecieTygodni));
	return Array.from({ length: 7 }, (_, i) => {
		const klucz = kluczDnia(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i).getTime());
		const praca = pracaW(odcinkiDnia(stan, klucz, teraz));
		return { klucz, praca, plan: planMs, ponadPlan: Math.max(0, praca - planMs) };
	});
}

export function czas(ms: number): string {
	const wszystkie = Math.floor(Math.max(0, ms) / MINUTA);
	const h = Math.floor(wszystkie / 60);
	const m = wszystkie % 60;
	if (h === 0) return `${m} min`;
	return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function zegar(ms: number): string {
	const sekundy = Math.ceil(Math.max(0, ms) / 1000);
	return `${Math.floor(sekundy / 60)}:${String(sekundy % 60).padStart(2, '0')}`;
}

export const nadwyzkaTekst = (ms: number) => `+${Math.max(1, Math.floor(ms / MINUTA))} min`;

const liczba = (w: unknown): w is number => typeof w === 'number' && Number.isFinite(w);
const rodzaj = (w: unknown): w is Rodzaj => w === 'praca' || w === 'przerwa';

function odcinek(w: unknown): w is Odcinek {
	const o = w as Odcinek;
	return typeof w === 'object' && w !== null && rodzaj(o.rodzaj) && liczba(o.minuty) && liczba(o.start) && liczba(o.koniec);
}

export function dekoduj(tekst: string | null): Stan | undefined {
	if (tekst === null) return pustyStan();
	try {
		const w = JSON.parse(tekst) as Stan;
		if (w?.wersja !== 1 || typeof w.dni !== 'object' || w.dni === null) return undefined;
		for (const [klucz, d] of Object.entries(w.dni)) {
			if (!/^\d{4}-\d\d-\d\d$/.test(klucz) || !Array.isArray(d?.odcinki) || !d.odcinki.every(odcinek) || !liczba(d.dolewki)) return undefined;
		}
		const e = w.etap;
		if (e !== undefined && !(rodzaj(e?.rodzaj) && liczba(e.minuty) && liczba(e.start) && (e.liczonyOd === undefined || liczba(e.liczonyOd)) && typeof e.zasygnalizowany === 'boolean')) return undefined;
		return { wersja: 1, dni: w.dni, ...(e ? { etap: e } : {}) };
	} catch {
		return undefined;
	}
}

export function krotko(ms: number): string {
	const wszystkie = Math.floor(Math.max(0, ms) / MINUTA);
	return `${Math.floor(wszystkie / 60)}:${String(wszystkie % 60).padStart(2, '0')}`;
}
