import { czyFreestyle, MINUTA, odczyt, progMs, type Odczyt } from './stoper';

export { MINUTA };

export const PLAN = {
	bloki: 3,
	blokMin: 90,
	praca: [20, 25, 30],
	przerwy: [5, 10, 15, 20],
	krokMin: 75,
	domkniecieMin: 5
} as const;

export const NAJKROTSZY_ODCINEK_MS = 1000;

export type Rodzaj = 'praca' | 'plytka' | 'przerwa';
export const RODZAJE: readonly Rodzaj[] = ['praca', 'plytka', 'przerwa'];
export type WersjaRuchu = 'pelna' | 'pol' | 'awaria';
export const WERSJE_RUCHU: readonly WersjaRuchu[] = ['pelna', 'pol', 'awaria'];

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

export interface Krok {
	start: number;
	cel?: string;
	notatka?: string;
	koniec?: number;
	domkniety?: boolean;
	zasygnalizowany?: boolean;
}

export interface ZrobionaPrzerwa {
	start: number;
	nazwa: string;
	ruch: boolean;
}

export interface Dzien {
	odcinki: Odcinek[];
	dolewki: number;
	pauzy?: Przedzial[];
	kroki?: Krok[];
	zrobione?: ZrobionaPrzerwa[];
	zmeczenie?: number;
	oknoRuchu?: WersjaRuchu;
	startJutro?: string;
	trening?: 'bieg' | 'silowe' | 'brak';
}

export interface Wybor {
	rodzaj: Rodzaj;
	minuty: number;
}

export const WERSJA_STANU = 2;

export interface Stan {
	wersja: typeof WERSJA_STANU;
	dni: Record<string, Dzien>;
	etap?: Etap;
	ostatni?: Wybor;
	krok?: Krok;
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
	dolewki: number;
	bloki: Blok[];
	etap?: WidokEtapu;
}

export interface Ruch {
	razy: number;
	ms: number;
}

export interface DzienTygodnia {
	klucz: string;
	praca: number;
	plytka: number;
	przerwy: number;
	kroki: number;
	ruch: Ruch;
	zmeczenie?: number;
	oknoRuchu?: WersjaRuchu;
	startJutro?: string;
	trening?: Dzien['trening'];
}

export const pustyStan = (): Stan => ({ wersja: WERSJA_STANU, dni: {} });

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
	const wznowiony: Stan = { ...zDopisanaPauza(s, pauzaOd, teraz), etap: { ...etap, liczonyOd: teraz, wstrzymane: (etap.wstrzymane ?? 0) + teraz - pauzaOd } };
	return etap.rodzaj === 'praca' ? zOtwartymKrokiem(wznowiony, teraz) : wznowiony;
}

function zDniem(stan: Stan, klucz: string, zmiana: (d: Dzien) => Dzien): Stan {
	return { ...stan, dni: { ...stan.dni, [klucz]: zmiana(dzien(stan, klucz)) } };
}

function bezKroku(stan: Stan): Stan {
	const { krok: _, ...reszta } = stan;
	return reszta;
}

function koniecPracyKroku(stan: Stan, krok: Krok, teraz: number): number {
	const konce = Object.values(stan.dni)
		.flatMap((d) => d.odcinki)
		.filter((o) => o.rodzaj === 'praca' && o.koniec > krok.start && o.start < teraz)
		.map((o) => Math.min(o.koniec, teraz));
	return Math.max(krok.start, ...konce);
}

export function zamknijKrok(stan: Stan, teraz: number, domkniety: boolean, notatka?: string): Stan {
	const krok = stan.krok;
	if (!krok) return stan;
	const tekst = notatka?.trim() ?? krok.notatka;
	const { zasygnalizowany: _, ...zapis } = krok;
	const zamkniety: Krok = { ...zapis, ...(tekst ? { notatka: tekst } : {}), koniec: teraz, domkniety };
	const s = zDniem(bezKroku(stan), kluczDnia(teraz), (d) => ({ ...d, kroki: [...(d.kroki ?? []), zamkniety] }));
	return s.etap?.rodzaj === 'praca' && !wPauzie(s.etap) ? { ...s, krok: { start: teraz } } : s;
}

