import { describe, expect, it } from 'vitest';
import { pustyStan, wstrzymaj, wznow, zacznij, zatrzymaj } from './bak';
import { dlugoscPrzerwy, maloPrzerw, ostatniaPraca } from './przerwy';

const min = 60_000;
const o = (godzina: number, minuta = 0) => new Date(2026, 10, 30, godzina, minuta).getTime();

describe('przerwa dobrana do pracy', () => {
	it('≤30 min pracy → 5, ≤60 → 10, dłużej → 15', () => {
		expect([0, 30, 30.01, 60, 61, 200].map((m) => dlugoscPrzerwy(m * min))).toEqual([5, 5, 10, 10, 15, 15]);
	});

	it('ostatnia praca to praca od poprzedniej przerwy, z trwającym etapem, przez pauzę', () => {
		let s = zatrzymaj(zacznij(pustyStan(), 'praca', 30, o(8)), o(8, 40));
		s = zatrzymaj(zacznij(s, 'przerwa', 5, o(8, 40)), o(8, 45));
		s = zatrzymaj(zacznij(s, 'praca', 30, o(8, 45)), o(9, 5));
		s = wznow(wstrzymaj(zacznij(s, 'praca', 30, o(9, 10)), o(9, 20)), o(9, 30));
		expect(ostatniaPraca(s, o(9, 40))).toBe(40 * min);
		expect(ostatniaPraca(zacznij(s, 'przerwa', 5, o(9, 40)), o(9, 41))).toBe(0);
		expect(ostatniaPraca(pustyStan(), o(8))).toBe(0);
	});
});

describe('za mało przerw', () => {
	it('uwaga dopiero od godziny pracy, gdy przerw jest mniej niż 1 min na 6 min pracy', () => {
		expect(maloPrzerw(59 * min, 0)).toBe(false);
		expect(maloPrzerw(60 * min, 9 * min)).toBe(true);
		expect(maloPrzerw(60 * min, 10 * min)).toBe(false);
		expect(maloPrzerw(240 * min, 39 * min)).toBe(true);
		expect(maloPrzerw(240 * min, 3 * 60 * min)).toBe(false);
	});
});
