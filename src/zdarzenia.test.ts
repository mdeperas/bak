import { describe, expect, it } from 'vitest';
import { migawka, zdarzenia } from './zdarzenia';

const nic = { start: false, koniec: false, skonczoneBloki: [] };

describe('zdarzenia ekranu do mikroanimacji', () => {
	it('pierwsze rysowanie niczego nie animuje, nawet w trakcie etapu', () => {
		expect(zdarzenia(undefined, migawka(100, true, ['zrobiony', 'trwa']))).toEqual(nic);
	});

	it('start etapu: nowy etap albo inny start, nie pauza ani wznowienie tego samego', () => {
		const bez = migawka(undefined, false, ['czeka']);
		expect(zdarzenia(bez, migawka(100, false, ['trwa'])).start).toBe(true);
		expect(zdarzenia(migawka(100, false, ['trwa']), migawka(200, false, ['trwa'])).start).toBe(true);
		expect(zdarzenia(migawka(100, false, ['trwa']), migawka(100, false, ['zaczety']))).toEqual(nic);
		expect(zdarzenia(migawka(100, false, ['trwa']), bez)).toEqual(nic);
	});

	it('koniec etapu: ten sam etap przechodzi w czas po czasie, tylko raz', () => {
		expect(zdarzenia(migawka(100, false, []), migawka(100, true, [])).koniec).toBe(true);
		expect(zdarzenia(migawka(100, true, []), migawka(100, true, [])).koniec).toBe(false);
		expect(zdarzenia(migawka(100, false, []), migawka(200, true, [])).koniec).toBe(false);
	});

	it('zakończony blok: indeksy bloków, które właśnie się zapełniły', () => {
		expect(zdarzenia(migawka(100, false, ['trwa', 'czeka']), migawka(100, false, ['zrobiony', 'trwa'])).skonczoneBloki).toEqual([0]);
		expect(zdarzenia(migawka(undefined, false, ['czeka', 'czeka', 'czeka']), migawka(undefined, false, ['zrobiony', 'zrobiony', 'czeka'])).skonczoneBloki).toEqual([0, 1]);
		expect(zdarzenia(migawka(undefined, false, ['zrobiony']), migawka(undefined, false, ['czeka'])).skonczoneBloki).toEqual([]);
		expect(zdarzenia(migawka(undefined, false, ['zrobiony', 'czeka', 'czeka']), migawka(undefined, false, ['zrobiony', 'czeka', 'zrobiony'])).skonczoneBloki).toEqual([2]);
	});
});
