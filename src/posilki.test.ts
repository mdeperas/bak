import { describe, expect, it, vi } from 'vitest';
import { poczatekCiaguPrzerw, pustyStan, wybierzAktywnosc, zacznij, zatrzymaj, zmienDlugoscPrzerwy, type Stan } from './bak';
import { stanCzytania } from './czytanie';
import { dekodujNawyki, historiaCzytania, przelaczSilowy, przelaczStoper, pusteNawyki, wyzerujNawykiDnia, zatrzymajStoper, type Nawyki, type Posilek } from './nawyki';
import { BLAD_PRZYSZLOSCI, dodajPosilek, poprawPosilek, posilekZKafelka, posilkiDnia, usunPosilek } from './posilki';

vi.stubEnv('TZ', 'Europe/Warsaw');

const DZIS = '2026-12-31';
const o = (godzina: number, minuta = 0, sekunda = 0, dzien = 31) => new Date(2026, 11, dzien, godzina, minuta, sekunda).getTime();
const zPosilkami = (...posilki: Posilek[]): Nawyki => ({ wersja: 1, dni: { [DZIS]: { sesje: [], posilki } } });
const popraw = (n: Nawyki, z: number, na: string, teraz: number) => {
	const wynik = poprawPosilek(n, z, na, teraz);
	if ('blad' in wynik) throw new Error(wynik.blad);
	return wynik.nawyki;
};

describe('posiłki dnia', () => {
	it('„Zjadłem teraz” zapisuje pełną minutę, drugi raz w tej samej minucie to dalej jeden wpis', () => {
		const n = dodajPosilek(dodajPosilek(pusteNawyki(), o(13, 20, 5)), o(13, 20, 59));
		expect(n).toEqual(zPosilkami({ o: o(13, 20) }));
		expect(posilkiDnia(dodajPosilek(n, o(13, 21)), DZIS)).toHaveLength(2);
	});

	it('poprawka układa wpisy po kolei, a na zajętej minucie zostaje jeden', () => {
		let n = dodajPosilek(dodajPosilek(pusteNawyki(), o(9)), o(13, 20));
		n = popraw(n, o(13, 20), '08:10', o(14));
		expect(n).toEqual(zPosilkami({ o: o(8, 10) }, { o: o(9) }));
		expect(popraw(n, o(9), '08:10', o(14))).toEqual(zPosilkami({ o: o(8, 10) }));
	});

	it('godzina równa „teraz” przechodzi, minutę później już nie; pusta i bez zmiany nic nie rusza', () => {
		const n = zPosilkami({ o: o(9), kafelek: true });
		expect(popraw(n, o(9), '14:00', o(14, 0, 30))).toEqual(zPosilkami({ o: o(14), stuknietyO: o(9) }));
		expect(poprawPosilek(n, o(9), '14:01', o(14, 0, 59))).toEqual({ blad: BLAD_PRZYSZLOSCI });
		expect(popraw(n, o(9), '', o(14))).toBe(n);
		expect(popraw(n, o(9), '09:00', o(14))).toBe(n);
	});

	it('23:59 i 0:01 to dwa dni, a wczorajszego wpisu nie da się poprawić ani usunąć', () => {
		const n = dodajPosilek(dodajPosilek(pusteNawyki(), o(23, 59)), o(24, 1));
		expect(posilkiDnia(n, DZIS)).toEqual([{ o: o(23, 59) }]);
		expect(posilkiDnia(n, '2027-01-01')).toEqual([{ o: o(24, 1) }]);
		expect(popraw(n, o(23, 59), '00:00', o(24, 2))).toBe(n);
		expect(usunPosilek(n, o(23, 59), o(24, 2))).toEqual(n);
	});

	it('usunięcie ostatniego wpisu nie zostawia pustego dnia, a siłowy i stoper w dniu zostają', () => {
		expect(usunPosilek(dodajPosilek(pusteNawyki(), o(9)), o(9), o(10))).toEqual(pusteNawyki());
		const zSilowym = przelaczSilowy(pusteNawyki(), o(9));
		expect(usunPosilek(dodajPosilek(zSilowym, o(9)), o(9), o(10))).toEqual(zSilowym);
		const n = zatrzymajStoper(przelaczStoper(dodajPosilek(zSilowym, o(9)), 'bieg', o(10)), o(11));
		expect(n.dni[DZIS]).toMatchObject({ silowy: true, posilki: [{ o: o(9) }], sesje: [{ rodzaj: 'bieg' }] });
	});

	it('reset czyści dzisiejsze, wczorajsze zostają', () => {
		const wczoraj = dodajPosilek(pusteNawyki(), o(19, 0, 0, 30));
		expect(wyzerujNawykiDnia(dodajPosilek(wczoraj, o(9)), o(10))).toEqual(wczoraj);
	});

	it('dzień z samym posiłkiem nie przerywa ani nie przedłuża serii czytania', () => {
		const czytanie = zatrzymajStoper(przelaczStoper(pusteNawyki(), 'czytanie', o(8, 0, 0, 30)), o(8, 30, 0, 30));
		const n = dodajPosilek(czytanie, o(9));
		expect(stanCzytania(historiaCzytania(n, o(10)), DZIS)).toEqual(stanCzytania(historiaCzytania(czytanie, o(10)), DZIS));
	});

	it('zapis przechodzi przez JSON, uszkodzone posiłki są odrzucane', () => {
		const n = zPosilkami({ o: o(9) }, { o: o(13, 20), kafelek: true });
		expect(dekodujNawyki(JSON.stringify(n))).toEqual(n);
		for (const zle of [{}, 'x', [1], [{}], [{ o: '9:00' }], [{ o: null }], [{ o: 1, kafelek: false }], [{ o: 1, stuknietyO: 'x' }]]) expect(dekodujNawyki(JSON.stringify({ wersja: 1, dni: { [DZIS]: { sesje: [], posilki: zle } } })), JSON.stringify(zle)).toBeUndefined();
	});
});

