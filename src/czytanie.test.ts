import { describe, expect, it } from 'vitest';
import { stanCzytania } from './czytanie';

const min = 60_000;

function dni(od: string, minuty: number[]): Record<string, number> {
	const [rok, miesiac, dzien] = od.split('-').map(Number);
	return Object.fromEntries(minuty.map((m, i) => [new Date(Date.UTC(rok, miesiac - 1, dzien + i)).toISOString().slice(0, 10), m * min]));
}
const razy = (ile: number, minuty: number) => Array.from({ length: ile }, () => minuty);

describe('cel i seria czytania', () => {
	it('bez historii: cel 30, seria 0', () => {
		expect(stanCzytania({}, '2026-12-31')).toEqual({ celMin: 30, seria: 0, zaliczony: false });
	});

	it('6 dni to jeszcze 30; siódmy dzień domyka serię, a cel rośnie dopiero nazajutrz; ósmy zaczyna nową', () => {
		const historia = dni('2026-12-01', razy(7, 30));
		expect(stanCzytania(historia, '2026-12-06')).toEqual({ celMin: 30, seria: 6, zaliczony: true });
		expect(stanCzytania(historia, '2026-12-07')).toEqual({ celMin: 30, seria: 7, zaliczony: true });
		expect(stanCzytania(historia, '2026-12-08')).toEqual({ celMin: 35, seria: 0, zaliczony: false });
		expect(stanCzytania({ ...historia, '2026-12-08': 35 * min }, '2026-12-08')).toEqual({ celMin: 35, seria: 1, zaliczony: true });
	});

	it('niedokończone dziś nie przerywa serii, a sekunda do celu to jeszcze nie cel', () => {
		const historia = { ...dni('2026-12-01', razy(3, 30)), '2026-12-04': 30 * min - 1000 };
		expect(stanCzytania(historia, '2026-12-04')).toEqual({ celMin: 30, seria: 3, zaliczony: false });
		expect(stanCzytania(historia, '2026-12-05')).toMatchObject({ seria: 0 });
	});

	it('dzień bez wpisu i dzień poniżej celu zerują serię, cel nie spada', () => {
		expect(stanCzytania({ ...dni('2026-12-01', razy(6, 30)), ...dni('2026-12-08', [30]) }, '2026-12-08')).toMatchObject({ celMin: 30, seria: 1 });
		expect(stanCzytania({ ...dni('2026-12-01', razy(5, 30)), ...dni('2026-12-07', razy(2, 30)) }, '2026-12-09')).toMatchObject({ celMin: 30, seria: 2 });
		expect(stanCzytania(dni('2026-12-01', [...razy(6, 30), 29, 30]), '2026-12-08')).toMatchObject({ celMin: 30, seria: 1 });
		expect(stanCzytania(dni('2026-12-01', razy(7, 30)), '2027-03-01')).toMatchObject({ celMin: 35, seria: 0 });
	});

	it('przy celu 35 trzydzieści minut nie wystarcza; drugi wzrost po siedmiu dniach po 35', () => {
		expect(stanCzytania(dni('2026-12-01', razy(14, 30)), '2026-12-15')).toMatchObject({ celMin: 35, seria: 0 });
		const dwaWzrosty = dni('2026-12-01', [...razy(7, 30), ...razy(7, 35)]);
		expect(stanCzytania(dwaWzrosty, '2026-12-14')).toMatchObject({ celMin: 35, seria: 7 });
		expect(stanCzytania(dwaWzrosty, '2026-12-15')).toMatchObject({ celMin: 40, seria: 0 });
	});

	it('seria przechodzi przez przełom roku, luty przestępny i obie zmiany czasu', () => {
		for (const [od, ostatni] of [['2026-12-28', '2027-01-03'], ['2028-02-25', '2028-03-02'], ['2027-03-25', '2027-03-31'], ['2027-10-28', '2027-11-03']])
			expect(stanCzytania(dni(od, razy(7, 30)), ostatni), od).toEqual({ celMin: 30, seria: 7, zaliczony: true });
	});

	it('wpisy z przyszłości i kolejność kluczy nie mają znaczenia', () => {
		const historia = Object.fromEntries(Object.entries(dni('2026-12-01', razy(12, 30))).reverse());
		expect(stanCzytania(historia, '2026-12-03')).toMatchObject({ celMin: 30, seria: 3 });
	});
});
