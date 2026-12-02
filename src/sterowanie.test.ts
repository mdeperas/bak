import { describe, expect, it } from 'vitest';
import { dekoduj, kluczDnia, pustyStan, widokDnia, wstrzymaj, zacznij, zatrzymaj, type Stan } from './bak';
import { stuknijRodzaj, WYBIERZ_DLUGOSC, wyborRodzaju } from './sterowanie';

const min = 60_000;
const o = (godzina: number, minuta = 0, dzien = 30) => new Date(2026, 10, dzien, godzina, minuta).getTime();
const stuknij = (stan: Stan, rodzaj: 'praca' | 'plytka' | 'przerwa', teraz: number) => {
	const wynik = stuknijRodzaj(stan, rodzaj, teraz);
	if (wynik === WYBIERZ_DLUGOSC) throw new Error('oczekiwany nowy stan');
	return wynik;
};

describe('Praca, Przerwa, Stop', () => {
	it('Głęboka zawsze bez minut (limit to 75 min kroku); przerwa dobiera się do pracy', () => {
		expect(stuknij(pustyStan(), 'praca', o(8)).etap).toMatchObject({ rodzaj: 'praca', minuty: 0, start: o(8) });
		expect(stuknij(pustyStan(), 'przerwa', o(8)).etap).toMatchObject({ rodzaj: 'przerwa', minuty: 5, start: o(8) });
		let s = zacznij(pustyStan(), 'praca', 30, o(8));
		s = zatrzymaj(zacznij(s, 'przerwa', 10, o(8, 30)), o(8, 35));
		const zapisany = dekoduj(JSON.stringify(s))!;
		expect(stuknij(zapisany, 'praca', o(9)).etap).toMatchObject({ rodzaj: 'praca', minuty: 0, start: o(9) });
		expect(wyborRodzaju(zapisany, 'praca', o(9))).toEqual({ rodzaj: 'praca', minuty: 0 });
	});

	it('stuknięcie w trwającą Głęboką niczego nie zmienia, w trwający Odpoczynek otwiera wybór długości', () => {
		const s = zacznij(pustyStan(), 'praca', 0, o(8));
		expect(stuknijRodzaj(s, 'praca', o(8, 5))).toBe(s);
		expect(stuknijRodzaj(zacznij(pustyStan(), 'przerwa', 5, o(8)), 'przerwa', o(8, 2))).toBe(WYBIERZ_DLUGOSC);
	});

	it('stuknięcie drugiego rodzaju w trakcie etapu kończy bieżący i startuje wybór tego rodzaju', () => {
		let s = zacznij(pustyStan(), 'przerwa', 10, o(7));
		s = zacznij(s, 'praca', 0, o(7, 10));
		const przerwa = stuknij(s, 'przerwa', o(7, 40));
		expect(przerwa.etap).toMatchObject({ rodzaj: 'przerwa', minuty: 5, start: o(7, 40) });
		expect(przerwa.dni[kluczDnia(o(7))].odcinki.at(-1)).toMatchObject({ rodzaj: 'praca', koniec: o(7, 40) });
		expect(stuknij(przerwa, 'praca', o(7, 45)).etap).toMatchObject({ rodzaj: 'praca', minuty: 0 });
	});

	it('zapisana pauza: ten sam rodzaj wznawia etap, drugi rodzaj zaczyna nowy, a pauza zostaje w historii', () => {
		const wPauzie = dekoduj(JSON.stringify(wstrzymaj(zacznij(pustyStan(), 'praca', 25, o(8)), o(8, 10))))!;
		const wznowiony = stuknij(wPauzie, 'praca', o(8, 20));
		expect(wznowiony.etap).toMatchObject({ rodzaj: 'praca', minuty: 25, start: o(8) });
		expect(wznowiony.etap?.pauzaOd).toBeUndefined();
		expect(widokDnia(wznowiony, o(8, 25)).etap?.uplynelo).toBe(15 * min);
		const przerwa = stuknij(wPauzie, 'przerwa', o(8, 20));
		expect(przerwa.etap).toMatchObject({ rodzaj: 'przerwa', minuty: 5, start: o(8, 20) });
		expect(przerwa.dni[kluczDnia(o(8))].pauzy).toEqual([{ start: o(8, 10), koniec: o(8, 20) }]);
	});

	it('nieczytelny ostatni wybór odrzuca zapis', () => {
		expect(dekoduj('{"wersja":1,"dni":{},"ostatni":{"rodzaj":"spanie","minuty":5}}')).toBeUndefined();
		expect(dekoduj('{"wersja":1,"dni":{},"ostatni":null}')).toBeUndefined();
	});

	it('przerwa dobiera długość do ostatniej pracy od poprzedniej przerwy: ≤30 → 5, ≤60 → 10, dłużej 15', () => {
		expect(wyborRodzaju(pustyStan(), 'przerwa', o(8))).toEqual({ rodzaj: 'przerwa', minuty: 5 });
		const praca = (_: number) => zacznij(pustyStan(), 'praca', 30, o(8));
		expect(wyborRodzaju(praca(0), 'przerwa', o(8, 30))).toEqual({ rodzaj: 'przerwa', minuty: 5 });
		expect(wyborRodzaju(praca(0), 'przerwa', o(8, 31))).toEqual({ rodzaj: 'przerwa', minuty: 10 });
		expect(wyborRodzaju(praca(0), 'przerwa', o(9))).toEqual({ rodzaj: 'przerwa', minuty: 10 });
		expect(wyborRodzaju(praca(0), 'przerwa', o(9, 1))).toEqual({ rodzaj: 'przerwa', minuty: 15 });
		const poPrzerwie = zacznij(zacznij(zatrzymaj(zacznij(pustyStan(), 'praca', 30, o(7)), o(8, 30)), 'przerwa', 15, o(8, 30)), 'praca', 25, o(8, 45));
		expect(wyborRodzaju(poPrzerwie, 'przerwa', o(9, 5))).toEqual({ rodzaj: 'przerwa', minuty: 5 });
		expect(stuknij(poPrzerwie, 'przerwa', o(9, 5)).etap).toMatchObject({ rodzaj: 'przerwa', minuty: 5 });
	});
});

describe('Płytka', () => {
	const o2 = (godzina: number, minuta = 0) => new Date(2026, 10, 30, godzina, minuta).getTime();
	it('startuje bez długości i bez kroku, drugie stuknięcie nic nie zmienia, przypomina po 60 min, nie zeruje przerwy dla głębokiej', () => {
		const s = stuknij(pustyStan(), 'plytka', o2(8));
		expect(s.etap).toMatchObject({ rodzaj: 'plytka', minuty: 0 });
		expect(s.krok).toBeUndefined();
		expect(stuknijRodzaj(s, 'plytka', o2(8, 5))).toEqual(s);
		expect(widokDnia(s, o2(9)).etap).toMatchObject({ faza: 'przypomniany' });
		expect(widokDnia(s, o2(8, 59)).etap).toMatchObject({ faza: 'trwa' });
		const mieszana = zacznij(zacznij(pustyStan(), 'praca', 30, o2(8)), 'plytka', 0, o2(8, 50));
		expect(wyborRodzaju(mieszana, 'przerwa', o2(9, 30))).toEqual({ rodzaj: 'przerwa', minuty: 10 });
		expect(dekoduj(JSON.stringify(mieszana))).toEqual(mieszana);
	});
});
