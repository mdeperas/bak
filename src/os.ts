import { blokMs, kluczDnia, MINUTA, normalizuj, odcinkiDnia, wPauzie, type Odcinek, type Rodzaj, type Stan } from './bak';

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
	dlugosc: number;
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

const pustaOs = (): OsBloku => ({ segmenty: [], dlugosc: szablonMs, praca: 0, przerwy: 0 });
const pustaPrzerwa = (): DlugaPrzerwa => ({ ms: 0, dlugosc: dlugaPrzerwaMaxMs, trwa: false });

function dopisz(os: OsBloku, rodzaj: Rodzaj, ms: number, trwa: boolean) {
	const od = os.segmenty.at(-1)?.do ?? 0;
	os.segmenty.push({ rodzaj, od, do: od + ms, trwa });
	if (rodzaj === 'praca') os.praca += ms;
	else os.przerwy += ms;
	os.dlugosc = Math.max(szablonMs, od + ms);
}

export function osDnia(odcinki: Odcinek[], liczbaBlokow: number, ostatniTrwa: boolean): OsDnia {
	const bloki: OsBloku[] = [];
	const dlugiePrzerwy: DlugaPrzerwa[] = [];
	const blok = (i: number) => (bloki[i] ??= pustaOs());
	let praca = 0;
	let przerwy = 0;
	let skonczoneBloki = 0;
	let poGranicy = false;
	odcinki.forEach((o, i) => {
		const trwa = ostatniTrwa && i === odcinki.length - 1;
		const ms = o.koniec - o.start;
		if (o.rodzaj === 'przerwa') {
			przerwy += ms;
			if (poGranicy) {
				const przerwa = (dlugiePrzerwy[skonczoneBloki - 1] ??= pustaPrzerwa());
				przerwa.ms += ms;
				przerwa.dlugosc = Math.max(dlugaPrzerwaMaxMs, przerwa.ms);
				przerwa.trwa ||= trwa;
			} else dopisz(blok(Math.floor(praca / blokMs)), 'przerwa', ms, trwa);
			return;
		}
		if (i > 0 && odcinki[i - 1].rodzaj === 'przerwa') poGranicy = false;
		for (let zostalo = ms; zostalo > 0; ) {
			const numer = Math.floor(praca / blokMs);
			const czesc = Math.min(zostalo, (numer + 1) * blokMs - praca);
			dopisz(blok(numer), 'praca', czesc, trwa && czesc === zostalo);
			praca += czesc;
			zostalo -= czesc;
		}
		const skonczone = Math.floor(praca / blokMs);
		if (skonczone > skonczoneBloki) {
			skonczoneBloki = skonczone;
			poGranicy = true;
		}
	});
	const liczba = Math.max(liczbaBlokow, bloki.length);
	return {
		bloki: Array.from({ length: liczba }, (_, i) => bloki[i] ?? pustaOs()),
		dlugiePrzerwy: Array.from({ length: Math.max(liczba - 1, dlugiePrzerwy.length) }, (_, i) => dlugiePrzerwy[i] ?? pustaPrzerwa()),
		praca,
		przerwy
	};
}

export function osDzisiaj(surowy: Stan, teraz: number, liczbaBlokow: number): OsDnia {
	const stan = normalizuj(surowy, teraz);
	const klucz = kluczDnia(teraz);
	const etap = stan.etap;
	const trwa = !!etap && !wPauzie(etap) && kluczDnia(etap.liczonyOd ?? etap.start) === klucz;
	return osDnia(odcinkiDnia(stan, klucz, teraz), liczbaBlokow, trwa);
}
