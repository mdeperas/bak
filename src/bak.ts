import { MINUTA, odczyt, progMs, type Odczyt } from './stoper';

export { MINUTA };

export const PLAN = {
	bloki: 3,
	blokMin: 90,
	duzaPrzerwaMin: 20,
	praca: [20, 25, 30],
	przerwy: [5, 10],
	dolewkaMin: 90,
	ostrzezenieMin: 5,
	najmniejszyBlokMin: 10
} as const;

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
	ostrzezony?: boolean;
	pauzaOd?: number;
	wstrzymane?: number;
}

export interface Przedzial {
	start: number;
	koniec: number;
}

export interface Dzien {
	odcinki: Odcinek[];
	dolewki: number;
	pauzy?: Przedzial[];
}

export interface Wybor {
	rodzaj: Rodzaj;
	minuty: number;
}

export interface Stan {
	wersja: 1;
	dni: Record<string, Dzien>;
	etap?: Etap;
	ostatni?: Wybor;
}

export type StanBloku = 'zrobiony' | 'trwa' | 'zaczety' | 'czeka';

export interface Blok {
	stan: StanBloku;
	extra: boolean;
	wypelnienie: number;
	praca: number;
	pojemnosc: number;
}

export interface WidokEtapu extends Odczyt {
	rodzaj: Rodzaj;
	minuty: number;
	pauza: boolean;
}

export interface WidokDnia {
	pojemnosc: number;
	zuzyte: number;
	zostalo: number;
	ponad: number;
	dolewki: number;
	rezerwa: number;
	moznaCofnacDolewke: boolean;
	nadwyzkaDnia: number;
	bloki: Blok[];
	etap?: WidokEtapu;
	komunikat?: string;
}

