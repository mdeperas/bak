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
	it('bez historii stuknięcie od razu startuje pierwszą długość z planu', () => {
		expect(stuknij(pustyStan(), 'praca', o(8)).etap).toMatchObject({ rodzaj: 'praca', minuty: 20, start: o(8) });
		expect(stuknij(pustyStan(), 'przerwa', o(8)).etap).toMatchObject({ rodzaj: 'przerwa', minuty: 5, start: o(8) });
	});

	it('po Stop stuknięcie startuje ostatnio użytą długość pracy, także po zapisie; przerwa dobiera się do pracy', () => {
		let s = zacznij(pustyStan(), 'praca', 30, o(8));
		s = zacznij(s, 'przerwa', 10, o(8, 30));
		s = zatrzymaj(s, o(8, 35));
		const zapisany = dekoduj(JSON.stringify(s))!;
		expect(stuknij(zapisany, 'praca', o(9)).etap).toMatchObject({ rodzaj: 'praca', minuty: 30, start: o(9) });
		expect(stuknij(zapisany, 'przerwa', o(9)).etap).toMatchObject({ rodzaj: 'przerwa', minuty: 5, start: o(9) });
	});

	it('stuknięcie w trwający etap tego samego rodzaju otwiera wybór długości i niczego nie zmienia', () => {
		const s = zacznij(pustyStan(), 'praca', 25, o(8));
		expect(stuknijRodzaj(s, 'praca', o(8, 5))).toBe(WYBIERZ_DLUGOSC);
	});

	it('stuknięcie drugiego rodzaju w trakcie etapu kończy bieżący i startuje wybór tego rodzaju', () => {
		let s = zacznij(pustyStan(), 'przerwa', 10, o(7));
		s = zacznij(s, 'praca', 25, o(7, 10));
		const przerwa = stuknij(s, 'przerwa', o(7, 40));
		expect(przerwa.etap).toMatchObject({ rodzaj: 'przerwa', minuty: 5, start: o(7, 40) });
		expect(przerwa.dni[kluczDnia(o(7))].odcinki.at(-1)).toMatchObject({ rodzaj: 'praca', koniec: o(7, 40) });
		expect(stuknij(przerwa, 'praca', o(7, 45)).etap).toMatchObject({ rodzaj: 'praca', minuty: 25 });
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

	it('zapis sprzed zapamiętywania wyboru: długość pracy z najpóźniejszego odcinka pracy', () => {
		let s = zacznij(pustyStan(), 'praca', 25, o(8, 0, 29));
		s = zacznij(s, 'przerwa', 10, o(8, 25, 29));
		s = zatrzymaj(s, o(8, 35, 29));
		const { ostatni: _, ...stary } = s;
		expect(stuknij(stary, 'praca', o(9)).etap).toMatchObject({ rodzaj: 'praca', minuty: 25, start: o(9) });
	});

	it('etap krótszy niż sekunda nie trafia do historii, ale zostaje ostatnim wyborem', () => {
		const s = zatrzymaj(zacznij(pustyStan(), 'praca', 30, o(8)), o(8) + 300);
		expect(s.dni).toEqual({});
		expect(stuknij(s, 'praca', o(8, 1)).etap).toMatchObject({ rodzaj: 'praca', minuty: 30 });
	});

	it('nieczytelny ostatni wybór odrzuca zapis', () => {
		expect(dekoduj('{"wersja":1,"dni":{},"ostatni":{"rodzaj":"spanie","minuty":5}}')).toBeUndefined();
		expect(dekoduj('{"wersja":1,"dni":{},"ostatni":null}')).toBeUndefined();
	});

	it('bez historii pracy wybór bierze pierwszą długość z planu, a Freestyle się powtarza', () => {
		expect(wyborRodzaju(pustyStan(), 'praca', o(8))).toEqual({ rodzaj: 'praca', minuty: 20 });
		const poFreestyle = zatrzymaj(zacznij(pustyStan(), 'praca', 0, o(8)), o(8, 40));
		expect(stuknij(poFreestyle, 'praca', o(9)).etap).toMatchObject({ rodzaj: 'praca', minuty: 0, start: o(9) });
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
