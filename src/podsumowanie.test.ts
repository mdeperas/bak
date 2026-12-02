import { describe, expect, it } from 'vitest';
import { podsumowanie, PUSTY_DZIEN, tekstPodsumowania, type DaneDnia } from './podsumowanie';

const min = 60_000;
const zero: DaneDnia = { kroki: 0, glebokaMs: 0, plytkaMs: 0, przerwyMs: 0, ruch: 0, maloPrzerw: false };

describe('podsumowanie dnia w jednej linii', () => {
	it('pusty dzień: jedno zdanie zamiast zer', () => {
		expect(podsumowanie(zero)).toEqual([]);
		expect(tekstPodsumowania({ ...zero, glebokaMs: 59_000 })).toBe(PUSTY_DZIEN);
	});

	it('tylko niezerowe pozycje, w stałej kolejności, rozdzielone kropką', () => {
		expect(tekstPodsumowania({ kroki: 2, glebokaMs: 80 * min, plytkaMs: 0, przerwyMs: 15 * min, ruch: 1, maloPrzerw: false })).toBe('✓ 2 · głęboka 1:20 · odpocz. 0:15 · ruch 1×');
		expect(tekstPodsumowania({ ...zero, plytkaMs: 30 * min })).toBe('płytka 0:30');
		expect(podsumowanie({ ...zero, kroki: 1, glebokaMs: 5 * min }).map((p) => p.klucz)).toEqual(['kroki', 'gleboka']);
	});

	it('mało przerw widać także bez minut odpoczynku', () => {
		expect(tekstPodsumowania({ ...zero, glebokaMs: 70 * min, maloPrzerw: true })).toBe('głęboka 1:10 · odpocz. (mało)');
		expect(tekstPodsumowania({ ...zero, glebokaMs: 70 * min, przerwyMs: 5 * min, maloPrzerw: true })).toBe('głęboka 1:10 · odpocz. 0:05 (mało)');
	});
});
