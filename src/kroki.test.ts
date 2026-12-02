import { describe, expect, it } from 'vitest';
import { pustyStan, ustawStartJutro, zacznij, zamknijKrok, zatrzymaj, zmienKrok, type Stan } from './bak';
import { czasKroku, domknieteDzisiaj, fazaKroku, komunikatKroku, liczbaKrokow, podpowiedz, pracaKroku, sygnalKroku, widokKroku } from './kroki';

const s1 = 1000;
const min = 60 * s1;
const o = (godzina: number, minuta = 0, dzien = 30) => new Date(2026, 10, dzien, godzina, minuta).getTime();

describe('praca w kroku', () => {
	it('liczy tylko pracę od startu kroku, przez przerwy i Stop, z trwającym etapem', () => {
		let s = zatrzymaj(zacznij(pustyStan(), 'praca', 30, o(8)), o(8, 30));
		s = zamknijKrok(s, o(8, 30), true);
		s = zacznij(s, 'praca', 30, o(9));
		s = zacznij(s, 'przerwa', 5, o(9, 30));
		s = zacznij(s, 'praca', 30, o(9, 40));
		expect(pracaKroku(s, o(9, 50))).toBe(40 * min);
		expect(pracaKroku(pustyStan(), o(9))).toBe(0);
	});

	it('fazy: do 75 min trwa, 75–80 domykanie, od 80 zwolnij; czas w zegarze „krok” albo „zwolnij +M:SS”', () => {
		expect([74.9, 75, 79.9, 80].map((m) => fazaKroku(m * min))).toEqual(['trwa', 'domykanie', 'domykanie', 'zwolnij']);
		const s = zacznij(pustyStan(), 'praca', 30, o(8));
		expect(czasKroku(widokKroku(s, o(8, 47) + 10 * s1)!)).toEqual({ podpis: 'krok', czas: '47:10' });
		expect(czasKroku(widokKroku(s, o(9, 17))!)).toEqual({ podpis: 'zwolnij', czas: '+2:00' });
	});

	it('komunikat tylko w trwającej pracy: 5 min na domknięcie, potem zwolnij', () => {
		const s = zacznij(pustyStan(), 'praca', 30, o(8));
		expect(komunikatKroku(widokKroku(s, o(9)))).toBeUndefined();
		expect(komunikatKroku(widokKroku(s, o(9, 15)))).toBe('5 min na domknięcie · zapisz, gdzie jesteś');
		expect(komunikatKroku(widokKroku(s, o(9, 20)))).toBe('Zwolnij · domknij albo przerwij krok');
		expect(komunikatKroku(widokKroku(zatrzymaj(s, o(9, 20)), o(9, 30)))).toBeUndefined();
		expect(komunikatKroku(undefined)).toBeUndefined();
	});
});

describe('sygnał 75. minuty', () => {
	it('raz, łagodnie; spóźniony o > 2 s tylko cicho; nie w przerwie', () => {
		const s = zacznij(pustyStan(), 'praca', 30, o(8));
		expect(sygnalKroku(s, o(9, 15) - 1)).toBeUndefined();
		expect(sygnalKroku(s, o(9, 15))).toBe('zagraj');
		expect(sygnalKroku(s, o(9, 15) + 3 * s1)).toBe('cicho');
		expect(sygnalKroku(zmienKrok(s, { zasygnalizowany: true }), o(9, 20))).toBeUndefined();
		expect(sygnalKroku(zacznij(s, 'przerwa', 15, o(9, 20)), o(9, 21))).toBeUndefined();
	});

	it('domknięcie gasi flagę: nowy krok liczy od zera', () => {
		let s = zmienKrok(zacznij(pustyStan(), 'praca', 30, o(8)), { zasygnalizowany: true });
		s = zamknijKrok(s, o(9, 20), true);
		expect(s.dni['2026-11-30'].kroki![0].zasygnalizowany).toBeUndefined();
		expect(sygnalKroku(s, o(10, 35))).toBe('zagraj');
	});
});

describe('podpowiedź ostatniego niedomkniętego', () => {
	const przerwany = (): Stan => zamknijKrok(zatrzymaj(zmienKrok(zacznij(pustyStan(), 'praca', 30, o(8)), { cel: 'Migracja' }), o(8, 50)), o(8, 50), false, 'zostały testy e2e');

	it('podpowiada ostatni przerwany z celem albo notatką, aż ktoś go podejmie', () => {
		let s = przerwany();
		expect(podpowiedz(s, o(10))).toMatchObject({ cel: 'Migracja', notatka: 'zostały testy e2e', domkniety: false });
		s = zacznij(s, 'praca', 30, o(9));
		expect(podpowiedz(s, o(10))?.cel).toBe('Migracja');
		s = zmienKrok(s, { cel: 'Migracja' });
		expect(podpowiedz(s, o(10))).toBeUndefined();
		s = zamknijKrok(s, o(9, 30), true);
		expect(podpowiedz(s, o(10))).toBeUndefined();
	});

	it('domknięty i pusty przerwany nie są podpowiedzią', () => {
		expect(podpowiedz(zamknijKrok(zacznij(pustyStan(), 'praca', 30, o(8)), o(8, 10), true), o(9))).toBeUndefined();
		expect(podpowiedz(zamknijKrok(zatrzymaj(zacznij(pustyStan(), 'praca', 30, o(8)), o(8, 10)), o(8, 10), false), o(9))).toBeUndefined();
	});

	it('bez przerwanego podpowiada „start jutro” z poprzedniego dnia, dopóki dziś nikt go nie podjął', () => {
		let s = ustawStartJutro(pustyStan(), ' Zacząć od testów ', o(16, 0, 29));
		expect(podpowiedz(s, o(8))).toMatchObject({ cel: 'Zacząć od testów' });
		expect(podpowiedz(s, o(16, 10, 29))).toBeUndefined();
		s = zmienKrok(zacznij(s, 'praca', 30, o(8)), { cel: 'Zacząć od testów' });
		expect(podpowiedz(s, o(9))).toBeUndefined();
	});
});

describe('licznik dnia', () => {
	it('domknięte dziś, bez przerwanych i wczorajszych; odmiana', () => {
		let s = zamknijKrok(zacznij(pustyStan(), 'praca', 30, o(8, 0, 29)), o(8, 10, 29), true);
		s = zamknijKrok(zacznij(s, 'praca', 30, o(8)), o(8, 10), true);
		s = zamknijKrok(s, o(8, 20), false);
		s = zamknijKrok(zacznij(s, 'praca', 30, o(8, 30)), o(8, 40), true);
		expect(domknieteDzisiaj(s, o(9))).toBe(2);
		expect([0, 1, 2, 4, 5, 12, 22, 25].map(liczbaKrokow)).toEqual([
			'domkniętych kroków',
			'domknięty krok',
			'domknięte kroki',
			'domknięte kroki',
			'domkniętych kroków',
			'domkniętych kroków',
			'domknięte kroki',
			'domkniętych kroków'
		]);
	});
});
