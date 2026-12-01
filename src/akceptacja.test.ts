import { describe, expect, it } from 'vitest';
import { dekodujAkceptacje, moznaZaakceptowac, zaakceptowany } from './akceptacja';

const etap = { start: 1_764_486_000_000 };

describe('akceptacja czasu po celu', () => {
	it('odczyt zapisu: start etapu jako liczba, brak albo śmieci = brak akceptacji', () => {
		expect(dekodujAkceptacje(String(etap.start))).toBe(etap.start);
		expect(dekodujAkceptacje(null)).toBeUndefined();
		expect(dekodujAkceptacje('')).toBeUndefined();
		expect(dekodujAkceptacje('abc')).toBeUndefined();
		expect(dekodujAkceptacje('Infinity')).toBeUndefined();
	});

	it('akceptacja dotyczy tylko etapu o tym samym starcie', () => {
		expect(zaakceptowany(etap, etap.start)).toBe(true);
		expect(zaakceptowany({ start: etap.start + 1 }, etap.start)).toBe(false);
		expect(zaakceptowany(undefined, etap.start)).toBe(false);
		expect(zaakceptowany(etap, undefined)).toBe(false);
	});

	it('zaakceptować można tylko etap po celu, nie w pauzie i nie drugi raz', () => {
		expect(moznaZaakceptowac(etap, 'przekroczony', false, undefined)).toBe(true);
		expect(moznaZaakceptowac(etap, 'przekroczony', false, etap.start - 60_000)).toBe(true);
		expect(moznaZaakceptowac(etap, 'przekroczony', false, etap.start)).toBe(false);
		expect(moznaZaakceptowac(etap, 'przekroczony', true, undefined)).toBe(false);
		expect(moznaZaakceptowac(etap, 'trwa', false, undefined)).toBe(false);
		expect(moznaZaakceptowac(etap, 'przypomniany', false, undefined)).toBe(false);
		expect(moznaZaakceptowac(undefined, undefined, false, undefined)).toBe(false);
	});
});
