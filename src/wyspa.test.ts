import { describe, expect, it } from 'vitest';
import { kluczDnia, pustyStan, zamknijKrok, zmienKrok, wstrzymaj, wznow, zacznij, zatrzymaj, type Stan } from './bak';
import { wyspa } from './wyspa';

const min = 60_000;
const o = (godzina: number, minuta = 0) => new Date(2026, 11, 1, godzina, minuta).getTime();

describe('wyspa dla Live Activity', () => {
	it('bez etapu: etap null, blok 1 pusty, cel dnia 4:30', () => {
		expect(wyspa(pustyStan(), undefined, o(8))).toEqual({
			wersja: 1,
			teraz: o(8),
			etap: null,
			blok: { numer: 1, pojemnoscMs: 90 * min, pracaMs: 0, trwa: false },
			dzien: { pracaMs: 0, celMs: 270 * min, domknieteKroki: 0 },
			krok: null
		});
	});

	it('praca w toku: start, cel w minutach, praca w bloku i dniu rosną', () => {
		const w = wyspa(zacznij(pustyStan(), 'praca', 25, o(8)), undefined, o(8, 10));
		expect(w.etap).toEqual({ rodzaj: 'praca', odmiana: 'praca', start: o(8), startLicznika: o(8), celMin: 25, pauzaOd: null, przekroczony: false, zaakceptowany: false });
		expect(w.blok).toEqual({ numer: 1, pojemnoscMs: 90 * min, pracaMs: 10 * min, trwa: true });
		expect(w.dzien.pracaMs).toBe(10 * min);
	});

	it('nadwyżka bloku 1 zostaje w nim, blok 2 ma pełne 90 min jak w podzialDnia', () => {
		const s = zacznij(zatrzymaj(zacznij(pustyStan(), 'praca', 30, o(8)), o(9, 40)), 'praca', 30, o(10));
		const w = wyspa(s, undefined, o(10, 47));
		expect(w.blok).toEqual({ numer: 2, pojemnoscMs: 90 * min, pracaMs: 47 * min, trwa: true });
		expect(w.dzien).toEqual({ pracaMs: 147 * min, celMs: 270 * min, domknieteKroki: 0 });
	});

	it('pauza: pauzaOd, licznik przesunięty o wstrzymane, blok nie trwa', () => {
		let s: Stan = wstrzymaj(zacznij(pustyStan(), 'praca', 20, o(8)), o(8, 5));
		s = wstrzymaj(wznow(s, o(8, 15)), o(8, 20));
		const w = wyspa(s, undefined, o(8, 30));
		expect(w.etap).toMatchObject({ start: o(8), startLicznika: o(8, 10), pauzaOd: o(8, 20), przekroczony: false });
		expect(w.blok).toMatchObject({ pracaMs: 10 * min, trwa: false });
	});

	it('po celu przekroczony, akceptacja tylko dla tego samego startu', () => {
		const s = zacznij(pustyStan(), 'przerwa', 5, o(8));
		expect(wyspa(s, undefined, o(8, 6)).etap).toMatchObject({ rodzaj: 'przerwa', celMin: 5, przekroczony: true, zaakceptowany: false });
		expect(wyspa(s, o(8), o(8, 6)).etap?.zaakceptowany).toBe(true);
		expect(wyspa(s, o(7), o(8, 6)).etap?.zaakceptowany).toBe(false);
	});

	it('Freestyle: cel null i nigdy przekroczony', () => {
		const w = wyspa(zacznij(pustyStan(), 'praca', 0, o(8)), undefined, o(9));
		expect(w.etap).toMatchObject({ celMin: null, przekroczony: false });
	});

	it('extra blok w toku: numer „extra”, cel dnia z rezerwą', () => {
		let s: Stan = { ...pustyStan(), dni: { [kluczDnia(o(7))]: { odcinki: [], dolewki: 1 } } };
		for (const godzina of [8, 10, 12]) s = zatrzymaj(zacznij(s, 'praca', 30, o(godzina)), o(godzina, 30) + 60 * min);
		const w = wyspa(zacznij(s, 'praca', 30, o(14)), undefined, o(14, 10));
		expect(w.blok).toEqual({ numer: 'extra', pojemnoscMs: 90 * min, pracaMs: 10 * min, trwa: true });
		expect(w.dzien.celMs).toBe(360 * min);
	});

	it('praca ponad pojemność w toku: blok 1 dalej trwa z pracą większą niż pojemność', () => {
		const w = wyspa(zacznij(pustyStan(), 'praca', 30, o(8)), undefined, o(9, 40));
		expect(w.blok).toEqual({ numer: 1, pojemnoscMs: 90 * min, pracaMs: 100 * min, trwa: true });
	});

	it('pauza przez północ: pauzaOd to prawdziwy początek pauzy, licznik stoi na tym samym czasie', () => {
		const s = wstrzymaj(zacznij(pustyStan(), 'praca', 30, o(23, 40)), o(23, 50));
		const w = wyspa(s, undefined, o(23, 59) + 30 * min);
		expect(w.etap).toMatchObject({ start: o(23, 40), startLicznika: o(23, 40), pauzaOd: o(23, 50) });
		expect(w.blok).toMatchObject({ numer: 1, pracaMs: 0, trwa: false });
	});

	it('praca przez północ: blok i dzień liczą od północy, start etapu bez zmian', () => {
		const w = wyspa(zacznij(pustyStan(), 'praca', 30, o(23, 50)), undefined, o(23, 59) + 11 * min);
		expect(w.etap).toMatchObject({ start: o(23, 50), startLicznika: o(23, 50), przekroczony: false });
		expect(w.blok.pracaMs).toBe(10 * min);
		expect(w.dzien.pracaMs).toBe(10 * min);
	});

	it('Płytka: rodzaj „praca” dla starej wyspy, odmiana „plytka”', () => {
		expect(wyspa(zacznij(pustyStan(), 'plytka', 0, o(8)), undefined, o(8, 5)).etap).toMatchObject({ rodzaj: 'praca', odmiana: 'plytka', celMin: null });
	});

	it('krok: cel, praca w kroku, faza i domknięte kroki dnia', () => {
		let s = zmienKrok(zacznij(pustyStan(), 'praca', 30, o(8)), { cel: 'PR gotowy' });
		expect(wyspa(s, undefined, o(8, 10)).krok).toEqual({ cel: 'PR gotowy', pracaMs: 10 * min, faza: 'trwa' });
		expect(wyspa(s, undefined, o(9, 16)).krok).toMatchObject({ faza: 'domykanie' });
		s = zamknijKrok(s, o(9, 20), true);
		const w = wyspa(s, undefined, o(9, 25));
		expect(w.dzien.domknieteKroki).toBe(1);
		expect(w.krok).toEqual({ cel: null, pracaMs: 5 * min, faza: 'trwa' });
		expect(wyspa(pustyStan(), undefined, o(8)).krok).toBeNull();
	});

	it('nie zmienia stanu wejściowego', () => {
		const s = zacznij(pustyStan(), 'praca', 30, o(8));
		const kopia = structuredClone(s);
		wyspa(s, undefined, o(23, 59) + 2 * 60 * min);
		expect(s).toEqual(kopia);
	});
});