describe('posiłek z kafelka', () => {
	const stuknij = (stan: Stan, n: Nawyki, teraz: number, id = 'posilek'): [Stan, Nawyki] => {
		const nowy = wybierzAktywnosc(stan, id);
		const zaznaczony = !!nowy.dni[DZIS]?.aktywnosci?.some((a) => a.start === stan.etap!.start && a.id === 'posilek');
		return [nowy, id === 'posilek' ? posilekZKafelka(n, poczatekCiaguPrzerw(stan)!, zaznaczony, teraz) : n];
	};
	const przerwa = (start = o(13)) => zacznij(pustyStan(), 'przerwa', 10, start);

	it('stuknięcie zapisuje godzinę, zmiana długości nic nie dodaje, a odznaczenie po niej usuwa wpis', () => {
		let [stan, n] = stuknij(przerwa(), pusteNawyki(), o(13, 5, 40));
		expect(n).toEqual(zPosilkami({ o: o(13, 5), kafelek: true }));
		stan = zmienDlugoscPrzerwy(zmienDlugoscPrzerwy(stan, 15, o(13, 8)), 20, o(13, 8) + 500);
		stan = zmienDlugoscPrzerwy(stan, 5, o(13, 8) + 900);
		expect(poczatekCiaguPrzerw(stan)).toBe(o(13));
		[stan, n] = stuknij(stan, n, o(13, 12));
		expect(n).toEqual(pusteNawyki());
		expect(stuknij(stan, n, o(13, 13))[1]).toEqual(zPosilkami({ o: o(13, 13), kafelek: true }));
	});

	it('ręczny wpis w tym ciągu wystarcza, a odznaczenie go nie rusza', () => {
		const reczny = dodajPosilek(pusteNawyki(), o(13, 2));
		const [stan, n] = stuknij(przerwa(), reczny, o(13, 5));
		expect(n).toBe(reczny);
		expect(stuknij(stan, n, o(13, 6))[1]).toEqual(reczny);
	});

	it('poprawiony albo potwierdzony ręcznie wpis z kafelka zostaje po odznaczeniu', () => {
		const [stan, n] = stuknij(przerwa(), pusteNawyki(), o(13, 5));
		expect(stuknij(stan, popraw(n, o(13, 5), '13:01', o(13, 6)), o(13, 7))[1]).toEqual(zPosilkami({ o: o(13, 1), stuknietyO: o(13, 5) }));
		expect(stuknij(stan, dodajPosilek(n, o(13, 5, 30)), o(13, 7))[1]).toEqual(zPosilkami({ o: o(13, 5) }));
	});

	it('zmiana na inny kafelek zostawia posiłek, a powrót nie dodaje drugiego', () => {
		let [stan, n] = stuknij(przerwa(), pusteNawyki(), o(13, 5));
		[stan, n] = stuknij(stan, n, o(13, 6), 'zmywarka');
		[stan, n] = stuknij(stan, n, o(13, 7));
		expect(n).toEqual(zPosilkami({ o: o(13, 5), kafelek: true }));
	});

	it('wpis z kafelka poprawiony na godzinę sprzed przerwy dalej liczy się w ciągu, a po usunięciu kafelek dodaje nowy', () => {
		let [stan, n] = stuknij(przerwa(), pusteNawyki(), o(13, 5));
		n = popraw(popraw(n, o(13, 5), '12:50', o(13, 6)), o(12, 50), '12:40', o(13, 6));
		[stan, n] = stuknij(stan, n, o(13, 7), 'zmywarka');
		[stan, n] = stuknij(stan, n, o(13, 8));
		expect(posilkiDnia(n, DZIS).map((p) => p.o)).toEqual([o(12, 40)]);
		[stan, n] = stuknij(stan, usunPosilek(n, o(12, 40), o(13, 9)), o(13, 9));
		expect(stuknij(stan, n, o(13, 10))[1]).toEqual(zPosilkami({ o: o(13, 10), kafelek: true }));
	});

	it('przerwa po pracy to nowy ciąg: dodaje swój wpis i usuwa tylko swój', () => {
		let [stan, n] = stuknij(przerwa(o(10)), pusteNawyki(), o(10));
		stan = zacznij(zacznij(stan, 'praca', 0, o(10, 10)), 'przerwa', 10, o(13));
		[stan, n] = stuknij(stan, n, o(13, 1));
		expect(posilkiDnia(n, DZIS).map((p) => p.o)).toEqual([o(10), o(13, 1)]);
		expect(stuknij(stan, n, o(13, 2))[1]).toEqual(zPosilkami({ o: o(10), kafelek: true }));
	});

	it('ciąg urywa praca i minuta po Stop, także krótka praca', () => {
		const poPracy = zacznij(zacznij(przerwa(), 'praca', 0, o(13, 10)), 'przerwa', 5, o(13, 10, 30));
		expect(poczatekCiaguPrzerw(poPracy)).toBe(o(13, 10, 30));
		expect(poczatekCiaguPrzerw(zacznij(zatrzymaj(przerwa(), o(13, 10)), 'przerwa', 5, o(13, 11)))).toBe(o(13, 11));
		expect(poczatekCiaguPrzerw(zacznij(pustyStan(), 'praca', 0, o(13)))).toBeUndefined();
	});
});
