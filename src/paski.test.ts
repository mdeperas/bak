import { describe, expect, it } from 'vitest';
import { dolej, pustyStan, widokDnia, zacznij, zatrzymaj } from './bak';
import { paski } from './paski';

const min = 60_000;
const o = (godzina: number, minuta = 0) => new Date(2026, 10, 30, godzina, minuta).getTime();

describe('paski baku', () => {
	it('pełny bak to trzy pełne paski 1, 2, 3', () => {
		const p = paski(widokDnia(pustyStan(), o(8)).bloki);
		expect(p.map((x) => [x.podpis, x.zostalo, x.stan, x.extra])).toEqual([
			['1', 1, 'czeka', false],
			['2', 1, 'czeka', false],
			['3', 1, 'czeka', false]
		]);
		expect(p[0].etykieta).toBe('Blok 1: czeka');
	});

	it('praca zjada pasek swojego bloku płynnie, kolejne zostają pełne', () => {
		const s = zacznij(pustyStan(), 'praca', 30, o(8));
		const p = paski(widokDnia(s, o(8, 45) + 30_000).bloki);
		expect(p[0].zostalo).toBeCloseTo(1 - 45.5 / 90, 6);
		expect(p[0]).toMatchObject({ stan: 'trwa', etykieta: 'Blok 1: w toku' });
		expect(p.slice(1).map((x) => x.zostalo)).toEqual([1, 1]);
		const poBloku = paski(widokDnia(s, o(9, 40)).bloki);
		expect(poBloku.map((x) => x.stan)).toEqual(['zrobiony', 'trwa', 'czeka']);
		expect(poBloku[0].zostalo).toBe(0);
		expect(poBloku[1].zostalo).toBeCloseTo(80 / 90, 6);
	});

	it('extra blok dochodzi jako kolejny pasek „extra”, po Stop niepełny blok jest zaczęty', () => {
		const s = zatrzymaj(zacznij(dolej(pustyStan(), o(8)), 'praca', 30, o(8)), o(8) + 280 * min);
		const p = paski(widokDnia(s, o(13)).bloki);
		expect(p.map((x) => x.podpis)).toEqual(['1', '2', '3', 'extra']);
		expect(p[3]).toMatchObject({ extra: true, stan: 'zaczety', etykieta: 'Extra blok 4: zaczęty' });
		expect(p[3].zostalo).toBeCloseTo(80 / 90, 6);
	});
});
