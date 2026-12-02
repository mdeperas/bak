import { describe, expect, it } from 'vitest';
import { dekodujUstawienia, dekodujZagrane, DOMYSLNE_USTAWIENIA, doZagrania, komunikatPrzypomnienia, nastepnyTrening, ocenaDnia, OPIS_OCENY, poDomknieciu, przypomnieniaDnia, biezacyKrokRytualu, treningDnia, wOknieRuchu } from './dzien';

const o = (dzien: number, godzina: number, minuta = 0, sekunda = 0) => new Date(2026, 11, dzien, godzina, minuta, sekunda).getTime();
const u = DOMYSLNE_USTAWIENIA;

describe('ustawienia dnia', () => {
	it('domyślne: okno 13:00–14:00, wt i pt siłowe, śr i czw bieg, domknięcie 16:30, przygotowanie 20:30', () => {
		expect(u.oknoRuchu).toEqual({ od: '13:00', do: '14:00' });
		expect([o(1, 12), o(2, 12), o(3, 12), o(4, 12), o(5, 12), o(6, 12), o(7, 12)].map((t) => treningDnia(t, u, undefined))).toEqual(['silowe', 'bieg', 'bieg', 'silowe', 'brak', 'brak', 'brak']);
		expect([u.domkniecie, u.przygotowanie]).toEqual(['16:30', '20:30']);
		expect(u.rytual.map((k) => k.godzina)).toEqual(['12:40', '12:50', '13:00', '13:25', '13:50', '14:00']);
	});

	it('zapis: poprawne pola zostają, złe wracają do domyślnych', () => {
		const zapis = JSON.stringify({ oknoRuchu: { od: '12:30', do: '25:00' }, treningi: ['bieg'], domkniecie: '17:00', rytual: [{ godzina: '9:00', tekst: 'x', sygnal: true }] });
		const w = dekodujUstawienia(zapis);
		expect(w.oknoRuchu).toEqual({ od: '12:30', do: '14:00' });
		expect(w.treningi).toEqual(u.treningi);
		expect(w.rytual).toEqual(u.rytual);
		expect(w.domkniecie).toBe('17:00');
		expect(dekodujUstawienia('{')).toEqual(u);
		expect(dekodujUstawienia(null)).toEqual(u);
	});

	it('„trening dziś” zamienia rodzaj tylko na dziś; przełącznik bieg → siłowe → brak → bieg', () => {
		expect(treningDnia(o(3, 12), u, 'silowe')).toBe('silowe');
		expect(treningDnia(o(2, 12), u, 'silowe', 1)).toBe('bieg');
		expect([nastepnyTrening('bieg'), nastepnyTrening('silowe'), nastepnyTrening('brak')]).toEqual(['silowe', 'brak', 'bieg']);
	});
});

describe('przypomnienia', () => {
	it('dzień treningowy: rytuał, domknięcie i przygotowanie, gdy jutro trening; dzień bez treningu: samo domknięcie', () => {
		expect(przypomnieniaDnia(o(1, 8), u, undefined).map((p) => p.id)).toEqual(['rytual-0', 'rytual-1', 'rytual-2', 'rytual-3', 'rytual-4', 'rytual-5', 'domkniecie', 'przygotowanie']);
		expect(przypomnieniaDnia(o(5, 8), u, undefined).map((p) => p.id)).toEqual(['domkniecie']);
		expect(przypomnieniaDnia(o(7, 8), u, undefined).map((p) => p.id)).toEqual(['domkniecie', 'przygotowanie']);
		expect(przypomnieniaDnia(o(1, 8), u, 'brak').map((p) => p.id)).toEqual(['domkniecie', 'przygotowanie']);
	});

	it('każde raz: w ciągu minuty z dźwiękiem, później cicho; zagrane z innego dnia się nie liczą', () => {
		const lista = przypomnieniaDnia(o(1, 8), u, undefined);
		expect(doZagrania(lista, o(1, 12, 39), { dzien: 'x', id: [] })).toBeUndefined();
		expect(doZagrania(lista, o(1, 12, 40, 30), { dzien: 'x', id: [] })).toMatchObject({ przypomnienie: { id: 'rytual-0' }, glosno: true });
		expect(doZagrania(lista, o(1, 12, 45), { dzien: 'x', id: [] })).toMatchObject({ glosno: false });
		expect(doZagrania(lista, o(1, 12, 45), { dzien: 'x', id: ['rytual-0'] })).toBeUndefined();
		expect(doZagrania(lista, o(1, 14, 0), { dzien: 'x', id: ['rytual-0', 'rytual-1', 'rytual-2', 'rytual-3', 'rytual-4'] })).toMatchObject({ przypomnienie: { id: 'rytual-5' }, glosno: false });
		expect(dekodujZagrane('{"dzien":"2026-12-01","id":["a"]}', '2026-12-02')).toEqual({ dzien: '2026-12-02', id: [] });
		expect(dekodujZagrane('{"dzien":"2026-12-02","id":["a"]}', '2026-12-02')).toEqual({ dzien: '2026-12-02', id: ['a'] });
	});

	it('komunikat 10 min po kroku, przygotowanie 30 min; karta rytuału pokazuje pierwszy nieodhaczony krok, który już nadszedł', () => {
		const lista = przypomnieniaDnia(o(1, 8), u, undefined);
		expect(komunikatPrzypomnienia(lista, o(1, 12, 52))).toMatch(/^Przejście/);
		expect(komunikatPrzypomnienia(lista, o(1, 13, 40))).toBeUndefined();
		expect(komunikatPrzypomnienia(lista, o(1, 20, 55))).toMatch(/^Jutro trening/);
		expect(biezacyKrokRytualu(lista, o(1, 12, 39), [])).toBeUndefined();
		expect(biezacyKrokRytualu(lista, o(1, 12, 52), [])).toMatchObject({ przypomnienie: { id: 'rytual-0' }, numer: 1, z: 6 });
		expect(biezacyKrokRytualu(lista, o(1, 12, 52), ['rytual-0'])).toMatchObject({ przypomnienie: { id: 'rytual-1' }, numer: 2 });
		expect(biezacyKrokRytualu(lista, o(1, 12, 52), ['rytual-0', 'rytual-1'])).toBeUndefined();
		expect([o(1, 12, 59), o(1, 13), o(1, 14)].map((t) => wOknieRuchu(t, u))).toEqual([false, true, false]);
		expect([poDomknieciu(o(1, 16, 29), u), poDomknieciu(o(1, 16, 30), u)]).toEqual([false, true]);
	});
});

describe('ocena dnia', () => {
	it('0 → przestrzelony cel, 1 → minimum, 2–3 → dobry, 4+ → ekstra', () => {
		expect([0, 1, 2, 3, 4].map(ocenaDnia)).toEqual(['brak', 'minimum', 'dobry', 'dobry', 'ekstra']);
		expect(OPIS_OCENY.brak).toBe('Cel był przestrzelony — jutro mniejszy krok');
		expect(OPIS_OCENY.minimum).toMatch(/^Dzień zaliczony/);
	});
});
