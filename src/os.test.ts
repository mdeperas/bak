import { describe, expect, it } from 'vitest';
import { kluczDnia, podzialDnia, pustyStan, wstrzymaj, wznow, zacznij, zatrzymaj, type Odcinek, type Przedzial, type Rodzaj } from './bak';
import { osDnia as osZPodzialem, osDzisiaj, SZABLON, szablonBloku, szablonMs } from './os';

const min = 60_000;
const o = (godzina: number, minuta = 0) => new Date(2026, 10, 30, godzina, minuta).getTime();

function dzien(...etapy: [Rodzaj, number][]): Odcinek[] {
	let start = o(8);
	return etapy.map(([rodzaj, minuty]) => {
		const odcinek = { rodzaj, minuty: 30, start, koniec: start + minuty * min };
		start = odcinek.koniec;
		return odcinek;
	});
}

function osDnia(odcinki: Odcinek[], dolewki: number, ostatniTrwa: boolean, pauzy: Przedzial[] = []) {
	return osZPodzialem(odcinki, podzialDnia(odcinki, pauzy, dolewki, ostatniTrwa ? odcinki.at(-1)!.start : undefined), ostatniTrwa);
}

const segmenty = (os: ReturnType<typeof osDnia>, blok: number) => os.bloki[blok].segmenty.map((s) => [s.rodzaj, s.od / min, s.do / min]);

