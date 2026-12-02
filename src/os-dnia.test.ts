import { describe, expect, it } from 'vitest';
import { pustyStan, zacznij, zatrzymaj, ustawTreningDzis } from './bak';
import { DOMYSLNE_USTAWIENIA } from './dzien';
import { osDnia } from './os-dnia';

const o = (godzina: number, minuta = 0, dzien = 1) => new Date(2026, 11, dzien, godzina, minuta).getTime();
const u = DOMYSLNE_USTAWIENIA;
const DLUGOSC = 470;

describe('oś dnia', () => {
	it('od 8:40 do 16:30, z kotwicą ruchu o 13:00 w dniu treningu i domknięcia o 16:30', () => {
		const os = osDnia(pustyStan(), o(8), u);
		expect(os).toMatchObject({ od: '8:40', do: '16:30', segmenty: [] });
		expect(os.teraz).toBeUndefined();
		expect(os.kotwice).toEqual([
			{ rodzaj: 'ruch', pozycja: 260 / DLUGOSC, godzina: '13:00' },
			{ rodzaj: 'domkniecie', pozycja: 1, godzina: '16:30' }
		]);
	});

	it('bez treningu dziś tylko kotwica domknięcia', () => {
		const s = ustawTreningDzis(pustyStan(), 'brak', o(9));
		expect(osDnia(s, o(9), u).kotwice.map((k) => k.rodzaj)).toEqual(['domkniecie']);
		expect(osDnia(pustyStan(), o(9, 0, 6), u).kotwice.map((k) => k.rodzaj)).toEqual(['domkniecie']);
	});

	it('odcinki w proporcji do godzin, trwający oznaczony, znacznik teraz', () => {
		let s = zacznij(pustyStan(), 'praca', 0, o(9, 10));
		s = zacznij(s, 'przerwa', 5, o(10, 10));
		const os = osDnia(s, o(10, 15), u);
		expect(os.segmenty).toHaveLength(2);
		expect(os.segmenty[0]).toMatchObject({ rodzaj: 'praca', trwa: false });
		expect(os.segmenty[0].od).toBeCloseTo(30 / DLUGOSC);
		expect(os.segmenty[0].szerokosc).toBeCloseTo(60 / DLUGOSC);
		expect(os.segmenty[1]).toMatchObject({ rodzaj: 'przerwa', trwa: true });
		expect(os.teraz).toBeCloseTo(95 / DLUGOSC);
		expect(osDnia(zatrzymaj(s, o(10, 15)), o(10, 20), u).segmenty.every((x) => !x.trwa)).toBe(true);
	});

	it('praca przed 8:40 albo po 16:30 rozciąga oś', () => {
		const s = zatrzymaj(zacznij(pustyStan(), 'praca', 0, o(8)), o(8, 30));
		expect(osDnia(s, o(9), u)).toMatchObject({ od: '8:00', do: '16:30' });
		const pozno = zacznij(pustyStan(), 'praca', 0, o(16));
		const os = osDnia(pozno, o(17), u);
		expect(os).toMatchObject({ od: '8:40', do: '17:00', teraz: 1 });
		expect(os.kotwice.at(-1)!.pozycja).toBeLessThan(1);
	});
});