function zOtwartymKrokiem(stan: Stan, teraz: number): Stan {
	const krok = stan.krok;
	if (krok && kluczDnia(krok.start) === kluczDnia(teraz)) return stan;
	const poprzedni = krok ? zamknijKrok({ ...stan, etap: undefined }, koniecPracyKroku(stan, krok, teraz), false) : stan;
	return { ...poprzedni, etap: stan.etap, krok: { start: teraz } };
}

export function zmienKrok(stan: Stan, zmiana: Partial<Pick<Krok, 'cel' | 'notatka' | 'zasygnalizowany'>>): Stan {
	if (!stan.krok) return stan;
	const krok: Krok = { ...stan.krok, ...zmiana };
	for (const pole of ['cel', 'notatka'] as const) {
		const tekst = krok[pole]?.trim();
		if (tekst) krok[pole] = tekst;
		else delete krok[pole];
	}
	return { ...stan, krok };
}

export function zacznij(stan: Stan, rodzaj: Rodzaj, minuty: number, teraz: number): Stan {
	const zamkniety = zZamknietym(normalizuj(stan, teraz), teraz);
	const zEtapem: Stan = { ...zamkniety, etap: { rodzaj, minuty, start: teraz, zasygnalizowany: false }, ostatni: { rodzaj, minuty } };
	return rodzaj === 'praca' ? zOtwartymKrokiem(zEtapem, teraz) : zEtapem;
}

export function odhaczPrzerwe(stan: Stan, nazwa: string, ruch: boolean, teraz: number): Stan {
	const etap = stan.etap;
	if (etap?.rodzaj !== 'przerwa') return stan;
	const wpis: ZrobionaPrzerwa = { start: etap.start, nazwa, ruch };
	return zDniem(stan, kluczDnia(liczonyOd(etap)), (d) => ({ ...d, zrobione: [...(d.zrobione ?? []).filter((z) => z.start !== etap.start), wpis] }));
}

export function cofnijOdhaczenie(stan: Stan): Stan {
	const etap = stan.etap;
	if (etap?.rodzaj !== 'przerwa') return stan;
	return zDniem(stan, kluczDnia(liczonyOd(etap)), (d) => ({ ...d, zrobione: (d.zrobione ?? []).filter((z) => z.start !== etap.start) }));
}

export function ustawOknoRuchu(stan: Stan, wersja: WersjaRuchu | undefined, teraz: number): Stan {
	return zDniem(stan, kluczDnia(teraz), (d) => {
		const { oknoRuchu: _, ...reszta } = d;
		return wersja ? { ...reszta, oknoRuchu: wersja } : reszta;
	});
}

export function ustawTreningDzis(stan: Stan, trening: NonNullable<Dzien['trening']>, teraz: number): Stan {
	return zDniem(stan, kluczDnia(teraz), (d) => ({ ...d, trening }));
}

export function ustawStartJutro(stan: Stan, tekst: string, teraz: number): Stan {
	return zDniem(stan, kluczDnia(teraz), (d) => {
		const { startJutro: _, ...reszta } = d;
		return tekst.trim() ? { ...reszta, startJutro: tekst.trim() } : reszta;
	});
}

export function ustawZmeczenie(stan: Stan, ocena: number, teraz: number): Stan {
	if (!Number.isInteger(ocena) || ocena < 1 || ocena > 5) return stan;
	return zDniem(stan, kluczDnia(teraz), (d) => ({ ...d, zmeczenie: ocena }));
}

export function zatrzymaj(stan: Stan, teraz: number): Stan {
	return zZamknietym(normalizuj(stan, teraz), teraz);
}

