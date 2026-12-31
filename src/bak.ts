import { aktywnoscPrzerwy, startyRuchowychAktywnosci } from './aktywnosci';
import { chwilaPelnejObecnosci, obecnosc, OBECNOSC_MS } from './obecnosc';
import { MINUTA, odczyt, progMs, type Odczyt } from './stoper';

export { MINUTA };

export const PLAN = {
	bloki: 3,
	blokMin: 90,
	praca: [20, 25, 30],
	przerwy: [5, 10, 15, 20]
} as const;

export const NAJKROTSZY_ODCINEK_MS = 1000;
export const POCZATEK_LICZENIA_GODZINA = 5;
export const KONIEC_LICZENIA_GODZINA = 20;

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

export interface AktywnoscPrzerwy {
	start: number;
	id: string;
}

export interface Dzien {
	odcinki: Odcinek[];
	dolewki: number;
	pauzy?: Przedzial[];
	kroki?: Krok[];
	zrobione?: ZrobionaPrzerwa[];
	aktywnosci?: AktywnoscPrzerwy[];
	zmeczenie?: number;
	oknoRuchu?: WersjaRuchu;
	przerwaOknaRuchu?: number;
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

function oGodzinie(ms: number, godzina: number): number {
	const d = new Date(ms);
	return new Date(d.getFullYear(), d.getMonth(), d.getDate(), godzina).getTime();
}

export const koniecLiczenia = (ms: number) => oGodzinie(ms, KONIEC_LICZENIA_GODZINA);
const poczatekLiczenia = (ms: number) => oGodzinie(ms, POCZATEK_LICZENIA_GODZINA);

function granicaWDniu(d: Dzien, od: number): number {
	if (od < poczatekLiczenia(od)) return od;
	return Math.min(koniecLiczenia(od), chwilaPelnejObecnosci([...d.odcinki, ...(d.pauzy ?? [])], od));
}

const granicaOd = (stan: Stan, od: number) => granicaWDniu(dzien(stan, kluczDnia(od)), od);

const odPolnocy = (start: number) => start === oGodzinie(start, 0);

interface Kawalek {
	przedzial: Przedzial;
	rodzaj: Rodzaj | 'pauza';
}

const kawalkiDnia = (d: Dzien): Kawalek[] => [...d.odcinki.map((o) => ({ przedzial: o, rodzaj: o.rodzaj })), ...(d.pauzy ?? []).map((p) => ({ przedzial: p, rodzaj: 'pauza' as const }))];

function ciaglyPrzezPolnoc(stan: Stan): { usuniete: Set<Przedzial>; poczatki: Set<Przedzial> } {
	const kawalki = Object.values(stan.dni).flatMap(kawalkiDnia);
	const konczacyO = (chwila: number, rodzaj: Kawalek['rodzaj']) => kawalki.find((k) => k.rodzaj === rodzaj && k.przedzial.koniec === chwila);
	const rozbiegane = kawalki.filter((k) => odPolnocy(k.przedzial.start) && k.przedzial.koniec > poczatekLiczenia(k.przedzial.start));
	const usuniete = new Set(rozbiegane.map((k) => k.przedzial));
	const ogony = rozbiegane.map((k) => ({ start: k.przedzial.start, rodzaj: k.rodzaj }));
	const etap = stan.etap;
	if (etap && odPolnocy(liczonyOd(etap)) && kluczDnia(liczonyOd(etap)) !== kluczDnia(etap.start)) ogony.push({ start: liczonyOd(etap), rodzaj: wPauzie(etap) ? 'pauza' : etap.rodzaj });
	const poczatki = new Set<Przedzial>();
	for (const ogon of ogony) {
		let wczesniejszy = konczacyO(ogon.start, ogon.rodzaj);
		while (wczesniejszy && odPolnocy(wczesniejszy.przedzial.start)) {
			usuniete.add(wczesniejszy.przedzial);
			wczesniejszy = konczacyO(wczesniejszy.przedzial.start, ogon.rodzaj);
		}
		if (wczesniejszy) poczatki.add(wczesniejszy.przedzial);
	}
	return { usuniete, poczatki };
}

function bezRozbieganychEtapow(stan: Stan): Stan {
	const { usuniete, poczatki } = ciaglyPrzezPolnoc(stan);
	if (usuniete.size === 0 && poczatki.size === 0) return stan;
	const naprawDzien = (d: Dzien): Dzien => {
		const zostaje = <T extends Przedzial>(lista: T[]) => lista.filter((p) => !usuniete.has(p) && !poczatki.has(p));
		const bezNich: Dzien = { ...d, odcinki: zostaje(d.odcinki), ...(d.pauzy ? { pauzy: zostaje(d.pauzy) } : {}) };
		const przytnij = <T extends Przedzial>(lista: T[]) =>
			lista.filter((p) => !usuniete.has(p)).flatMap((p) => {
				if (!poczatki.has(p)) return [p];
				const koniec = granicaWDniu(bezNich, p.start);
				return koniec - p.start >= NAJKROTSZY_ODCINEK_MS ? [{ ...p, koniec }] : [];
			});
		return { ...d, odcinki: przytnij(d.odcinki), ...(d.pauzy ? { pauzy: przytnij(d.pauzy) } : {}) };
	};
	return { ...stan, dni: Object.fromEntries(Object.entries(stan.dni).map(([klucz, d]) => [klucz, naprawDzien(d)])) };
}

function zZamknietymKrokiem(stan: Stan, teraz: number): Stan {
	const krok = stan.krok;
	return krok ? zamknijKrok(stan, koniecPracyKroku(stan, krok, teraz)) : stan;
}

export function normalizuj(stan: Stan, teraz: number): Stan {
	const etap = stan.etap;
	if (!etap) return stan.krok && kluczDnia(stan.krok.start) !== kluczDnia(teraz) ? zZamknietymKrokiem(stan, teraz) : stan;
	const granica = granicaOd(stan, liczonyOd(etap));
	return teraz >= granica ? zZamknietymKrokiem(zZamknietym(stan, granica), teraz) : stan;
}

export function komunikatLimitu(stan: Stan, teraz: number): string | undefined {
	const s = normalizuj(stan, teraz);
	if (s.etap || granicaOd(s, teraz) > teraz) return undefined;
	if (teraz < poczatekLiczenia(teraz)) return `Przed ${POCZATEK_LICZENIA_GODZINA}:00 czas się nie liczy`;
	return teraz >= koniecLiczenia(teraz) ? `Po ${KONIEC_LICZENIA_GODZINA}:00 czas się nie liczy` : '8 h obecności · koniec dnia';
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
	return etap.rodzaj === 'praca' ? zZamknietymKrokiem(wznowiony, teraz) : wznowiony;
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

function zamknijKrok(stan: Stan, teraz: number): Stan {
	const krok = stan.krok;
	if (!krok) return stan;
	const { zasygnalizowany: _, ...zapis } = krok;
	return zDniem(bezKroku(stan), kluczDnia(teraz), (d) => ({ ...d, kroki: [...(d.kroki ?? []), { ...zapis, koniec: teraz, domkniety: false }] }));
}

export function zacznij(stan: Stan, rodzaj: Rodzaj, minuty: number, teraz: number): Stan {
	const zamkniety = zZamknietym(normalizuj(stan, teraz), teraz);
	if (granicaOd(zamkniety, teraz) <= teraz) return zamkniety;
	const zEtapem: Stan = { ...zamkniety, etap: { rodzaj, minuty, start: teraz, zasygnalizowany: false }, ostatni: { rodzaj, minuty } };
	return rodzaj === 'praca' ? zZamknietymKrokiem(zEtapem, teraz) : zEtapem;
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

export const aktywnoscEtapu = (stan: Stan) => stan.etap && aktywnoscPrzerwy(stan.dni[kluczDnia(liczonyOd(stan.etap))], stan.etap.start);

export function poczatekCiaguPrzerw(stan: Stan): number | undefined {
	const etap = stan.etap;
	if (etap?.rodzaj !== 'przerwa') return undefined;
	const wczesniejsze = dzien(stan, kluczDnia(etap.start))
		.odcinki.filter((o) => o.start < etap.start)
		.sort((a, b) => b.start - a.start);
	let poczatek = etap.start;
	for (const o of wczesniejsze) {
		if (o.rodzaj !== 'przerwa' || poczatek - o.koniec >= MINUTA) break;
		poczatek = o.start;
	}
	return poczatek;
}

export function wybierzAktywnosc(stan: Stan, id: string): Stan {
	const etap = stan.etap;
	if (etap?.rodzaj !== 'przerwa') return stan;
	return zDniem(stan, kluczDnia(liczonyOd(etap)), (d) => {
		const { aktywnosci: _, ...reszta } = d;
		const odznacz = !!d.aktywnosci?.some((w) => w.start === etap.start && w.id === id);
		const inne = (d.aktywnosci ?? []).filter((w) => w.start !== etap.start);
		const aktywnosci = odznacz ? inne : [...inne, { start: etap.start, id }];
		return aktywnosci.length > 0 ? { ...reszta, aktywnosci } : reszta;
	});
}

export function zmienDlugoscPrzerwy(stan: Stan, minuty: number, teraz: number): Stan {
	const wybrana = aktywnoscEtapu(stan);
	const nowa = zacznij(stan, 'przerwa', minuty, teraz);
	return wybrana ? wybierzAktywnosc(nowa, wybrana.id) : nowa;
}

export function ustawOknoRuchu(stan: Stan, wersja: WersjaRuchu | undefined, teraz: number): Stan {
	return zDniem(stan, kluczDnia(teraz), (d) => {
		const { oknoRuchu: _, przerwaOknaRuchu: __, ...reszta } = d;
		if (!wersja) return reszta;
		return { ...reszta, oknoRuchu: wersja, ...(stan.etap?.rodzaj === 'przerwa' ? { przerwaOknaRuchu: stan.etap.start } : {}) };
	});
}

export function ustawTreningDzis(stan: Stan, trening: NonNullable<Dzien['trening']>, teraz: number): Stan {
	return zDniem(stan, kluczDnia(teraz), (d) => ({ ...d, trening }));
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

export type Korekta = { stan: Stan } | { blad: string };

export function korekta(stan: Stan, blok: number, pracaMs: number, teraz: number): Korekta {
	const s = normalizuj(stan, teraz);
	if (s.etap) return { stan: s };
	const klucz = kluczDnia(teraz);
	const d = dzien(s, klucz);
	const { bloki } = podzialDnia(d.odcinki, d.pauzy ?? [], d.dolewki);
	const cel = bloki[blok];
	if (!cel) return { stan: s };
	const praca = Math.min(najwiecejWBloku(cel), Math.max(0, pracaMs));
	const wczesniejsze = bloki.slice(0, blok);
	const roznica = wczesniejsze.reduce((suma, b) => suma + najwiecejWBloku(b), 0) + praca - pracaW(d.odcinki);
	if (roznica === 0) return { stan: s };
	if (roznica < 0) return { stan: { ...s, dni: { ...s.dni, [klucz]: { ...d, odcinki: bezPracyZKonca(d.odcinki, -roznica) } } } };
	const kawalki = [...wczesniejsze.map((b) => (b.zamkniety ? 0 : b.pojemnosc - b.praca)), praca - cel.praca].filter((ms) => ms > 0);
	const koniec = Math.min(teraz, koniecLiczenia(teraz));
	const dopisana = { start: koniec - kawalki.reduce((suma, ms) => suma + ms, 0), koniec };
	if (dopisana.start < poczatekLiczenia(teraz)) return { blad: `Przed ${POCZATEK_LICZENIA_GODZINA}:00 praca się nie liczy · wpisz mniej` };
	const obecneDnia = [...d.odcinki, ...(d.pauzy ?? [])];
	const obecnoscMs = (przedzialy: Przedzial[]) => obecnosc(przedzialy, false, koniec)?.obecnoscMs ?? 0;
	if (koniec < teraz && obecneDnia.some((p) => p.koniec > dopisana.start)) return { blad: `Do ${KONIEC_LICZENIA_GODZINA}:00 nie ma już miejsca · wpisz mniej` };
	if (obecnoscMs([...obecneDnia, dopisana]) > Math.max(OBECNOSC_MS, obecnoscMs(obecneDnia))) return { blad: `Ponad ${OBECNOSC_MS / (60 * MINUTA)} h obecności · wpisz mniej` };
	return { stan: { ...s, dni: { ...s.dni, [klucz]: { ...d, odcinki: zPracaDopisana(d.odcinki, kawalki, koniec) } } } };
}

export function poprawBlok(stan: Stan, blok: number, pracaMs: number, teraz: number): Stan {
	const wynik = korekta(stan, blok, pracaMs, teraz);
	return 'stan' in wynik ? wynik.stan : normalizuj(stan, teraz);
}

export function doSygnalu(stan: Stan, teraz: number): boolean {
	const etap = normalizuj(stan, teraz).etap;
	if (!etap || etap.zasygnalizowany) return false;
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

type ZapisRuchu = Pick<Dzien, 'zrobione' | 'aktywnosci' | 'oknoRuchu' | 'przerwaOknaRuchu'>;

const startyRuchu = (d: ZapisRuchu) => [...(d.zrobione ?? []).filter((z) => z.ruch).map((z) => z.start), ...startyRuchowychAktywnosci(d)];

function przerwyDoPracy(odcinki: Odcinek[], starty: number[]): Odcinek[] {
	const zakresy = starty.map((od) => ({ od, do: odcinki.find((o) => o.rodzaj === 'praca' && o.start >= od)?.start ?? Infinity }));
	return odcinki.filter((o) => o.rodzaj === 'przerwa' && zakresy.some((z) => o.start >= z.od && o.start < z.do));
}

function przedluzaAktywnosc(odcinki: Odcinek[], d: ZapisRuchu, start: number): boolean {
	const wczesniejsza = odcinki.find((o) => o.rodzaj === 'przerwa' && o.koniec === start);
	const aktywnosc = aktywnoscPrzerwy(d, start);
	return !!wczesniejsza && !!aktywnosc && aktywnoscPrzerwy(d, wczesniejsza.start) === aktywnosc;
}

export function przerwyRuchu(odcinki: Odcinek[], d: ZapisRuchu): { zMinutami: Odcinek[]; policzone: Odcinek[] } {
	const starty = startyRuchu(d);
	return { zMinutami: przerwyDoPracy(odcinki, starty), policzone: przerwyDoPracy(odcinki, d.przerwaOknaRuchu === undefined ? starty : [...starty, d.przerwaOknaRuchu]) };
}

export function ruchDnia(odcinki: Odcinek[], d: ZapisRuchu): Ruch {
	const zOkna = d.oknoRuchu && d.przerwaOknaRuchu !== undefined ? [d.przerwaOknaRuchu] : [];
	const starty = [...new Set([...startyRuchu(d), ...zOkna])];
	const oknoBezPrzerwy = d.oknoRuchu && zOkna.length === 0 ? 1 : 0;
	return { razy: starty.filter((start) => !przedluzaAktywnosc(odcinki, d, start)).length + oknoBezPrzerwy, ms: sumaW(przerwyRuchu(odcinki, d).zMinutami, 'przerwa') };
}

export const wSkupieniu = (stan: Stan) => stan.etap !== undefined && stan.etap.rodzaj !== 'przerwa';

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

function zapisAktywnosci(w: unknown): w is AktywnoscPrzerwy {
	const a = w as AktywnoscPrzerwy;
	return typeof w === 'object' && w !== null && liczba(a.start) && napis(a.id);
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
			if (!lista(d.pauzy, przedzial) || !lista(d.kroki, krok) || !lista(d.zrobione, zrobionaPrzerwa) || !lista(d.aktywnosci, zapisAktywnosci) || !opcjonalna(d.zmeczenie, ocena)) return undefined;
			if (!opcjonalna(d.oknoRuchu, wersjaRuchu) || !opcjonalna(d.przerwaOknaRuchu, liczba) || !opcjonalna(d.startJutro, napis) || !opcjonalna(d.trening, rodzajTreningu)) return undefined;
		}
		const e = w.etap;
		if (e !== undefined && !etapZapisu(e)) return undefined;
		const o = w.ostatni;
		if (o !== undefined && !wybor(o)) return undefined;
		const k = w.krok;
		if (k !== undefined && !krok(k)) return undefined;
		return bezRozbieganychEtapow({ wersja: WERSJA_STANU, dni: w.dni, ...(e ? { etap: e } : {}), ...(o ? { ostatni: o } : {}), ...(k ? { krok: k } : {}) });
	} catch {
		return undefined;
	}
}

export function krotko(ms: number): string {
	const wszystkie = Math.floor(Math.max(0, ms) / MINUTA);
	return `${Math.floor(wszystkie / 60)}:${String(wszystkie % 60).padStart(2, '0')}`;
}