export interface DzienTygodnia {
	klucz: string;
	praca: number;
	przerwy: number;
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

export const uplynelo = (etap: Etap, teraz: number) => (etap.pauzaOd ?? teraz) - etap.start - (etap.wstrzymane ?? 0);
export const zostaloEtapu = (etap: Etap, teraz: number) => progMs(etap.rodzaj, etap.minuty) - uplynelo(etap, teraz);
export const wPauzie = (etap: Etap) => etap.pauzaOd !== undefined;

function zDopisanaPauza(stan: Stan, start: number, koniec: number): Stan {
	if (koniec - start < NAJKROTSZY_ODCINEK_MS) return stan;
	const klucz = kluczDnia(start);
	const d = dzien(stan, klucz);
	return { ...stan, dni: { ...stan.dni, [klucz]: { ...d, pauzy: [...(d.pauzy ?? []), { start, koniec }] } } };
}

function bezEtapu(stan: Stan, dni: Record<string, Dzien>): Stan {
	const { etap: _, ...reszta } = stan;
	return { ...reszta, dni };
}

function zZamknietym(stan: Stan, koniec: number): Stan {
	if (!stan.etap) return stan;
	if (stan.etap.pauzaOd !== undefined) return bezEtapu(stan, zDopisanaPauza(stan, stan.etap.pauzaOd, koniec).dni);
	const { rodzaj, minuty } = stan.etap;
	const start = liczonyOd(stan.etap);
	const klucz = kluczDnia(start);
	const d = dzien(stan, klucz);
	if (koniec - start < NAJKROTSZY_ODCINEK_MS) return bezEtapu(stan, stan.dni);
	const odcinek: Odcinek = { rodzaj, minuty, start, koniec };
	return bezEtapu(stan, { ...stan.dni, [klucz]: { ...d, odcinki: [...d.odcinki, odcinek] } });
}

export function normalizuj(stan: Stan, teraz: number): Stan {
	let wynik = stan;
	while (wynik.etap && teraz >= polnocPo(liczonyOd(wynik.etap))) {
		const etap = wynik.etap;
		const polnoc = polnocPo(liczonyOd(etap));
		const przesunietaPauza = etap.pauzaOd === undefined ? {} : { pauzaOd: polnoc, wstrzymane: (etap.wstrzymane ?? 0) + polnoc - etap.pauzaOd };
		wynik = { ...zZamknietym(wynik, polnoc), etap: { ...etap, liczonyOd: polnoc, ...przesunietaPauza } };
	}
	return wynik;
}

export function wstrzymaj(stan: Stan, teraz: number): Stan {
	const s = normalizuj(stan, teraz);
	if (!s.etap || wPauzie(s.etap)) return s;
	return { ...zZamknietym(s, teraz), etap: { ...s.etap, liczonyOd: teraz, pauzaOd: teraz } };
}

export function wznow(stan: Stan, teraz: number): Stan {
	const s = normalizuj(stan, teraz);
	if (!s.etap || s.etap.pauzaOd === undefined) return s;
	const { pauzaOd, ...etap } = s.etap;
	return { ...zDopisanaPauza(s, pauzaOd, teraz), etap: { ...etap, liczonyOd: teraz, wstrzymane: (etap.wstrzymane ?? 0) + teraz - pauzaOd } };
}

export function zacznij(stan: Stan, rodzaj: Rodzaj, minuty: number, teraz: number): Stan {
	const zamkniety = zZamknietym(normalizuj(stan, teraz), teraz);
	return { ...zamkniety, etap: { rodzaj, minuty, start: teraz, zasygnalizowany: false }, ostatni: { rodzaj, minuty } };
}

export function zatrzymaj(stan: Stan, teraz: number): Stan {
	return zZamknietym(normalizuj(stan, teraz), teraz);
}

function zmienDolewki(s: Stan, teraz: number, o: number): Stan {
	const klucz = kluczDnia(teraz);
	const d = dzien(s, klucz);
	return { ...s, dni: { ...s.dni, [klucz]: { ...d, dolewki: d.dolewki + o } } };
}

export const dolej = (stan: Stan, teraz: number) => zmienDolewki(normalizuj(stan, teraz), teraz, 1);

export function cofnijDolewke(stan: Stan, teraz: number): Stan {
	const s = normalizuj(stan, teraz);
	return widokDnia(s, teraz).moznaCofnacDolewke ? zmienDolewki(s, teraz, -1) : s;
}

export function wyzeruj(stan: Stan, teraz: number): Stan {
	const s = normalizuj(stan, teraz);
	const klucz = kluczDnia(teraz);
	const dni = { ...s.dni };
	delete dni[klucz];
	return bezEtapu(s, dni);
}

function zDluzszaOstatniaPraca(odcinki: Odcinek[], ms: number): Odcinek[] {
	const wynik = [...odcinki];
	for (let i = wynik.length - 1; i >= 0; i--) {
		if (wynik[i].rodzaj !== 'praca') continue;
		wynik[i] = { ...wynik[i], koniec: wynik[i].koniec + ms };
		break;
	}
	return wynik;
}

function bezPracyZKonca(odcinki: Odcinek[], ms: number): Odcinek[] {
	const wynik = [...odcinki];
	let doZdjecia = ms;
	let okruch = 0;
	for (let i = wynik.length - 1; i >= 0 && doZdjecia > 0; i--) {
		const o = wynik[i];
		if (o.rodzaj !== 'praca') continue;
		const zostaje = o.koniec - o.start - doZdjecia;
		if (zostaje < NAJKROTSZY_ODCINEK_MS) wynik.splice(i, 1);
		else wynik[i] = { ...o, koniec: o.koniec - doZdjecia };
		okruch = Math.max(0, zostaje);
		doZdjecia = Math.max(0, -zostaje);
	}
	return okruch > 0 && okruch < NAJKROTSZY_ODCINEK_MS ? zDluzszaOstatniaPraca(wynik, okruch) : wynik;
}

function zPracaDopisana(odcinki: Odcinek[], kawalki: number[], teraz: number): Odcinek[] {
	let wynik = odcinki;
	let start = teraz - kawalki.reduce((suma, ms) => suma + ms, 0);
	for (const ms of kawalki) {
		wynik = ms < NAJKROTSZY_ODCINEK_MS ? zDluzszaOstatniaPraca(wynik, ms) : [...wynik, { rodzaj: 'praca', minuty: Math.ceil(ms / MINUTA), start, koniec: start + ms }];
		start += ms;
	}
	return wynik;
}

export const najwiecejWBloku = (blok: { praca: number; pojemnosc: number }) => Math.max(blok.pojemnosc, blok.praca);

export function poprawBlok(stan: Stan, blok: number, pracaMs: number, teraz: number): Stan {
	const s = normalizuj(stan, teraz);
	if (s.etap) return s;
	const klucz = kluczDnia(teraz);
	const d = dzien(s, klucz);
	const { bloki } = podzialDnia(d.odcinki, d.pauzy ?? [], d.dolewki);
	const cel = bloki[blok];
	if (!cel) return s;
	const praca = Math.min(najwiecejWBloku(cel), Math.max(0, pracaMs));
	const wczesniejsze = bloki.slice(0, blok);
	const roznica = wczesniejsze.reduce((suma, b) => suma + najwiecejWBloku(b), 0) + praca - pracaW(d.odcinki);
	if (roznica === 0) return s;
	const kawalki = [...wczesniejsze.map((b) => (b.zamkniety ? 0 : b.pojemnosc - b.praca)), praca - cel.praca].filter((ms) => ms > 0);
	const odcinki = roznica > 0 ? zPracaDopisana(d.odcinki, kawalki, teraz) : bezPracyZKonca(d.odcinki, -roznica);
	return { ...s, dni: { ...s.dni, [klucz]: { ...d, odcinki } } };
}

export function doSygnalu(stan: Stan, teraz: number): boolean {
	const etap = normalizuj(stan, teraz).etap;
	return !!etap && !etap.zasygnalizowany && zostaloEtapu(etap, teraz) <= 0;
}

export function zasygnalizowany(stan: Stan): Stan {
	return stan.etap ? { ...stan, etap: { ...stan.etap, zasygnalizowany: true } } : stan;
}

export function odcinkiDnia(stan: Stan, klucz: string, teraz: number): Odcinek[] {
	const odcinki = [...dzien(stan, klucz).odcinki];
	const etap = stan.etap;
	if (etap && etap.pauzaOd === undefined && kluczDnia(liczonyOd(etap)) === klucz) odcinki.push({ rodzaj: etap.rodzaj, minuty: etap.minuty, start: liczonyOd(etap), koniec: Math.max(liczonyOd(etap), teraz) });
	return odcinki;
}

export function pauzyDnia(stan: Stan, klucz: string, teraz: number): Przedzial[] {
	const etap = stan.etap;
	const trwajaca = etap?.pauzaOd !== undefined && kluczDnia(liczonyOd(etap)) === klucz ? [{ start: etap.pauzaOd, koniec: teraz }] : [];
	return [...(dzien(stan, klucz).pauzy ?? []), ...trwajaca];
}

const sumaW = (odcinki: Odcinek[], rodzaj: Rodzaj) => odcinki.filter((o) => o.rodzaj === rodzaj).reduce((suma, o) => suma + (o.koniec - o.start), 0);
const pracaW = (odcinki: Odcinek[]) => sumaW(odcinki, 'praca');

export const blokMs = PLAN.blokMin * MINUTA;
const dolewkaMs = PLAN.dolewkaMin * MINUTA;
const planMs = PLAN.bloki * blokMs;
const duzaPrzerwaMs = PLAN.duzaPrzerwaMin * MINUTA;
const najmniejszyBlokMs = PLAN.najmniejszyBlokMin * MINUTA;

export function bezPauz(od: number, koniec: number, pauzy: Przedzial[]): number {
	const wstrzymane = pauzy.reduce((suma, p) => suma + Math.max(0, Math.min(koniec, p.koniec) - Math.max(od, p.start)), 0);
	return koniec - od - wstrzymane;
}

export interface BlokDnia {
	pojemnosc: number;
	praca: number;
	extra: boolean;
	zamkniety: boolean;
}

export interface EtapPracy {
	start: number;
	koniec: number;
	blok: number;
	otwarty: boolean;
	zamknal: boolean;
}

export interface CzescPracy {
	odcinek: number;
	blok: number;
	start: number;
	koniec: number;
	zamyka: boolean;
}

export interface PodzialDnia {
	bloki: BlokDnia[];
	czesci: CzescPracy[];
	etapy: EtapPracy[];
	numerBiezacego: number;
	nadwyzkaDnia: number;
}

const nowyBlok = (extra: boolean): BlokDnia => ({ pojemnosc: blokMs, praca: 0, extra, zamkniety: false });
const dlugosciPracy = new Set<number>([...PLAN.praca, 0]);
const zKorekty = (o: Odcinek) => !dlugosciPracy.has(o.minuty);

function etapyPracy(odcinki: Odcinek[], pauzy: Przedzial[]): number[][] {
	const etapy: number[][] = [];
	let poprzednia: Odcinek | undefined;
	odcinki.forEach((o, i) => {
		if (o.rodzaj !== 'praca') return;
		const tylkoPauza = poprzednia && o.start > poprzednia.koniec && bezPauz(poprzednia.koniec, o.start, pauzy) < NAJKROTSZY_ODCINEK_MS;
		if (tylkoPauza) etapy[etapy.length - 1].push(i);
		else etapy.push([i]);
		poprzednia = o;
	});
	return etapy;
}

function zabierzMinuty(minuty: number, dawcy: BlokDnia[]): number {
	let zostalo = minuty;
	let mogacy = dawcy.filter((b) => b.pojemnosc > najmniejszyBlokMs);
	while (zostalo > 0 && mogacy.length > 0) {
		const porcja = Math.floor(zostalo / mogacy.length);
		const reszta = zostalo % mogacy.length;
		mogacy.forEach((b, i) => {
			const bierze = Math.min(porcja + (i < reszta ? 1 : 0), (b.pojemnosc - najmniejszyBlokMs) / MINUTA);
			b.pojemnosc -= bierze * MINUTA;
			zostalo -= bierze;
		});
		mogacy = mogacy.filter((b) => b.pojemnosc > najmniejszyBlokMs);
	}
	return minuty - zostalo;
}

export function podzialDnia(odcinki: Odcinek[], pauzy: Przedzial[], dolewki: number, otwartyOd?: number): PodzialDnia {
	const bloki = Array.from({ length: PLAN.bloki + dolewki }, (_, i) => nowyBlok(i >= PLAN.bloki));
	const czesci: CzescPracy[] = [];
	const etapy: EtapPracy[] = [];
	let numer = 0;
	let nadwyzkaDnia = 0;
	const biezacy = () => (bloki[numer] ??= nowyBlok(true));
	const zamknij = (blok: BlokDnia) => {
		blok.zamkniety = true;
		const nadwyzka = blok.praca - blok.pojemnosc;
		const dawcy = blok.extra ? [] : bloki.slice(numer + 1).filter((b) => !b.extra);
		nadwyzkaDnia += Math.max(0, nadwyzka - zabierzMinuty(Math.round(nadwyzka / MINUTA), dawcy) * MINUTA);
		numer++;
	};
	for (const indeksy of etapyPracy(odcinki, pauzy)) {
		const ostatni = odcinki[indeksy.at(-1)!];
		const otwarty = otwartyOd !== undefined && ostatni.start >= otwartyOd;
		if (indeksy.length === 1 && !otwarty && zKorekty(ostatni)) {
			for (let od = ostatni.start; od < ostatni.koniec; ) {
				const blok = biezacy();
				const koniec = Math.min(ostatni.koniec, od + blok.pojemnosc - blok.praca);
				blok.praca += koniec - od;
				const zamyka = blok.praca >= blok.pojemnosc;
				czesci.push({ odcinek: indeksy[0], blok: numer, start: od, koniec, zamyka });
				etapy.push({ start: od, koniec, blok: numer, otwarty: false, zamknal: zamyka });
				if (zamyka) zamknij(blok);
				od = koniec;
			}
			continue;
		}
		const blok = biezacy();
		const praca = indeksy.map((i) => odcinki[i]);
		blok.praca += pracaW(praca);
		const zamknal = !otwarty && blok.praca >= blok.pojemnosc;
		indeksy.forEach((i, k) => czesci.push({ odcinek: i, blok: numer, start: odcinki[i].start, koniec: odcinki[i].koniec, zamyka: zamknal && k === indeksy.length - 1 }));
		etapy.push({ start: praca[0].start, koniec: ostatni.koniec, blok: numer, otwarty, zamknal });
		if (zamknal) zamknij(blok);
	}
	return { bloki, czesci, etapy, numerBiezacego: numer, nadwyzkaDnia };
}

export function podzialDzisiaj(stan: Stan, klucz: string, teraz: number): PodzialDnia {
	const etap = stan.etap;
	const otwartyOd = etap?.rodzaj === 'praca' && kluczDnia(liczonyOd(etap)) === klucz ? etap.start : undefined;
	return podzialDnia(odcinkiDnia(stan, klucz, teraz), pauzyDnia(stan, klucz, teraz), dzien(stan, klucz).dolewki, otwartyOd);
}

const biezacyBlok = (podzial: PodzialDnia) => podzial.bloki[podzial.numerBiezacego] ?? nowyBlok(true);
const minuty = (ms: number) => Math.ceil(ms / MINUTA);
const ostrzezenieMs = PLAN.ostrzezenieMin * MINUTA;

export interface KoniecBloku {
	zostalo: number;
	pelny: boolean;
}

function koniecBiezacego(podzial: PodzialDnia): KoniecBloku {
	const blok = biezacyBlok(podzial);
	const pelny = blok.praca >= blok.pojemnosc;
	return { zostalo: pelny ? 0 : blok.pojemnosc - blok.praca, pelny };
}

export function koniecBloku(surowy: Stan, teraz: number): KoniecBloku | undefined {
	const stan = normalizuj(surowy, teraz);
	if (stan.etap?.rodzaj !== 'praca') return undefined;
	return koniecBiezacego(podzialDzisiaj(stan, kluczDnia(teraz), teraz));
}

export const zostaloBloku = (stan: Stan, teraz: number) => koniecBloku(stan, teraz)?.zostalo;

export const przedKoncemBloku = (zostalo: number | undefined): zostalo is number => zostalo !== undefined && zostalo <= ostrzezenieMs;

function komunikat(etap: Etap | undefined, podzial: PodzialDnia, pauzy: Przedzial[], teraz: number, planZrobiony: boolean): string | undefined {
	const skonczony = podzial.etapy.at(-1)?.otwarty ? podzial.etapy.at(-2) : podzial.etapy.at(-1);
	const blok = skonczony?.zamknal ? skonczony : undefined;
	if (etap?.rodzaj === 'praca') {
		const koniec = koniecBiezacego(podzial);
		if (koniec.pelny) return 'Blok zrobiony. Czas na dużą przerwę';
		if (przedKoncemBloku(koniec.zostalo)) return `Zostało ${PLAN.ostrzezenieMin} min`;
		const przerwa = blok ? bezPauz(blok.koniec, etap.start, pauzy) : Infinity;
		if (przerwa < duzaPrzerwaMs) return `Przerwa po bloku za krótka: ${Math.floor(przerwa / MINUTA)} z ${PLAN.duzaPrzerwaMin} min`;
	} else if (blok) {
		const zostalo = duzaPrzerwaMs - bezPauz(blok.koniec, teraz, pauzy);
		if (zostalo > 0) return `Duża przerwa: jeszcze ${minuty(zostalo)} min`;
	}
	return planZrobiony ? 'Plan dnia zrobiony' : undefined;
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
	const ponad = Math.max(0, zuzyte - pojemnosc);
	const etap = stan.etap && kluczDnia(liczonyOd(stan.etap)) === klucz ? stan.etap : undefined;
	const pauzy = pauzyDnia(stan, klucz, teraz);
	const podzial = podzialDzisiaj(stan, klucz, teraz);
	const stanNiepelnego: StanBloku = etap?.rodzaj === 'praca' && !wPauzie(etap) ? 'trwa' : 'zaczety';
	const bloki: Blok[] = podzial.bloki.map((b) => ({
		stan: b.zamkniety ? 'zrobiony' : b.praca > 0 ? stanNiepelnego : 'czeka',
		extra: b.extra,
		wypelnienie: Math.min(1, b.praca / b.pojemnosc),
		praca: b.praca,
		pojemnosc: b.pojemnosc
	}));
	const zaplanowane = PLAN.bloki + dolewki;
	const widokEtapu = etap && { rodzaj: etap.rodzaj, minuty: etap.minuty, pauza: wPauzie(etap), ...odczyt(etap.rodzaj, etap.minuty, uplynelo(etap, teraz), wPauzie(etap)) };
	return {
		pojemnosc,
		zuzyte,
		zostalo,
		ponad,
		dolewki,
		rezerwa,
		moznaCofnacDolewke: dolewki > 0 && podzial.bloki[zaplanowane - 1].praca === 0,
		nadwyzkaDnia: podzial.nadwyzkaDnia,
		bloki,
		etap: widokEtapu,
		komunikat: komunikat(etap, podzial, pauzy, teraz, podzial.numerBiezacego >= zaplanowane)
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
		const odcinki = odcinkiDnia(stan, klucz, teraz);
		const praca = pracaW(odcinki);
		return { klucz, praca, przerwy: sumaW(odcinki, 'przerwa'), plan: planMs, ponadPlan: Math.max(0, praca - planMs) };
	});
}

