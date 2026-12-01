import { describe, expect, it } from 'vitest';
import { limitPrzerw, tonPrzerw } from './przerwy';

const min = 60_000;

describe('limit przerw dnia 1:30–2:10', () => {
	it('poniżej 1:30 sam zakres, od 1:30 do 2:10 z ✓, powyżej nadwyżka', () => {
		expect(limitPrzerw(42 * min)).toEqual({ stan: 'ponizej', zakres: '1:30–2:10', znak: '' });
		expect(limitPrzerw(90 * min - 1)).toMatchObject({ stan: 'ponizej' });
		expect(limitPrzerw(90 * min)).toEqual({ stan: 'wZakresie', zakres: '1:30–2:10', znak: '✓' });
		expect(limitPrzerw(130 * min)).toMatchObject({ stan: 'wZakresie' });
		expect(limitPrzerw(135 * min + 7_000)).toEqual({ stan: 'powyzej', zakres: '1:30–2:10', znak: '+5:07' });
	});

	it('ton raz dziennie w chwili przekroczenia w trakcie przerwy; poza przerwą tylko zapamiętuje', () => {
		expect(tonPrzerw(130 * min, true, '2026-12-01', null)).toBeUndefined();
		expect(tonPrzerw(130 * min + 1_000, true, '2026-12-01', null)).toBe('zagraj');
		expect(tonPrzerw(130 * min + 1_000, true, '2026-12-01', '2026-11-30')).toBe('zagraj');
		expect(tonPrzerw(140 * min, true, '2026-12-01', '2026-12-01')).toBeUndefined();
		expect(tonPrzerw(140 * min, false, '2026-12-01', null)).toBe('zapamietaj');
	});
});
