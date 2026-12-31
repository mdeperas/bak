import { describe, expect, it } from 'vitest';
import { AKTYWNOSCI, aktywnoscPrzerwy, opisAktywnosci } from './aktywnosci';
import { dekoduj, kluczDnia, odhaczPrzerwe, ustawOknoRuchu, pustyStan, odcinkiDnia, ruchDnia, wybierzAktywnosc, zacznij, zatrzymaj, zmienDlugoscPrzerwy, type Stan } from './bak';
import { odczytaj, zakoduj } from './przenoszenie';
import { pustyDziennik } from './dziennik';
import { opisPozycji, szczegolyBlokow } from './szczegoly';
import { wyspa } from './wyspa';

const min = 60_000;
const o = (godzina: number, minuta = 0) => new Date(2026, 11, 10, godzina, minuta).getTime();
const dzis = (s: Stan) => s.dni[kluczDnia(o(8))];

const ruchDzisiaj = (s: Stan, teraz: number) => ruchDnia(odcinkiDnia(s, kluczDnia(teraz), teraz), s.dni[kluczDnia(teraz)]);

describe('kafelki aktywności przerwy', () => {
	it('dziewięć kafelków z krótkim podpisem; ruch tylko trening siłowy, bieg i spacer z psem', () => {
		expect(AKTYWNOSCI.map((a) => a.id)).toEqual(['toaleta', 'zmywarka', 'pralka', 'mata', 'prysznic', 'silowy', 'bieg', 'pies', 'posilek']);
		expect(AKTYWNOSCI.filter((a) => a.ruch).map((a) => a.id)).toEqual(['silowy', 'bieg', 'pies']);
		expect(new Set(AKTYWNOSCI.map((a) => a.id)).size).toBe(AKTYWNOSCI.length);
	});

	it('wybór zapisuje się przy przerwie, zmiana nadpisuje, ten sam kafelek drugi raz odznacza', () => {
		let s = zacznij(pustyStan(), 'przerwa', 10, o(8));
		s = wybierzAktywnosc(s, 'toaleta');
		expect(dzis(s).aktywnosci).toEqual([{ start: o(8), id: 'toaleta' }]);
		s = wybierzAktywnosc(s, 'zmywarka');
		expect(dzis(s).aktywnosci).toEqual([{ start: o(8), id: 'zmywarka' }]);
		expect(aktywnoscPrzerwy(dzis(s), o(8))?.nazwa).toBe('Zmywarka');
		s = wybierzAktywnosc(s, 'zmywarka');
		expect(dzis(s)).not.toHaveProperty('aktywnosci');
	});

	it('zmiana długości w trakcie przerwy przenosi wybór na dalszy ciąg przerwy', () => {
		let s = zmienDlugoscPrzerwy(wybierzAktywnosc(zacznij(pustyStan(), 'przerwa', 5, o(8)), 'pralka'), 15, o(8, 3));
		expect(s.etap).toMatchObject({ rodzaj: 'przerwa', minuty: 15, start: o(8, 3) });
		expect(aktywnoscPrzerwy(dzis(s), o(8, 3))?.id).toBe('pralka');
		s = zmienDlugoscPrzerwy(wybierzAktywnosc(zacznij(pustyStan(), 'przerwa', 5, o(8)), 'bieg'), 15, o(8, 3));
		expect(ruchDzisiaj(s, o(8, 15))).toEqual({ razy: 1, ms: 15 * min });
		s = zmienDlugoscPrzerwy(zacznij(pustyStan(), 'przerwa', 5, o(8)), 10, o(8, 1));
		expect(dzis(s)).not.toHaveProperty('aktywnosci');
	});

	it('poza przerwą (głęboka, płytka, bez etapu) wybór nic nie zmienia', () => {
		for (const s of [pustyStan(), zacznij(pustyStan(), 'praca', 0, o(8)), zacznij(pustyStan(), 'plytka', 0, o(8))]) expect(wybierzAktywnosc(s, 'toaleta')).toBe(s);
	});

	it('każda przerwa ma własny wybór; po Stop zostaje w historii dnia', () => {
		let s = wybierzAktywnosc(zacznij(pustyStan(), 'przerwa', 5, o(8)), 'pralka');
		s = zacznij(s, 'praca', 0, o(8, 5));
		s = zatrzymaj(wybierzAktywnosc(zacznij(s, 'przerwa', 10, o(8, 50)), 'prysznic'), o(9));
		expect(dzis(s).aktywnosci).toEqual([
			{ start: o(8), id: 'pralka' },
			{ start: o(8, 50), id: 'prysznic' }
		]);
	});

	it('trening siłowy i bieg liczą się jako ruch, raz na przerwę także z odhaczoną propozycją z ruchem', () => {
		let s = wybierzAktywnosc(zacznij(pustyStan(), 'przerwa', 10, o(8)), 'bieg');
		expect(ruchDzisiaj(s, o(8, 5))).toEqual({ razy: 1, ms: 5 * min });
		s = odhaczPrzerwe(s, '10 pompek', true, o(8, 1));
		s = zacznij(s, 'praca', 0, o(8, 10));
		s = wybierzAktywnosc(zacznij(s, 'przerwa', 5, o(9)), 'toaleta');
		expect(ruchDzisiaj(s, o(9, 5))).toEqual({ razy: 1, ms: 10 * min });
	});

	it('spacer z psem liczy „Ruch” tak jak bieg i przechodzi przez zapis', () => {
		const s = wybierzAktywnosc(zacznij(pustyStan(), 'przerwa', 15, o(8)), 'pies');
		expect(ruchDzisiaj(s, o(8, 15))).toEqual({ razy: 1, ms: 15 * min });
		expect(opisAktywnosci(aktywnoscPrzerwy(dekoduj(JSON.stringify(s))!.dni['2026-12-10'], o(8))!)).toBe('🐕 Spacer z psem');
	});

	it('kafelek treningu i wersja treningu w oknie ruchu w tej samej przerwie to jeden „Ruch”; w innych przerwach osobno', () => {
		let s = zacznij(pustyStan(), 'przerwa', 0, o(13));
		s = ustawOknoRuchu(wybierzAktywnosc(s, 'silowy'), 'pelna', o(13, 1));
		expect(ruchDzisiaj(s, o(13, 30)).razy).toBe(1);
		s = ustawOknoRuchu(s, 'pol', o(13, 2));
		expect(ruchDzisiaj(s, o(13, 30)).razy).toBe(1);
		s = ustawOknoRuchu(s, undefined, o(13, 3));
		expect(dzis(s)).not.toHaveProperty('przerwaOknaRuchu');
		expect(ruchDzisiaj(s, o(13, 30)).razy).toBe(1);
		s = wybierzAktywnosc(zacznij(s, 'przerwa', 10, o(16)), 'bieg');
		s = ustawOknoRuchu(zacznij(s, 'przerwa', 0, o(17)), 'awaria', o(17));
		expect(ruchDzisiaj(s, o(17, 5)).razy).toBe(3);
	});

	it('szczegóły bloku dopisują aktywność do przerwy', () => {
		let s = zatrzymaj(zacznij(pustyStan(), 'praca', 30, o(8)), o(8, 30));
		s = zatrzymaj(wybierzAktywnosc(zacznij(s, 'przerwa', 10, o(8, 30)), 'mata'), o(8, 40));
		const przerwa = szczegolyBlokow(s, pustyDziennik(), o(9))[0].pozycje.find((p) => p.rodzaj === 'przerwa')!;
		expect(opisPozycji(przerwa).opis).toBe(`Przerwa 10 min · ${opisAktywnosci(AKTYWNOSCI[3])}`);
	});

	it('zapis: stary dzień bez pola czyta się jak dziś, aktywności przechodzą przez dekoduj i „Przenieś dane”, śmieci odrzuca', () => {
		const stary = JSON.stringify({ wersja: 2, dni: { '2026-12-10': { odcinki: [], dolewki: 0 } } });
		expect(dekoduj(stary)?.dni['2026-12-10']).toEqual({ odcinki: [], dolewki: 0 });
		const s = JSON.stringify(wybierzAktywnosc(zacznij(pustyStan(), 'przerwa', 10, o(8)), 'posilek'));
		expect(dekoduj(s)?.dni['2026-12-10'].aktywnosci).toEqual([{ start: o(8), id: 'posilek' }]);
		const przeniesione = odczytaj(zakoduj({ stan: s }));
		expect(przeniesione.ok && przeniesione.stan.dni['2026-12-10'].aktywnosci).toEqual([{ start: o(8), id: 'posilek' }]);
		expect(dekoduj(JSON.stringify({ wersja: 2, dni: { '2026-12-10': { odcinki: [], dolewki: 0, aktywnosci: [{ start: 'x', id: 1 }] } } }))).toBeUndefined();
	});

	it('nieznany id z nowszej wersji nie psuje zapisu, tylko się nie pokazuje', () => {
		const s = dekoduj(JSON.stringify({ wersja: 2, dni: { '2026-12-10': { odcinki: [], dolewki: 0, aktywnosci: [{ start: o(8), id: 'joga' }] } } }));
		expect(aktywnoscPrzerwy(s?.dni['2026-12-10'], o(8))).toBeUndefined();
	});

	it('wyspa pokazuje aktywność trwającej przerwy, bez wyboru null', () => {
		const s = zacznij(pustyStan(), 'przerwa', 10, o(8));
		expect(wyspa(s, undefined, o(8, 1)).etap?.aktywnosc).toBeNull();
		expect(wyspa(wybierzAktywnosc(s, 'silowy'), undefined, o(8, 1)).etap?.aktywnosc).toEqual({ id: 'silowy', znak: '🏋️', nazwa: 'Trening siłowy' });
	});
});
