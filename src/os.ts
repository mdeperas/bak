import { blokMs, kluczDnia, MINUTA, normalizuj, odcinkiDnia, podzialDzisiaj, wPauzie, type CzescPracy, type Odcinek, type PodzialDnia, type Rodzaj, type Stan } from './bak';

export interface Slot {
	rodzaj: Rodzaj;
	od: number;
	do: number;
}

export interface Segment extends Slot {
	trwa: boolean;
}

export interface OsBloku {
	segmenty: Segment[];
	sloty: Slot[];
	dlugosc: number;
	szerokosc: number;
	praca: number;
	przerwy: number;
}

export interface DlugaPrzerwa {
	ms: number;
	dlugosc: number;
	trwa: boolean;
}

export interface OsDnia {
	bloki: OsBloku[];
	dlugiePrzerwy: DlugaPrzerwa[];
	praca: number;
	przerwy: number;
}

const SLOT_PRACY_MS = 30 * MINUTA;
const SLOT_PRZERWY_MS = 10 * MINUTA;
export const DLUGA_PRZERWA_MIN = 20;
export const DLUGA_PRZERWA_MAX = 30;
const dlugaPrzerwaMaxMs = DLUGA_PRZERWA_MAX * MINUTA;

export const SZABLON: Slot[] = (['praca', 'przerwa', 'praca', 'przerwa', 'praca'] as const).reduce<Slot[]>((sloty, rodzaj) => {
	const od = sloty.at(-1)?.do ?? 0;
	return [...sloty, { rodzaj, od, do: od + (rodzaj === 'praca' ? SLOT_PRACY_MS : SLOT_PRZERWY_MS) }];
}, []);
export const szablonMs = SZABLON.at(-1)!.do;

export function szablonBloku(pojemnosc: number): Slot[] {
	const skala = pojemnosc / blokMs;
	return SZABLON.map((slot) => ({ rodzaj: slot.rodzaj, od: slot.od * skala, do: slot.do * skala }));
}

function pustaOs(pojemnosc: number): OsBloku {
	const sloty = szablonBloku(pojemnosc);
	return { segmenty: [], sloty, dlugosc: sloty.at(-1)!.do, szerokosc: 0, praca: 0, przerwy: 0 };
}

const pustaPrzerwa = (): DlugaPrzerwa => ({ ms: 0, dlugosc: dlugaPrzerwaMaxMs, trwa: false });

function dopisz(os: OsBloku, rodzaj: Rodzaj, ms: number, trwa: boolean) {
	const od = os.segmenty.at(-1)?.do ?? 0;
	os.segmenty.push({ rodzaj, od, do: od + ms, trwa });
	if (rodzaj === 'praca') os.praca += ms;
	else os.przerwy += ms;
	os.dlugosc = Math.max(os.sloty.at(-1)!.do, od + ms);
}

export function osDnia(odcinki: Odcinek[], podzial: PodzialDnia, ostatniTrwa: boolean): OsDnia {
	const bloki = podzial.bloki.map((b) => pustaOs(b.pojemnosc));
	const dlugiePrzerwy = bloki.map(pustaPrzerwa);
	const czesciOdcinkow = new Map<number, CzescPracy[]>();
	for (const c of podzial.czesci) czesciOdcinkow.set(c.odcinek, [...(czesciOdcinkow.get(c.odcinek) ?? []), c]);
	let praca = 0;
	let przerwy = 0;
	let biezacy = 0;
	let poBloku: number | undefined;
	odcinki.forEach((o, i) => {
		const trwa = ostatniTrwa && i === odcinki.length - 1;
		const ms = o.koniec - o.start;
		if (o.rodzaj === 'przerwa') {
			przerwy += ms;
			if (poBloku === undefined) return dopisz(bloki[biezacy], 'przerwa', ms, trwa);
			const przerwa = dlugiePrzerwy[poBloku];
			przerwa.ms += ms;
			przerwa.dlugosc = Math.max(dlugaPrzerwaMaxMs, przerwa.ms);
			przerwa.trwa ||= trwa;
			return;
		}
		const czesci = czesciOdcinkow.get(i) ?? [];
		czesci.forEach((c, k) => {
			dopisz(bloki[c.blok], 'praca', c.koniec - c.start, trwa && k === czesci.length - 1);
			praca += c.koniec - c.start;
			poBloku = c.zamyka ? c.blok : undefined;
			biezacy = c.blok;
		});
	});
	for (const os of bloki) os.szerokosc = Math.min(1, os.dlugosc / szablonMs);
	return { bloki, dlugiePrzerwy, praca, przerwy };
}

export function osDzisiaj(surowy: Stan, teraz: number): OsDnia {
	const stan = normalizuj(surowy, teraz);
	const klucz = kluczDnia(teraz);
	const etap = stan.etap;
	const trwa = !!etap && !wPauzie(etap) && kluczDnia(etap.liczonyOd ?? etap.start) === klucz;
	return osDnia(odcinkiDnia(stan, klucz, teraz), podzialDzisiaj(stan, klucz, teraz), trwa);
}
