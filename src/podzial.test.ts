import { describe, expect, it } from 'vitest';
import { koniecBloku, podzialDnia, poprawBlok, pustyStan, widokDnia, wstrzymaj, wznow, zacznij, zatrzymaj, type Odcinek, type PodzialDnia, type Rodzaj, type Stan } from './bak';
import { sesja } from './paski';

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

const prace = (...minuty: number[]) => dzien(...minuty.map((m): [Rodzaj, number] => ['praca', m]));
const blokiOdcinkow = (p: PodzialDnia) => p.czesci.map((c) => [c.odcinek, c.blok]);
const pojemnosci = (p: PodzialDnia) => p.bloki.map((b) => b.pojemnosc / min);
const pracaBlokow = (p: PodzialDnia) => p.bloki.map((b) => b.praca / min);
const zamkniete = (p: PodzialDnia) => p.bloki.map((b) => b.zamkniety);
const sumaPlanu = (p: PodzialDnia) => p.bloki.filter((b) => !b.extra).reduce((suma, b) => suma + b.pojemnosc, 0) / min;

function praca(stan: Stan, od: number, minuty: number): Stan {
	return zatrzymaj(zacznij(stan, 'praca', 30, od), od + minuty * min);
}

describe('pojemności bloków i przypisanie pracy', () => {
	it('bez nadwyżki: bloki po 90 min, etapy po kolei, blok zamyka się dokładnie na 90', () => {
		const p = podzialDnia(dzien(['praca', 30], ['przerwa', 10], ['praca', 60], ['praca', 45]), [], 0);
		expect(pojemnosci(p)).toEqual([90, 90, 90]);
		expect(pracaBlokow(p)).toEqual([90, 45, 0]);
		expect(zamkniete(p)).toEqual([true, false, false]);
		expect(blokiOdcinkow(p)).toEqual([[0, 0], [2, 0], [3, 1]]);
		expect([p.numerBiezacego, p.nadwyzkaDnia]).toEqual([1, 0]);
	});

	it('nadwyżka w bloku 1 zostaje w nim i po równo zmniejsza bloki 2 i 3, dzień dalej 4:30', () => {
		const p = podzialDnia(dzien(['praca', 60], ['przerwa', 10], ['praca', 40], ['praca', 20]), [], 0);
		expect(pracaBlokow(p)).toEqual([100, 20, 0]);
		expect(pojemnosci(p)).toEqual([90, 85, 85]);
		expect(blokiOdcinkow(p)).toEqual([[0, 0], [2, 0], [3, 1]]);
		expect(sumaPlanu(p) + 10).toBe(270);
		expect(p.nadwyzkaDnia).toBe(0);
	});

	it('nieparzysta nadwyżka: pełne minuty, wcześniejszy blok oddaje minutę więcej, suma się zgadza', () => {
		const p = podzialDnia(prace(97), [], 0);
		expect(pojemnosci(p)).toEqual([90, 86, 87]);
		expect(sumaPlanu(p) + 7).toBe(270);
		expect(pojemnosci(podzialDnia(prace(90 + 6.4), [], 0))).toEqual([90, 87, 87]);
	});

	it('nadwyżka w sekundach: zabiera zaokrągloną do minuty, a zaokrąglenie nie zjada nadwyżki dnia', () => {
		const p = podzialDnia(prace(90 + 10.5 + 1 / 60, 84, 90), [], 0);
		expect(pojemnosci(p)).toEqual([90, 84, 85]);
		expect(p.nadwyzkaDnia).toBe(5 * min);
		expect(podzialDnia(prace(90 + 0.4), [], 0).bloki.map((b) => b.pojemnosc / min)).toEqual([90, 90, 90]);
	});

	it('praca dopisana korektą w starym zapisie (jeden długi odcinek) wypełnia kolejne bloki bez nadwyżki', () => {
		const stara: Odcinek[] = [
			{ rodzaj: 'praca', minuty: 30, start: o(8), koniec: o(8, 40) },
			{ rodzaj: 'praca', minuty: 190, start: o(13) - 190 * min, koniec: o(13) }
		];
		const p = podzialDnia(stara, [], 0);
		expect([pracaBlokow(p), pojemnosci(p), zamkniete(p)]).toEqual([[90, 90, 50], [90, 90, 90], [true, true, false]]);
		expect(p.czesci.map((c) => [c.odcinek, c.blok, (c.koniec - c.start) / min, c.zamyka])).toEqual([
			[0, 0, 40, false],
			[1, 0, 50, true],
			[1, 1, 90, true],
			[1, 2, 50, false]
		]);
		expect(p.nadwyzkaDnia).toBe(0);
	});

	it('nadwyżka w bloku 2 zabiera tylko z bloku 3', () => {
		const p = podzialDnia(prace(90, 95), [], 0);
		expect(pracaBlokow(p)).toEqual([90, 95, 0]);
		expect(pojemnosci(p)).toEqual([90, 90, 85]);
	});

	it('dwie nadwyżki liczą się na bieżących pojemnościach', () => {
		const p = podzialDnia(prace(100, 92), [], 0);
		expect(pojemnosci(p)).toEqual([90, 85, 78]);
		expect(sumaPlanu(p) + 10 + 7).toBe(270);
		expect(p.nadwyzkaDnia).toBe(0);
	});

	it('nadwyżka w ostatnim bloku planu zostaje w nim i podnosi dzień ponad cel', () => {
		const p = podzialDnia(prace(90, 90, 100), [], 0);
		expect(pojemnosci(p)).toEqual([90, 90, 90]);
		expect(zamkniete(p)).toEqual([true, true, true]);
		expect(p.nadwyzkaDnia).toBe(10 * min);
		expect(p.bloki).toHaveLength(3);
		const dalej = podzialDnia(prace(90, 90, 100, 20), [], 0);
		expect(dalej.bloki.map((b) => [b.extra, b.pojemnosc / min, b.praca / min]).at(-1)).toEqual([true, 90, 20]);
	});

	it('extra bloki są nietykalne: zawsze 90, nie oddają i nie biorą nadwyżki', () => {
		const zPlanu = podzialDnia(prace(100), [], 2);
		expect(pojemnosci(zPlanu)).toEqual([90, 85, 85, 90, 90]);
		expect(zPlanu.bloki.map((b) => b.extra)).toEqual([false, false, false, true, true]);
		const wExtra = podzialDnia(prace(90, 90, 90, 100, 30), [], 2);
		expect(pojemnosci(wExtra)).toEqual([90, 90, 90, 90, 90]);
		expect(pracaBlokow(wExtra)).toEqual([90, 90, 90, 100, 30]);
		expect(wExtra.nadwyzkaDnia).toBe(10 * min);
	});

	it('pojemność nie spada poniżej 10 min, czego nie da się zabrać, to nadwyżka dnia', () => {
		const do10 = podzialDnia(prace(250), [], 0);
		expect(pojemnosci(do10)).toEqual([90, 10, 10]);
		expect(do10.nadwyzkaDnia).toBe(0);
		const ponad = podzialDnia(prace(265), [], 0);
		expect(pojemnosci(ponad)).toEqual([90, 10, 10]);
		expect(ponad.nadwyzkaDnia).toBe(15 * min);
		const dwie = podzialDnia(prace(150, 120), [], 0);
		expect(pojemnosci(dwie)).toEqual([90, 60, 10]);
		expect(dwie.nadwyzkaDnia).toBe(10 * min);
	});

	it('etap w toku (także po pauzie) nie zamyka bloku, choć przekroczył pojemność; zamknie go dopiero koniec etapu', () => {
		const odcinki = prace(60, 45);
		const wToku = podzialDnia(odcinki, [], 0, odcinki[1].start);
		expect(pracaBlokow(wToku)).toEqual([105, 0, 0]);
		expect(pojemnosci(wToku)).toEqual([90, 90, 90]);
		expect(zamkniete(wToku)).toEqual([false, false, false]);
		expect(wToku.etapy.at(-1)).toMatchObject({ otwarty: true, zamknal: false, blok: 0 });
		const pauza = { start: o(9), koniec: o(9, 20) };
		const zPauza: Odcinek[] = [
			{ rodzaj: 'praca', minuty: 30, start: o(8), koniec: o(9) },
			{ rodzaj: 'praca', minuty: 30, start: o(9, 20), koniec: o(10) }
		];
		const jedenEtap = podzialDnia(zPauza, [pauza], 0);
		expect(jedenEtap.etapy).toHaveLength(1);
		expect([pracaBlokow(jedenEtap), pojemnosci(jedenEtap)]).toEqual([[100, 0, 0], [90, 85, 85]]);
		expect(podzialDnia(zPauza, [], 0).etapy).toHaveLength(2);
	});

	it('korekta dopisuje pracę osobno do każdego bloku, więc wcześniejsze kończą się dokładnie na pojemności', () => {
		const s = poprawBlok(praca(pustyStan(), o(8), 40), 1, 20 * min, o(10));
		const odcinki = s.dni['2026-11-30'].odcinki;
		expect(odcinki.map((x) => [x.start, (x.koniec - x.start) / min])).toEqual([[o(8), 40], [o(8, 50), 50], [o(9, 40), 20]]);
		const p = podzialDnia(odcinki, [], 0);
		expect([pracaBlokow(p), pojemnosci(p)]).toEqual([[90, 20, 0], [90, 90, 90]]);
	});

	it('korekta bloku z nadwyżką: zakres do jego pracy, dalsze bloki pustoszeją, pojemności przeliczone', () => {
		const s = praca(praca(pustyStan(), o(8), 100), o(10), 30);
		const podzial = (x: Stan) => podzialDnia(x.dni['2026-11-30'].odcinki, [], 0);
		expect(pojemnosci(podzial(s))).toEqual([90, 85, 85]);
		const mniej = podzial(poprawBlok(s, 0, 95 * min, o(11)));
		expect([pracaBlokow(mniej), pojemnosci(mniej)]).toEqual([[95, 0, 0], [90, 87, 88]]);
		const ponizej = podzial(poprawBlok(s, 0, 80 * min, o(11)));
		expect([pracaBlokow(ponizej), pojemnosci(ponizej)]).toEqual([[80, 0, 0], [90, 90, 90]]);
		const blok2 = podzial(poprawBlok(s, 1, 200 * min, o(11)));
		expect([pracaBlokow(blok2), zamkniete(blok2)]).toEqual([[100, 85, 0], [true, true, false]]);
		expect(pojemnosci(blok2)).toEqual([90, 85, 85]);
	});

	it('dzisiejszy kształt danych: etapy z pauzą i przerwami, nadwyżka, przerwa i bieżący etap w bloku 2', () => {
		let s = praca(pustyStan(), o(8), 30);
		s = zatrzymaj(zacznij(s, 'przerwa', 10, o(8, 30)), o(8, 40));
		s = zacznij(s, 'praca', 30, o(8, 40));
		s = zatrzymaj(wznow(wstrzymaj(s, o(8, 55)), o(9)), o(9, 20));
		s = zatrzymaj(zacznij(s, 'przerwa', 5, o(9, 20)), o(9, 25));
		s = zacznij(s, 'praca', 25, o(9, 25));
		expect(koniecBloku(s, o(9, 45))).toEqual({ zostalo: 5 * min, pelny: false });
		expect(koniecBloku(s, o(9, 52))).toEqual({ zostalo: 0, pelny: true });
		expect(widokDnia(s, o(9, 52)).komunikat).toBe('Blok zrobiony. Czas na dużą przerwę');
		expect(sesja(widokDnia(s, o(9, 52)).bloki)).toMatchObject({ podpis: '1', praca: 92 * min, cel: 90 * min, trwa: true });
		s = zacznij(s, 'przerwa', 10, o(9, 55));
		s = zacznij(s, 'praca', 30, o(10, 20));
		const w = widokDnia(s, o(10, 30));
		expect(w.bloki.map((b) => [b.stan, b.praca / min, b.pojemnosc / min])).toEqual([
			['zrobiony', 95, 90],
			['trwa', 10, 87],
			['czeka', 0, 88]
		]);
		expect(sesja(w.bloki)).toMatchObject({ podpis: '2', praca: 10 * min, cel: 87 * min });
		expect(koniecBloku(s, o(10, 30))).toEqual({ zostalo: 77 * min, pelny: false });
		expect(w.komunikat).toBeUndefined();
		expect(w.pojemnosc).toBe(270 * min);
	});
});