export function wyzeruj(stan: Stan, teraz: number): Stan {
	const s = normalizuj(stan, teraz);
	const klucz = kluczDnia(teraz);
	const dni = { ...s.dni };
	delete dni[klucz];
	const bez = bezEtapu(s, dni);
	return bez.krok && kluczDnia(bez.krok.start) === klucz ? bezKroku(bez) : bez;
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
	if (!etap || etap.zasygnalizowany || (etap.rodzaj === 'praca' && czyFreestyle(etap.minuty))) return false;
	return zostaloEtapu(etap, teraz) <= 0;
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

export function podzialDnia(odcinki: Odcinek[], pauzy: Przedzial[], dolewki: number, otwartyOd?: number): PodzialDnia {
	const bloki = Array.from({ length: PLAN.bloki + dolewki }, (_, i) => nowyBlok(i >= PLAN.bloki));
	const czesci: CzescPracy[] = [];
	const etapy: EtapPracy[] = [];
	let numer = 0;
	const biezacy = () => (bloki[numer] ??= nowyBlok(true));
	const zamknij = (blok: BlokDnia) => {
		blok.zamkniety = true;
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
	return { bloki, czesci, etapy, numerBiezacego: numer };
}

export function podzialDzisiaj(stan: Stan, klucz: string, teraz: number): PodzialDnia {
	const etap = stan.etap;
	const otwartyOd = etap?.rodzaj === 'praca' && kluczDnia(liczonyOd(etap)) === klucz ? etap.start : undefined;
	return podzialDnia(odcinkiDnia(stan, klucz, teraz), pauzyDnia(stan, klucz, teraz), dzien(stan, klucz).dolewki, otwartyOd);
}

export function widokDnia(surowy: Stan, teraz: number): WidokDnia {
	const stan = normalizuj(surowy, teraz);
	const klucz = kluczDnia(teraz);
	const odcinki = odcinkiDnia(stan, klucz, teraz);
	const dolewki = dzien(stan, klucz).dolewki;
	const zuzyte = pracaW(odcinki);
	const etap = stan.etap && kluczDnia(liczonyOd(stan.etap)) === klucz ? stan.etap : undefined;
	const podzial = podzialDzisiaj(stan, klucz, teraz);
	const stanNiepelnego: StanBloku = etap?.rodzaj === 'praca' && !wPauzie(etap) ? 'trwa' : 'zaczety';
	const bloki: Blok[] = podzial.bloki.map((b) => ({
		stan: b.zamkniety ? 'zrobiony' : b.praca > 0 ? stanNiepelnego : 'czeka',
		extra: b.extra,
		wypelnienie: Math.min(1, b.praca / b.pojemnosc),
		praca: b.praca,
		pojemnosc: b.pojemnosc
	}));
	const widokEtapu = etap && { rodzaj: etap.rodzaj, minuty: etap.minuty, pauza: wPauzie(etap), ...odczyt(etap.rodzaj, etap.minuty, uplynelo(etap, teraz), wPauzie(etap)) };
	return { pojemnosc: bloki.reduce((suma, b) => suma + b.pojemnosc, 0), zuzyte, dolewki, bloki, etap: widokEtapu };
}

export const domknieteKroki = (d: Dzien) => (d.kroki ?? []).filter((k) => k.domkniety).length;

export function ruchDnia(odcinki: Odcinek[], d: Pick<Dzien, 'zrobione' | 'oknoRuchu'>): Ruch {
	const ruchowe = (d.zrobione ?? []).filter((z) => z.ruch);
	const ms = ruchowe.reduce((suma, z) => {
		const nastepnaPraca = odcinki.find((o) => o.rodzaj === 'praca' && o.start >= z.start)?.start ?? Infinity;
		return suma + sumaW(odcinki.filter((o) => o.start >= z.start && o.start < nastepnaPraca), 'przerwa');
	}, 0);
	return { razy: ruchowe.length + (d.oknoRuchu ? 1 : 0), ms };
}

export const ruchDzisiaj = (stan: Stan, teraz: number) => ruchDnia(odcinkiDnia(normalizuj(stan, teraz), kluczDnia(teraz), teraz), dzien(stan, kluczDnia(teraz)));

export const plytkaDzisiaj = (stan: Stan, teraz: number) => sumaW(odcinkiDnia(normalizuj(stan, teraz), kluczDnia(teraz), teraz), 'plytka');

export const zmeczenieDzisiaj = (stan: Stan, teraz: number) => stan.dni[kluczDnia(teraz)]?.zmeczenie;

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
		const d = dzien(stan, klucz);
		return {
			klucz,
			praca: pracaW(odcinki),
			plytka: sumaW(odcinki, 'plytka'),
			przerwy: sumaW(odcinki, 'przerwa'),
			kroki: domknieteKroki(d),
			ruch: ruchDnia(odcinki, d),
			...(d.zmeczenie !== undefined ? { zmeczenie: d.zmeczenie } : {}),
			...(d.oknoRuchu ? { oknoRuchu: d.oknoRuchu } : {}),
			...(d.startJutro ? { startJutro: d.startJutro } : {}),
			...(d.trening ? { trening: d.trening } : {})
		};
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
const rodzaj = (w: unknown): w is Rodzaj => RODZAJE.includes(w as Rodzaj);

const opcjonalna = <T>(w: unknown, czy: (w: unknown) => w is T) => w === undefined || czy(w);
const przedzial = (w: unknown): w is Przedzial => typeof w === 'object' && w !== null && liczba((w as Przedzial).start) && liczba((w as Przedzial).koniec);
const logiczna = (w: unknown): w is boolean => typeof w === 'boolean';

function odcinek(w: unknown): w is Odcinek {
	const o = w as Odcinek;
	return przedzial(w) && rodzaj(o.rodzaj) && liczba(o.minuty);
}

const wybor = (w: unknown): w is Wybor => typeof w === 'object' && w !== null && rodzaj((w as Wybor).rodzaj) && liczba((w as Wybor).minuty);

const napis = (w: unknown): w is string => typeof w === 'string';

function krok(w: unknown): w is Krok {
	const k = w as Krok;
	return typeof w === 'object' && w !== null && liczba(k.start) && opcjonalna(k.cel, napis) && opcjonalna(k.notatka, napis) && opcjonalna(k.koniec, liczba) && opcjonalna(k.domkniety, logiczna) && opcjonalna(k.zasygnalizowany, logiczna);
}

function zrobionaPrzerwa(w: unknown): w is ZrobionaPrzerwa {
	const z = w as ZrobionaPrzerwa;
	return typeof w === 'object' && w !== null && liczba(z.start) && napis(z.nazwa) && logiczna(z.ruch);
}

const rodzajTreningu = (w: unknown): w is Dzien['trening'] => w === 'bieg' || w === 'silowe' || w === 'brak';
const wersjaRuchu = (w: unknown): w is WersjaRuchu => WERSJE_RUCHU.includes(w as WersjaRuchu);
const ocena = (w: unknown): w is number => Number.isInteger(w) && (w as number) >= 1 && (w as number) <= 5;
const lista = <T>(w: unknown, czy: (w: unknown) => w is T) => w === undefined || (Array.isArray(w) && w.every(czy));

function etapZapisu(e: Etap): boolean {
	return rodzaj(e?.rodzaj) && liczba(e.minuty) && liczba(e.start) && logiczna(e.zasygnalizowany) && opcjonalna(e.liczonyOd, liczba) && opcjonalna(e.ostrzezony, logiczna) && opcjonalna(e.pauzaOd, liczba) && opcjonalna(e.wstrzymane, liczba);
}

export function dekoduj(tekst: string | null): Stan | undefined {
	if (tekst === null) return pustyStan();
	try {
		const w = JSON.parse(tekst) as Omit<Stan, 'wersja'> & { wersja: unknown };
		if ((w?.wersja !== 1 && w?.wersja !== WERSJA_STANU) || typeof w.dni !== 'object' || w.dni === null) return undefined;
		for (const [klucz, d] of Object.entries(w.dni)) {
			if (!/^\d{4}-\d\d-\d\d$/.test(klucz) || !Array.isArray(d?.odcinki) || !d.odcinki.every(odcinek) || !liczba(d.dolewki)) return undefined;
			if (!lista(d.pauzy, przedzial) || !lista(d.kroki, krok) || !lista(d.zrobione, zrobionaPrzerwa) || !opcjonalna(d.zmeczenie, ocena)) return undefined;
			if (!opcjonalna(d.oknoRuchu, wersjaRuchu) || !opcjonalna(d.startJutro, napis) || !opcjonalna(d.trening, rodzajTreningu)) return undefined;
		}
		const e = w.etap;
		if (e !== undefined && !etapZapisu(e)) return undefined;
		const o = w.ostatni;
		if (o !== undefined && !wybor(o)) return undefined;
		const k = w.krok;
		if (k !== undefined && !krok(k)) return undefined;
		return { wersja: WERSJA_STANU, dni: w.dni, ...(e ? { etap: e } : {}), ...(o ? { ostatni: o } : {}), ...(k ? { krok: k } : {}) };
	} catch {
		return undefined;
	}
}

export function krotko(ms: number): string {
	const wszystkie = Math.floor(Math.max(0, ms) / MINUTA);
	return `${Math.floor(wszystkie / 60)}:${String(wszystkie % 60).padStart(2, '0')}`;
}
