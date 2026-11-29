import { describe, expect, it } from 'vitest';
import { katWskazowki, odcinekLuku, ulamekPierscienia, wygladBaku } from './wskaznik';

describe('wskaźnik baku', () => {
	it('wskazówka od lewego dołu (pusty) przez górę do prawego dołu (pełny)', () => {
		expect(katWskazowki(0)).toBe(-30);
		expect(katWskazowki(0.5)).toBe(90);
		expect(katWskazowki(1)).toBe(210);
		expect(katWskazowki(2)).toBe(210);
	});

	it('odcinek łuku jako dasharray na pathLength 1', () => {
		expect(odcinekLuku(0, 0.25)).toEqual({ dasharray: '0.25 2', dashoffset: -0, widoczny: true });
		expect(odcinekLuku(0.8, 0.5).dashoffset).toBe(-0.8);
		expect(odcinekLuku(0.8, 0.5).dasharray).toMatch(/^0\.19999/);
		expect(odcinekLuku(0.3, 0).widoczny).toBe(false);
	});

	it('rezerwa leży na dnie baku, plan nad nią, podziałki co blok', () => {
		const w = wygladBaku(360, 90, 270, 90);
		expect(w.rezerwa).toMatchObject({ dasharray: '0.25 2', widoczny: true });
		expect(w.plan).toMatchObject({ dasharray: '0.75 2', dashoffset: -0.25 });
		expect(w.kat).toBe(210);
		expect(w.podzialki).toEqual([30, 90, 150]);
		expect(wygladBaku(270, 0, 0, 90).kat).toBe(-30);
	});

	it('pierścień etapu ubywa z czasem i stoi pusty po czasie', () => {
		expect(ulamekPierscienia(0, 100)).toBe(1);
		expect(ulamekPierscienia(25, 100)).toBe(0.75);
		expect(ulamekPierscienia(150, 100)).toBe(0);
	});
});
