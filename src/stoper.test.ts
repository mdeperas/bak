import { describe, expect, it } from 'vitest';
import { dopisek, duchCyfr, odczyt, progMs, stoper } from './stoper';

const s = 1000;
const min = 60 * s;

describe('stoper etapu', () => {
	it('liczy od 0:00 w górę, pierścień zapełnia się do celu', () => {
		expect(odczyt('praca', 20, 0, false)).toMatchObject({ uplynelo: 0, prog: 20 * min, zostalo: 20 * min, nadwyzka: 0, pierscien: 0, faza: 'trwa', freestyle: false });
		expect(odczyt('praca', 20, 5 * min, false)).toMatchObject({ pierscien: 0.25, zostalo: 15 * min });
		expect(stoper(0)).toBe('0:00');
		expect(stoper(5 * min + 7 * s + 999)).toBe('5:07');
		expect(stoper(75 * min)).toBe('75:00');
		expect(duchCyfr('125:07')).toBe('888:88');
	});

	it('ostatnia minuta przed celem, ale nie w pauzie', () => {
		expect(odczyt('przerwa', 5, 4 * min - 1, false).faza).toBe('trwa');
		expect(odczyt('przerwa', 5, 4 * min, false).faza).toBe('ostatniaMinuta');
		expect(odczyt('przerwa', 5, 4 * min + 30 * s, true).faza).toBe('trwa');
	});

	it('po celu licznik leci dalej: przekroczony, nadwyżka „+M:SS”, pierścień pełny', () => {
		const po = odczyt('praca', 20, 21 * min + 30 * s, false);
		expect(po).toMatchObject({ uplynelo: 21 * min + 30 * s, zostalo: 0, nadwyzka: 90 * s, pierscien: 1, faza: 'przekroczony' });
		expect(dopisek(po.nadwyzka)).toBe('+1:30');
		expect(odczyt('praca', 20, 20 * min, false).faza).toBe('przekroczony');
		expect(odczyt('praca', 20, 20 * min, true).faza).toBe('przekroczony');
	});

	it('Freestyle: bez celu, przypomnienie po 25 min pracy albo 10 min przerwy, bez czerwieni i ostatniej minuty', () => {
		expect(progMs('praca', 0)).toBe(25 * min);
		expect(progMs('przerwa', 0)).toBe(10 * min);
		expect(odczyt('praca', 0, 24 * min + 30 * s, false)).toMatchObject({ freestyle: true, faza: 'trwa', pierscien: 0.98 });
		expect(odczyt('praca', 0, 25 * min, false)).toMatchObject({ faza: 'przypomniany', nadwyzka: 0, pierscien: 1 });
		expect(odczyt('przerwa', 0, 40 * min, false)).toMatchObject({ faza: 'przypomniany', nadwyzka: 0, pierscien: 1 });
		expect(odczyt('przerwa', 0, 5 * min, false).pierscien).toBe(0.5);
	});
});
