import { describe, expect, it } from 'vitest';
import { pustyStan, widokDnia, wstrzymaj, wznow, zacznij, zatrzymaj } from './bak';
import { chwila, ostatniaMinuta, ostrzezenie, ostrzezony, sygnalKonca, tykniecie } from './sygnaly';

const s = 1000;
const min = 60 * s;
const o = (godzina: number, minuta = 0) => new Date(2026, 10, 30, godzina, minuta).getTime();

describe('sygnały etapu', () => {
	it('5 min przed końcem bloku 90 min: dźwięk raz, przy spóźnieniu tylko cicho', () => {
		const praca = zacznij(pustyStan(), 'praca', 0, o(8));
		expect(ostrzezenie(praca, o(9, 25) - 1)).toBeUndefined();
		expect(ostrzezenie(praca, o(9, 25))).toBe('zagraj');
		expect(ostrzezenie(praca, o(9, 25) + 2 * s)).toBe('zagraj');
		expect(ostrzezenie(praca, o(9, 25) + 3 * s)).toBe('cicho');
		expect(ostrzezenie(praca, o(9, 29))).toBe('cicho');
		expect(ostrzezenie(ostrzezony(praca), o(9, 25))).toBeUndefined();
		expect(widokDnia(praca, o(9, 26)).komunikat).toBe('Zostało 5 min');
		expect(widokDnia(praca, o(9, 24)).komunikat).toBeUndefined();
		expect(widokDnia(praca, o(9, 30)).komunikat).toBe('Blok zrobiony. Czas na dużą przerwę');
	});

	it('koniec etapu z celem nie ostrzega, liczy się koniec bloku', () => {
		const praca = zacznij(pustyStan(), 'praca', 20, o(8));
		expect(ostrzezenie(praca, o(8, 15))).toBeUndefined();
		expect(widokDnia(praca, o(8, 16)).komunikat).toBeUndefined();
		const dalej = zacznij(zacznij(zacznij(pustyStan(), 'praca', 30, o(8)), 'praca', 30, o(8, 30)), 'praca', 30, o(9));
		expect(ostrzezenie(dalej, o(9, 25))).toBe('zagraj');
	});

	it('flaga ze starej wersji się uzbraja; długi etap po końcu bloku nie ostrzega drugi raz, następny blok ostrzega przy swojej pojemności', () => {
		let praca = ostrzezony(zacznij(pustyStan(), 'praca', 0, o(8)));
		expect(ostrzezenie(praca, o(8, 10))).toBe('uzbroj');
		praca = ostrzezony(praca, false);
		expect(ostrzezenie(praca, o(8, 10))).toBeUndefined();
		praca = ostrzezony(praca);
		expect(ostrzezenie(praca, o(9, 31))).toBeUndefined();
		expect(ostrzezenie(praca, o(10, 55))).toBeUndefined();
		const nastepny = zacznij(zatrzymaj(praca, o(9, 40)), 'praca', 0, o(10));
		expect(ostrzezenie(nastepny, o(11, 19) + 59 * s)).toBeUndefined();
		expect(ostrzezenie(nastepny, o(11, 20))).toBe('zagraj');
		expect(widokDnia(nastepny, o(11, 21)).komunikat).toBe('Zostało 5 min');
	});

	it('„Blok zrobiony” ma pierwszeństwo przed „Zostało 5 min”', () => {
		let praca = zacznij(pustyStan(), 'praca', 30, o(8));
		praca = zacznij(praca, 'praca', 30, o(8, 30));
		praca = zacznij(praca, 'praca', 30, o(9));
		expect(widokDnia(praca, o(9, 26)).komunikat).toBe('Zostało 5 min');
		praca = zacznij(pustyStan(), 'praca', 30, o(7, 2));
		praca = zatrzymaj(praca, o(8, 30));
		praca = zacznij(praca, 'praca', 30, o(9));
		expect(widokDnia(praca, o(9, 26)).komunikat).toBe('Blok zrobiony. Czas na dużą przerwę');
	});

	it('przerwa nie ostrzega przed końcem bloku', () => {
		const przerwa = zacznij(zatrzymaj(zacznij(pustyStan(), 'praca', 0, o(8)), o(9, 27)), 'przerwa', 10, o(9, 27));
		expect(ostrzezenie(przerwa, o(9, 28))).toBeUndefined();
		expect(widokDnia(przerwa, o(9, 28)).komunikat).toBeUndefined();
	});

	it('pauza przesuwa moment ostrzeżenia', () => {
		let praca = zacznij(pustyStan(), 'praca', 0, o(8));
		praca = wznow(wstrzymaj(praca, o(9)), o(9, 30));
		expect(ostrzezenie(praca, o(9, 54))).toBeUndefined();
		expect(ostrzezenie(praca, o(9, 55))).toBe('zagraj');
	});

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
