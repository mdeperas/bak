import { describe, expect, it } from 'vitest';
import { wybierzAktywnosc, ustawOknoRuchu, ustawTreningDzis, zacznij, zatrzymaj, zmienDlugoscPrzerwy, type Stan } from './bak';
import { dekodujUstawienia, dekodujZagrane, DOMYSLNE_USTAWIENIA, doZagrania, kafelkiWidoczne, komunikatPrzypomnienia, nastepnyTrening, poDomknieciu, przypomnieniaDnia, biezacyKrokRytualu, treningDnia, wOknieRuchu } from './dzien';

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
		expect(biezacyKrokRytualu(lista, o(1, 12, 39), [], u)).toBeUndefined();
		expect(biezacyKrokRytualu(lista, o(1, 12, 52), [], u)).toMatchObject({ przypomnienie: { id: 'rytual-0' }, numer: 1, z: 6 });
		expect(biezacyKrokRytualu(lista, o(1, 12, 52), ['rytual-0'], u)).toMatchObject({ przypomnienie: { id: 'rytual-1' }, numer: 2 });
		expect(biezacyKrokRytualu(lista, o(1, 12, 52), ['rytual-0', 'rytual-1'], u)).toBeUndefined();
		expect([o(1, 12, 59), o(1, 13), o(1, 14)].map((t) => wOknieRuchu(t, u))).toEqual([false, true, false]);
		expect([poDomknieciu(o(1, 16, 29), u), poDomknieciu(o(1, 16, 30), u)]).toEqual([false, true]);
	});

	it('karta rytuału znika 15 min po końcu okna, także z nieodhaczonym krokiem', () => {
		const krok = (minuta: number) => biezacyKrokRytualu(przypomnieniaDnia(o(1, 8), u, undefined), o(1, 14, minuta, 59), [], u)?.przypomnienie.id;
		expect([krok(13), krok(14), krok(15), krok(35)]).toEqual(['rytual-0', 'rytual-0', undefined, undefined]);
	});

	it('krok tuż po końcu okna też żyje 15 min od swojej godziny', () => {
		const wlasne = { ...u, rytual: [{ godzina: '14:10', tekst: 'a', sygnal: true }] };
		const krok = (minuta: number) => biezacyKrokRytualu(przypomnieniaDnia(o(1, 8), wlasne, undefined), o(1, 14, minuta), [], wlasne)?.numer;
		expect([krok(9), krok(10), krok(24), krok(25)]).toEqual([undefined, 1, 1, undefined]);
	});

	it('własne okno i krok po nim: wcześniejsze kroki znikają 15 min po oknie, późniejszy żyje 15 min od swojej godziny', () => {
		const wlasne = { ...u, oknoRuchu: { od: '17:00', do: '18:00' }, rytual: [{ godzina: '16:40', tekst: 'a', sygnal: true }, { godzina: '19:00', tekst: 'b', sygnal: true }] };
		const krok = (h: number, m: number) => biezacyKrokRytualu(przypomnieniaDnia(o(1, 8), wlasne, undefined), o(1, h, m), [], wlasne)?.numer;
		expect([krok(16, 39), krok(16, 40), krok(18, 14), krok(18, 15), krok(18, 59), krok(19, 0), krok(19, 14), krok(19, 15)]).toEqual([undefined, 1, 1, undefined, undefined, 2, 2, undefined]);
	});
});

describe('kafelki przerwy w oknie ruchu', () => {
	const pusty: Stan = { wersja: 2, dni: {} };
	const przerwa = (start: number) => zacznij(pusty, 'przerwa', 0, start);

	it('czekają na wersję treningu tylko w oknie; po wyborze są, także w następnej przerwie', () => {
		const stan = przerwa(o(1, 12, 50));
		expect([o(1, 12, 59), o(1, 13), o(1, 13, 59), o(1, 14)].map((t) => kafelkiWidoczne(stan, t, u))).toEqual([true, false, false, true]);
		const poWyborze = ustawOknoRuchu(stan, 'pol', o(1, 13, 5));
		expect(kafelkiWidoczne(poWyborze, o(1, 13, 5), u)).toBe(true);
		expect(kafelkiWidoczne(ustawOknoRuchu(poWyborze, undefined, o(1, 13, 6)), o(1, 13, 6), u)).toBe(false);
		const bezEtapu = zatrzymaj(poWyborze, o(1, 13, 10));
		expect(kafelkiWidoczne(bezEtapu, o(1, 13, 10), u)).toBe(false);
		expect(kafelkiWidoczne(zacznij(bezEtapu, 'przerwa', 10, o(1, 13, 20)), o(1, 13, 20), u)).toBe(true);
	});

	it('kafelek wybrany przed oknem trzyma je na ekranie, także po zmianie długości; odznaczony wraca do wyboru wersji', () => {
		const stan = wybierzAktywnosc(przerwa(o(1, 12, 50)), 'zmywarka');
		expect(kafelkiWidoczne(stan, o(1, 13, 5), u)).toBe(true);
		expect(kafelkiWidoczne(wybierzAktywnosc(stan, 'zmywarka'), o(1, 13, 5), u)).toBe(false);
		expect(kafelkiWidoczne(zmienDlugoscPrzerwy(stan, 15, o(1, 13, 5)), o(1, 13, 6), u)).toBe(true);
	});

	it('dzień bez treningu, także z „Trening dziś”: kafelki od razu', () => {
		expect(kafelkiWidoczne(przerwa(o(5, 13, 5)), o(5, 13, 5), u)).toBe(true);
		expect(kafelkiWidoczne(ustawTreningDzis(przerwa(o(1, 13, 5)), 'brak', o(1, 13, 5)), o(1, 13, 5), u)).toBe(true);
	});
});
