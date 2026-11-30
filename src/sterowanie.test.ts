import { describe, expect, it } from 'vitest';
import { dekoduj, pustyStan, widokDnia, wstrzymaj, wyzeruj, zacznij, zatrzymaj } from './bak';
import { start, transport } from './sterowanie';

const min = 60_000;
const o = (godzina: number, minuta = 0, dzien = 30) => new Date(2026, 10, dzien, godzina, minuta).getTime();

describe('transport ▶ ⏸ ■', () => {
	it('bez historii wszystkie trzy są nieaktywne, a ▶ nic nie zaczyna', () => {
		expect(transport(pustyStan(), o(8))).toEqual({ start: false, pauza: false, stop: false });
		expect(start(pustyStan(), o(8))).toEqual(pustyStan());
	});

	it('w trakcie etapu aktywne są ⏸ i ■, a ▶ nie przerywa etapu', () => {
		const s = zacznij(pustyStan(), 'praca', 25, o(8));
		expect(transport(s, o(8, 5))).toEqual({ start: false, pauza: true, stop: true });
		expect(start(s, o(8, 5))).toEqual(s);
	});

	it('w pauzie aktywne są ▶ i ■, a ▶ wznawia ten sam etap', () => {
		const s = wstrzymaj(zacznij(pustyStan(), 'praca', 25, o(8)), o(8, 10));
		expect(transport(s, o(8, 20))).toEqual({ start: true, pauza: false, stop: true });
		const wznowiony = start(s, o(8, 20));
		expect(wznowiony.etap).toMatchObject({ rodzaj: 'praca', minuty: 25, start: o(8) });
		expect(widokDnia(wznowiony, o(8, 25)).etap?.zostalo).toBe(10 * min);
	});

	it('po Stop ▶ zaczyna od nowa ostatni wybrany etap, także po resecie dnia i zapisie', () => {
		let s = zacznij(pustyStan(), 'praca', 30, o(8));
		s = zacznij(s, 'przerwa', 10, o(8, 30));
		s = zatrzymaj(s, o(8, 35));
		expect(transport(s, o(9))).toEqual({ start: true, pauza: false, stop: false });
		const znowu = start(s, o(9));
		expect(znowu.etap).toMatchObject({ rodzaj: 'przerwa', minuty: 10, start: o(9) });
		const poResecie = wyzeruj(s, o(9));
		expect(start(poResecie, o(9)).etap).toMatchObject({ rodzaj: 'przerwa', minuty: 10 });
		expect(dekoduj(JSON.stringify(s))).toEqual(s);
	});

	it('etap krótszy niż sekunda też zostaje ostatnim wyborem', () => {
		const s = zatrzymaj(zacznij(pustyStan(), 'praca', 20, o(8)), o(8) + 300);
		expect(s.dni).toEqual({});
		expect(start(s, o(8, 1)).etap).toMatchObject({ rodzaj: 'praca', minuty: 20 });
	});

	it('zapis sprzed zapamiętywania wyboru: ▶ bierze ostatni odcinek z historii', () => {
		let s = zacznij(pustyStan(), 'praca', 25, o(8, 0, 29));
		s = zacznij(s, 'przerwa', 5, o(8, 25, 29));
		s = zatrzymaj(s, o(8, 30, 29));
		const { ostatni: _, ...stary } = s;
		expect(transport(stary, o(9)).start).toBe(true);
		expect(start(stary, o(9)).etap).toMatchObject({ rodzaj: 'przerwa', minuty: 5, start: o(9) });
	});

	it('nieczytelny ostatni wybór odrzuca zapis', () => {
		expect(dekoduj('{"wersja":1,"dni":{},"ostatni":{"rodzaj":"spanie","minuty":5}}')).toBeUndefined();
		expect(dekoduj('{"wersja":1,"dni":{},"ostatni":null}')).toBeUndefined();
	});
});
