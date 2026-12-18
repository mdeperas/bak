import { describe, expect, it } from 'vitest';
import { podzialDnia, type Odcinek, type Rodzaj } from './bak';
import { dekodujUstawienia, DOMYSLNE_USTAWIENIA } from './dzien';
import { AKTYWNOSCI } from './aktywnosci';
import { AKTYWNOSCI_PO_POLOWIE, planDnia, tekstKartyPolowy, tekstPlanu } from './plan-dnia';

const o = (godzina: number, minuta = 0) => new Date(2026, 11, 10, godzina, minuta).getTime();
const u = DOMYSLNE_USTAWIENIA;
const odc = (rodzaj: Rodzaj, od: number, koniec: number): Odcinek => ({ rodzaj, minuty: 0, start: od, koniec });
const praca = (od: number, koniec: number) => odc('praca', od, koniec);
const przerwa = (od: number, koniec: number) => odc('przerwa', od, koniec);
const plan = (odcinki: Odcinek[], teraz: number, wToku?: Rodzaj, otwartyOd?: number) => planDnia(odcinki, podzialDnia(odcinki, [], 0, otwartyOd), wToku, teraz, u);

const dwaBlokiDo1230 = [praca(o(9, 20), o(10, 50)), przerwa(o(10, 50), o(11)), praca(o(11), o(12, 30))];

describe('plan dnia: dwa bloki do 13:00', () => {
	it('domyślnie cel 13:00, przerwa do 14:30; stary zapis ustawień bez tych pól dostaje domyślne', () => {
		expect([u.celBlokow, u.koniecPrzerwy]).toEqual(['13:00', '14:30']);
		expect(dekodujUstawienia(JSON.stringify({ domkniecie: '17:00' }))).toMatchObject({ celBlokow: '13:00', koniecPrzerwy: '14:30', domkniecie: '17:00' });
		expect(dekodujUstawienia(JSON.stringify({ celBlokow: '12:30', koniecPrzerwy: '15:00' }))).toMatchObject({ celBlokow: '12:30', koniecPrzerwy: '15:00' });
	});

	it('przed pracą prognoza z tempa planu: start o 8:40 zdąża, start o 11:00 spóźnia się', () => {
		const rano = plan([], o(8, 40))!;
		expect(rano).toMatchObject({ faza: 'pierwsza', blok: 1, domkniete: 0, spoznienieMin: 0 });
		expect(tekstPlanu(rano)).toBe('Do 13:00 · blok 1/2 · zdążysz · ~12:40');
		const pozno = plan([], o(11))!;
		expect(pozno.spoznienieMin).toBe(120);
		expect(tekstPlanu(pozno)).toBe('Do 13:00 · blok 1/2 · spóźnienie ~120 min');
	});

	it('prognoza z bieżącego tempa: po domkniętym bloku 1 i wolnym tempie spóźnienie, w dobrym tempie zdążysz', () => {
		const dobre = [praca(o(8), o(9, 30)), przerwa(o(9, 30), o(9, 50))];
		const p = plan(dobre, o(9, 50))!;
		expect(p).toMatchObject({ faza: 'pierwsza', blok: 2, domkniete: 1, spoznienieMin: 0, prognoza: o(11, 40) });
		const wolne = [praca(o(8), o(8, 45)), odc('plytka', o(8, 45), o(10, 15)), praca(o(10, 15), o(11))];
		const w = plan(wolne, o(11))!;
		expect(w).toMatchObject({ blok: 2, spoznienieMin: 60 });
		expect(tekstPlanu(w)).toBe('Do 13:00 · blok 2/2 · spóźnienie ~60 min');
	});

	it('drugi blok domknięty przed 13:00 → przerwa do 14:30; w Odpoczynku liczy, ile zostało', () => {
		const odcinki = dwaBlokiDo1230;
		const po = plan(odcinki, o(12, 31))!;
		expect(po).toMatchObject({ faza: 'przerwa', domkniete: 2 });
		expect(tekstPlanu(po)).toBe('Bloki 1–2 ✓ · czas na przerwę do 14:30');
		expect(tekstKartyPolowy(po)).toBe('Trening i obiad · do 14:30');
		expect(AKTYWNOSCI_PO_POLOWIE.map((id) => AKTYWNOSCI.find((a) => a.id === id)?.podpis)).toEqual(['Siłowy', 'Bieg', 'Posiłek']);
		const wPrzerwie = plan([...odcinki, przerwa(o(12, 31), o(13, 10))], o(13, 10), 'przerwa')!;
		expect(wPrzerwie).toMatchObject({ faza: 'przerwa', przerwaTrwa: true });
		expect(tekstPlanu(wPrzerwie)).toBe('Przerwa do 14:30 · zostało 1:20');
	});

	it('o 13:00 z niedomkniętym blokiem 2 też proponuje przerwę, nawet w trakcie pracy', () => {
		const odcinki = [praca(o(9), o(10, 30)), przerwa(o(10, 30), o(10, 50)), praca(o(10, 50), o(13, 5))];
		const p = plan(odcinki, o(13, 5), 'praca', o(10, 50))!;
		expect(p).toMatchObject({ faza: 'przerwa', domkniete: 1 });
		expect(tekstPlanu(p)).toBe('Już 13:00 · bloki 1/2 · czas na przerwę do 14:30');
	});

	it('powrót do pracy po długiej przerwie albo po 14:30 to druga połowa bez celu bloków', () => {
		const odcinki = dwaBlokiDo1230;
		const powrot = plan([...odcinki, przerwa(o(12, 30), o(13, 40)), praca(o(13, 40), o(13, 45))], o(13, 45), 'praca', o(13, 40))!;
		expect(powrot.faza).toBe('druga');
		expect(tekstPlanu(powrot)).toBe('Druga połowa · dokończ robotę');
		const poStop = plan([...odcinki, odc('plytka', o(14), o(14, 10))], o(14, 10), 'plytka')!;
		expect(poStop.faza).toBe('druga');
		expect(plan([...odcinki, przerwa(o(12, 30), o(12, 40)), praca(o(12, 40), o(12, 50))], o(12, 50), 'praca', o(12, 40))!.faza).toBe('przerwa');
		expect(plan([...odcinki, przerwa(o(12, 30), o(13)), praca(o(13), o(13, 5))], o(13, 5), 'praca', o(13))!.faza).toBe('przerwa');
		expect(plan([...odcinki, przerwa(o(12, 30), o(13, 15)), praca(o(13, 15), o(13, 20))], o(13, 20), 'praca', o(13, 15))!.faza).toBe('druga');
		expect(plan(odcinki, o(14, 30))!.faza).toBe('druga');
	});

	it('dzień zaczęty po 13:00 nie ma planu pierwszej połowy', () => {
		expect(plan([praca(o(14), o(14, 30))], o(14, 30), 'praca', o(14))).toBeUndefined();
		expect(plan([], o(13, 1))).toBeUndefined();
		expect(plan([], o(0, 30))).toBeUndefined();
		expect(plan([], o(8, 39))).toBeUndefined();
	});
});
