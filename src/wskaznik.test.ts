import { describe, expect, it } from 'vitest';
import { ulamekPierscienia } from './wskaznik';

describe('wskaźnik etapu', () => {
	it('pierścień etapu ubywa z czasem i stoi pusty po czasie', () => {
		expect(ulamekPierscienia(0, 100)).toBe(1);
		expect(ulamekPierscienia(25, 100)).toBe(0.75);
		expect(ulamekPierscienia(150, 100)).toBe(0);
	});
});
