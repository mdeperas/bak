import { dekoduj, kluczDnia, krotko, normalizuj, odcinkiDnia, type Stan } from './bak';
import { bezWpisow, dekodujNawyki, dniNawykow, type Nawyki } from './nawyki';
import { maPosilki, zPosilkami } from './posilki';

export const PREFIKS = 'RYTM1:';
export const MAKS_ZNAKOW = 3_000_000;

export interface Paczka {
	stan: string;
	dziennik?: string;
	nawyki?: string;
	posilki?: true;
}

export interface Wczytane {
	ok: true;
	paczka: Paczka;
	stan: Stan;
	nawyki?: Nawyki;
	sprzedPosilkow?: true;
}

export type Odczyt = Wczytane | { ok: false; blad: string };

export const BLEDY = {
	pusty: 'Wklej tekst zaczynający się od „RYTM1:”.',
	zaDlugi: 'Za długi tekst. To nie są dane Rytmu pracy.',
	prefiks: 'To nie są dane Rytmu pracy (brak „RYTM1:” na początku).',
	uszkodzony: 'Tekst jest uszkodzony. Skopiuj dane jeszcze raz.',
	ksztalt: 'Nieznany format danych. Skopiuj dane jeszcze raz albo zaktualizuj apkę.'
} as const;

const PORCJA = 0x8000;

function doBase64(tekst: string): string {
	const bajty = new TextEncoder().encode(tekst);
	let binarny = '';
	for (let i = 0; i < bajty.length; i += PORCJA) binarny += String.fromCharCode(...bajty.subarray(i, i + PORCJA));
	return btoa(binarny);
}

function zBase64(tekst: string): string | undefined {
	if (tekst.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(tekst)) return undefined;
	try {
		const binarny = atob(tekst);
		const bajty = Uint8Array.from(binarny, (znak) => znak.charCodeAt(0));
		return new TextDecoder('utf-8', { fatal: true }).decode(bajty);
	} catch {
		return undefined;
	}
}

export function zakoduj(paczka: Paczka): string {
	return PREFIKS + doBase64(JSON.stringify(paczka));
}

function jsonLub(tekst: string): unknown {
	try {
		return JSON.parse(tekst);
	} catch {
		return undefined;
	}
}

const obiekt = (w: unknown): w is Record<string, unknown> => typeof w === 'object' && w !== null && !Array.isArray(w);

function dziennikPoprawny(tekst: string): boolean {
	const w = jsonLub(tekst);
	return obiekt(w) && w.wersja === 1 && obiekt(w.dni);
}

export function odczytaj(wklejone: string): Odczyt {
	if (wklejone.length > MAKS_ZNAKOW) return { ok: false, blad: BLEDY.zaDlugi };
	const tekst = wklejone.replace(/\s+/g, '');
	if (tekst === '') return { ok: false, blad: BLEDY.pusty };
	if (!tekst.startsWith(PREFIKS)) return { ok: false, blad: BLEDY.prefiks };
	const json = zBase64(tekst.slice(PREFIKS.length));
	const w = json === undefined ? undefined : jsonLub(json);
	if (!obiekt(w)) return { ok: false, blad: BLEDY.uszkodzony };
	if (typeof w.stan !== 'string' || (w.dziennik !== undefined && (typeof w.dziennik !== 'string' || !dziennikPoprawny(w.dziennik)))) return { ok: false, blad: BLEDY.ksztalt };
	const stan = dekoduj(w.stan);
	const zNawykami = typeof w.nawyki === 'string' ? { tekst: w.nawyki, nawyki: dekodujNawyki(w.nawyki) } : undefined;
	if (!stan || (w.nawyki !== undefined && !zNawykami?.nawyki)) return { ok: false, blad: BLEDY.ksztalt };
	return {
		ok: true,
		paczka: { stan: w.stan, ...(w.dziennik === undefined ? {} : { dziennik: w.dziennik }), ...(zNawykami ? { nawyki: zNawykami.tekst, ...(w.posilki === true ? { posilki: true as const } : {}) } : {}) },
		stan,
		...(zNawykami ? { nawyki: zNawykami.nawyki, ...(w.posilki === true ? {} : { sprzedPosilkow: true as const }) } : {})
	};
}

const ileDni = (liczba: number) => `${liczba} ${liczba === 1 ? 'dzień' : 'dni'}`;

type NawykiPaczki = Pick<Wczytane, 'nawyki' | 'sprzedPosilkow'>;

export function nawykiPoWklejeniu({ nawyki, sprzedPosilkow }: NawykiPaczki, obecne: Nawyki): Nawyki {
	if (!nawyki) return obecne;
	return sprzedPosilkow ? zPosilkami(nawyki, obecne) : nawyki;
}

export function opisNawykowPaczki({ nawyki, sprzedPosilkow }: NawykiPaczki, obecne: Nawyki): string {
	const posilkiZostaja = sprzedPosilkow && maPosilki(obecne);
	const co = posilkiZostaja ? 'czytanie i ruch' : 'czytanie, ruch i posiłki';
	const reszta = posilkiZostaja ? ', posiłki bez zmian' : '';
	if (nawyki && !bezWpisow(nawyki)) return `, ${co}: ${ileDni(dniNawykow(nawyki).length)}${reszta}`;
	if (bezWpisow(obecne)) return '';
	return nawyki ? `, ${co}: brak${reszta}` : ', czytanie, ruch i posiłki bez zmian';
}

const dataKrotka = (klucz: string) => `${klucz.slice(8, 10)}.${klucz.slice(5, 7)}`;

export function opisDanych(surowy: Stan, teraz: number): string {
	const stan = normalizuj(surowy, teraz);
	const dni = new Set(Object.keys(stan.dni));
	if (stan.etap) dni.add(kluczDnia(stan.etap.liczonyOd ?? stan.etap.start));
	if (dni.size === 0) return 'brak zapisanych dni';
	const ostatni = [...dni].sort().at(-1)!;
	const praca = odcinkiDnia(stan, ostatni, teraz)
		.filter((o) => o.rodzaj === 'praca')
		.reduce((suma, o) => suma + (o.koniec - o.start), 0);
	const etap = stan.etap ? (stan.etap.pauzaOd === undefined ? ', etap w toku' : ', etap w pauzie') : '';
	return `dzień ${dataKrotka(ostatni)}, praca ${krotko(praca)}, ${ileDni(dni.size)} historii${etap}`;
}