describe('oś bloku', () => {
	it('szablon: praca 30, przerwa 10, praca 30, przerwa 10, praca 30 — razem 110 min', () => {
		expect(SZABLON.map((s) => [s.rodzaj, s.od / min, s.do / min])).toEqual([
			['praca', 0, 30],
			['przerwa', 30, 40],
			['praca', 40, 70],
			['przerwa', 70, 80],
			['praca', 80, 110]
		]);
		expect(szablonMs).toBe(110 * min);
	});

	it('pusty dzień: trzy puste osie na długość szablonu, po każdej pusta długa przerwa, sumy zero', () => {
		const os = osDnia([], 0, false);
		expect(os.bloki).toHaveLength(3);
		expect(os.bloki.every((b) => b.segmenty.length === 0 && b.dlugosc === szablonMs && b.sloty.at(-1)!.do === szablonMs)).toBe(true);
		expect(os.dlugiePrzerwy).toEqual(Array(3).fill({ ms: 0, dlugosc: 30 * min, trwa: false }));
		expect([os.praca, os.przerwy]).toEqual([0, 0]);
	});

	it('praca i przerwy układają się po kolei, proporcjonalnie do czasu, z sumami dnia', () => {
		const os = osDnia(dzien(['praca', 25], ['przerwa', 5], ['praca', 35]), 0, false);
		expect(segmenty(os, 0)).toEqual([
			['praca', 0, 25],
			['przerwa', 25, 30],
			['praca', 30, 65]
		]);
		expect(os.bloki[0]).toMatchObject({ praca: 60 * min, przerwy: 5 * min, dlugosc: szablonMs });
		expect([os.praca, os.przerwy]).toEqual([60 * min, 5 * min]);
	});

	it('etap, który przekracza 90 min bloku, zostaje cały w tym bloku; następny pasek jest pusty i pełnej długości', () => {
		const os = osDnia(dzien(['praca', 60], ['przerwa', 10], ['praca', 40]), 0, false);
		expect(segmenty(os, 0)).toEqual([
			['praca', 0, 60],
			['przerwa', 60, 70],
			['praca', 70, 110]
		]);
		expect(os.bloki[1].segmenty).toEqual([]);
		expect([os.bloki[0].praca, os.bloki[1].praca]).toEqual([100 * min, 0]);
		expect(os.bloki[1].dlugosc).toBe(szablonMs);
		expect([os.bloki[0].szerokosc, os.bloki[1].szerokosc]).toEqual([1, 1]);
	});

	it('szablon bloku o mniejszej pojemności jest proporcjonalnie krótszy, podziałki w tych samych proporcjach', () => {
		expect(szablonBloku(90 * min)).toEqual(SZABLON);
		expect(szablonBloku(45 * min).map((s) => [s.rodzaj, s.od / min, s.do / min])).toEqual([
			['praca', 0, 15],
			['przerwa', 15, 20],
			['praca', 20, 35],
			['przerwa', 35, 40],
			['praca', 40, 55]
		]);
	});

	it('przerwa po pracy, która przekroczyła granicę bloku, to długa przerwa między paskami; potem praca w następnym bloku', () => {
		const os = osDnia(dzien(['praca', 95], ['przerwa', 15], ['przerwa', 7], ['praca', 20], ['przerwa', 5]), 0, false);
		expect(os.dlugiePrzerwy[0]).toEqual({ ms: 22 * min, dlugosc: 30 * min, trwa: false });
		expect(os.dlugiePrzerwy[1].ms).toBe(0);
		expect(segmenty(os, 0)).toEqual([['praca', 0, 95]]);
		expect(segmenty(os, 1)).toEqual([
			['praca', 0, 20],
			['przerwa', 20, 25]
		]);
		expect(os.przerwy).toBe(27 * min);
	});

	it('długa przerwa tylko po pracy, która przekroczyła granicę bloku; praca ciągnięta tylko przez pauzę się liczy, nowa praca już nie', () => {
		const zNowaPraca = osDnia(dzien(['praca', 90], ['praca', 10], ['przerwa', 5]), 0, false);
		expect(zNowaPraca.dlugiePrzerwy[0].ms).toBe(0);
		expect(segmenty(zNowaPraca, 0)).toEqual([['praca', 0, 90]]);
		expect(segmenty(zNowaPraca, 1)).toEqual([
			['praca', 0, 10],
			['przerwa', 10, 15]
		]);
		const praca = (od: number, minuty: number): Odcinek => ({ rodzaj: 'praca', minuty: 30, start: o(8) + od * min, koniec: o(8) + (od + minuty) * min });
		const przerwa: Odcinek = { rodzaj: 'przerwa', minuty: 5, start: o(8) + 102 * min, koniec: o(8) + 106 * min };
		const odcinki = [praca(0, 92), praca(97, 5), przerwa];
		const zPauza = osDnia(odcinki, 0, false, [{ start: o(8) + 92 * min, koniec: o(8) + 97 * min }]);
		expect([zPauza.dlugiePrzerwy[0].ms, zPauza.bloki[0].praca, zPauza.bloki[1].praca]).toEqual([4 * min, 97 * min, 0]);
		const bezPauzy = osDnia(odcinki, 0, false);
		expect([bezPauzy.dlugiePrzerwy[0].ms, bezPauzy.bloki[0].praca, bezPauzy.bloki[1].praca]).toEqual([0, 92 * min, 5 * min]);
	});

	it('trwająca przerwa po bloku napełnia długą przerwę na żywo, ponad 30 min oś się wydłuża', () => {
		const os = osDnia(dzien(['praca', 90], ['przerwa', 34]), 0, true);
		expect(os.dlugiePrzerwy[0]).toEqual({ ms: 34 * min, dlugosc: 34 * min, trwa: true });
		expect(os.bloki[0].segmenty.at(-1)).toMatchObject({ rodzaj: 'praca', trwa: false });
	});

	it('rzeczywistość dłuższa niż szablon wydłuża oś, trwa tylko ostatni kawałek bieżącego etapu', () => {
		const os = osDnia(dzien(['praca', 40], ['przerwa', 30], ['praca', 70]), 0, true);
		expect(os.bloki[0].dlugosc).toBe(140 * min);
		expect(os.bloki[0].segmenty.map((s) => s.trwa)).toEqual([false, false, true]);
		expect(os.bloki[1].segmenty).toEqual([]);
		expect(os.bloki[0].segmenty.at(-1)).toMatchObject({ trwa: true, do: 140 * min });
	});

	it('przerwa przed pierwszą pracą dnia leży na początku bloku 1', () => {
		expect(segmenty(osDnia(dzien(['przerwa', 5], ['praca', 10]), 0, false), 0)).toEqual([
			['przerwa', 0, 5],
			['praca', 5, 15]
		]);
	});

	it('praca ponad wszystkie bloki dokłada oś i jej długą przerwę', () => {
		const os = osDnia(dzien(['praca', 90], ['praca', 90], ['praca', 90], ['praca', 20]), 0, false);
		expect(os.bloki).toHaveLength(4);
		expect(os.bloki[3].praca).toBe(20 * min);
		expect(os.dlugiePrzerwy).toHaveLength(4);
	});

	it('z zapisu: trwający etap, pauza bez miejsca na osi, extra blok, oś dzisiaj', () => {
		let s = zacznij({ ...pustyStan(), dni: { [kluczDnia(o(8))]: { odcinki: [], dolewki: 1 } } }, 'praca', 30, o(8));
		s = wstrzymaj(s, o(8, 20));
		s = wznow(s, o(8, 50));
		s = zacznij(s, 'przerwa', 5, o(9));
		const os = osDzisiaj(s, o(9, 3));
		expect(os.bloki).toHaveLength(4);
		expect(segmenty(os, 0)).toEqual([
			['praca', 0, 20],
			['praca', 20, 30],
			['przerwa', 30, 33]
		]);
		expect(os.bloki[0].segmenty.at(-1)!.trwa).toBe(true);
		expect(osDzisiaj(wstrzymaj(s, o(9, 3)), o(9, 10)).bloki[0].segmenty.every((x) => !x.trwa)).toBe(true);
		const wczoraj = osDzisiaj(zatrzymaj(s, o(9, 5)), o(9, 5) + 24 * 60 * min);
		expect([wczoraj.praca, wczoraj.przerwy]).toEqual([0, 0]);
	});
});
