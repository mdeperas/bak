import { describe, expect, it } from 'vitest';
import { chwilaPelnejObecnosci, obecnosc } from './obecnosc';

const o = (godzina: number, minuta = 0) => new Date(2026, 11, 10, godzina, minuta).getTime();
const p = (od: number, koniec: number) => ({ start: od, koniec });

describe('obecność', () => {
	it('bez żadnego zadania dziś nie ma obecności', () => {
		expect(obecnosc([], false, o(9))).toBeUndefined();
	});

	it('8 h od startu pierwszego zadania, przerwy i przejścia między rodzajami się wliczają', () => {
		const wynik = obecnosc([p(o(9), o(10)), p(o(10), o(10, 10)), p(o(10, 10), o(11, 30))], true, o(11, 30))!;
		expect(wynik).toMatchObject({ start: o(9), obecnoscMs: 150 * 60_000, koniec: o(17), nieobecnosci: [], pelna: false });
	});

	it('czas między Stop a kolejnym startem przesuwa koniec dnia o swoją długość', () => {
		const wynik = obecnosc([p(o(9), o(11)), p(o(12, 30), o(13))], true, o(13))!;
		expect(wynik.nieobecnosci).toEqual([p(o(11), o(12, 30))]);
		expect(wynik.koniec).toBe(o(18, 30));
		expect(wynik.obecnoscMs).toBe(150 * 60_000);
	});

	it('po Stop koniec dnia odsuwa się razem z zegarem', () => {
		const wynik = obecnosc([p(o(9), o(11))], false, o(12))!;
		expect(wynik.nieobecnosci).toEqual([p(o(11), o(12))]);
		expect(wynik.koniec).toBe(o(18));
	});

	it('pauza i przerwa krótsza niż minuta między odcinkami liczą się jako obecność', () => {
		const wynik = obecnosc([p(o(9), o(10)), p(o(10), o(10, 20)), p(o(10, 20) + 30_000, o(11))], true, o(11))!;
		expect(wynik).toMatchObject({ obecnoscMs: 120 * 60_000, koniec: o(17), nieobecnosci: [] });
	});

	it('po 8 h obecności koniec stoi w chwili, w której się dopełniła, a dalsze luki nie są nieobecnością', () => {
		const wynik = obecnosc([p(o(8), o(12)), p(o(13), o(17, 30)), p(o(18), o(19))], false, o(20))!;
		expect(wynik).toMatchObject({ pelna: true, koniec: o(17), obecnoscMs: 570 * 60_000 });
		expect(wynik.nieobecnosci).toEqual([p(o(12), o(13))]);
	});

	it('kolejność odcinków w zapisie nie ma znaczenia', () => {
		expect(obecnosc([p(o(12), o(13)), p(o(9), o(10))], false, o(13))!.koniec).toBe(o(19));
	});

	it('chwila pełnej obecności dla etapu trwającego od danej chwili: 8 h razem z wcześniejszymi odcinkami, luka po Stop ją odsuwa', () => {
		expect(chwilaPelnejObecnosci([], o(9))).toBe(o(17));
		expect(chwilaPelnejObecnosci([p(o(8), o(10))], o(11))).toBe(o(17));
		expect(chwilaPelnejObecnosci([p(o(8), o(10))], o(10))).toBe(o(16));
		expect(chwilaPelnejObecnosci([p(o(8), o(17))], o(18))).toBe(o(16));
	});
});