export function czas(ms: number): string {
	const wszystkie = Math.floor(Math.max(0, ms) / MINUTA);
	const h = Math.floor(wszystkie / 60);
	const m = wszystkie % 60;
	if (h === 0) return `${m} min`;
	return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

const liczba = (w: unknown): w is number => typeof w === 'number' && Number.isFinite(w);
const rodzaj = (w: unknown): w is Rodzaj => w === 'praca' || w === 'przerwa';

const opcjonalna = <T>(w: unknown, czy: (w: unknown) => w is T) => w === undefined || czy(w);
const przedzial = (w: unknown): w is Przedzial => typeof w === 'object' && w !== null && liczba((w as Przedzial).start) && liczba((w as Przedzial).koniec);
const logiczna = (w: unknown): w is boolean => typeof w === 'boolean';

function odcinek(w: unknown): w is Odcinek {
	const o = w as Odcinek;
	return przedzial(w) && rodzaj(o.rodzaj) && liczba(o.minuty);
}

const wybor = (w: unknown): w is Wybor => typeof w === 'object' && w !== null && rodzaj((w as Wybor).rodzaj) && liczba((w as Wybor).minuty);

function etapZapisu(e: Etap): boolean {
	return rodzaj(e?.rodzaj) && liczba(e.minuty) && liczba(e.start) && logiczna(e.zasygnalizowany) && opcjonalna(e.liczonyOd, liczba) && opcjonalna(e.ostrzezony, logiczna) && opcjonalna(e.pauzaOd, liczba) && opcjonalna(e.wstrzymane, liczba);
}

export function dekoduj(tekst: string | null): Stan | undefined {
	if (tekst === null) return pustyStan();
	try {
		const w = JSON.parse(tekst) as Stan;
		if (w?.wersja !== 1 || typeof w.dni !== 'object' || w.dni === null) return undefined;
		for (const [klucz, d] of Object.entries(w.dni)) {
			if (!/^\d{4}-\d\d-\d\d$/.test(klucz) || !Array.isArray(d?.odcinki) || !d.odcinki.every(odcinek) || !liczba(d.dolewki)) return undefined;
			if (d.pauzy !== undefined && !(Array.isArray(d.pauzy) && d.pauzy.every(przedzial))) return undefined;
		}
		const e = w.etap;
		if (e !== undefined && !etapZapisu(e)) return undefined;
		const o = w.ostatni;
		if (o !== undefined && !wybor(o)) return undefined;
		return { wersja: 1, dni: w.dni, ...(e ? { etap: e } : {}), ...(o ? { ostatni: o } : {}) };
	} catch {
		return undefined;
	}
}

export function krotko(ms: number): string {
	const wszystkie = Math.floor(Math.max(0, ms) / MINUTA);
	return `${Math.floor(wszystkie / 60)}:${String(wszystkie % 60).padStart(2, '0')}`;
}
