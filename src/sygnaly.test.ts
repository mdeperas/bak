import { describe, expect, it } from 'vitest';
import { pustyStan, widokDnia, wstrzymaj, wznow, zacznij, zatrzymaj } from './bak';
import { chwila, ostatniaMinuta, sygnalKonca, tykniecie } from './sygnaly';

const s = 1000;
const min = 60 * s;
const o = (godzina: number, minuta = 0) => new Date(2026, 10, 30, godzina, minuta).getTime();

describe('sygnały etapu', () => {
	it('tyka 3-2-1 przy świeżym przejściu progu, nie na zero i nie po przerwie w tle', () => {
		const t = (zostalo: number, start = 1) => ({ start, zostalo });
		expect(tykniecie(t(3200), t(2950))).toBe(true);
		expect(tykniecie(t(2950), t(2700))).toBe(false);
		expect(tykniecie(t(2100), t(1900))).toBe(true);
		expect(tykniecie(t(1100), t(900))).toBe(true);
		expect(tykniecie(t(1100), t(0))).toBe(false);
		expect(tykniecie(t(3200, 1), t(2950, 2))).toBe(false);
		expect(tykniecie(t(60_000), t(500))).toBe(false);
		expect(tykniecie(undefined, t(2950))).toBe(false);
	});

	it('chwila liczy, ile zostało do końca etapu, z pauzą', () => {
		const praca = wstrzymaj(zacznij(pustyStan(), 'praca', 20, o(8)), o(8, 5));
		expect(chwila(praca, o(9))).toEqual({ start: o(8), zostalo: 15 * min });
		expect(chwila(pustyStan(), o(9))).toBeUndefined();
		expect(chwila(zacznij(pustyStan(), 'praca', 0, o(8)), o(8, 25) - 2 * s)).toBeUndefined();
	});

	it('ostatnia minuta od 60 s do końca, nie w pauzie i nie po czasie', () => {
		const praca = zacznij(pustyStan(), 'praca', 20, o(8));
		expect(ostatniaMinuta(widokDnia(praca, o(8, 19) - 1).etap)).toBe(false);
		expect(ostatniaMinuta(widokDnia(praca, o(8, 19)).etap)).toBe(true);
		expect(ostatniaMinuta(widokDnia(praca, o(8, 20)).etap)).toBe(false);
		expect(ostatniaMinuta(widokDnia(wstrzymaj(praca, o(8, 19) + 10 * s), o(8, 19) + 20 * s).etap)).toBe(false);
		expect(ostatniaMinuta(undefined)).toBe(false);
		expect(ostatniaMinuta(widokDnia(zacznij(pustyStan(), 'praca', 0, o(8)), o(8, 24) + 30 * s).etap)).toBe(false);
	});

	it('koniec etapu z celem gra rodzaj etapu, Freestyle cichy ton przypomnienia', () => {
		expect(sygnalKonca(zacznij(pustyStan(), 'praca', 20, o(8)).etap!)).toBe('praca');
		expect(sygnalKonca(zacznij(pustyStan(), 'przerwa', 0, o(8)).etap!)).toBe('przypomnienie');
	});
});
