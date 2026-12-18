import { describe, expect, it } from 'vitest';
import { pustyStan, zacznij, zatrzymaj, ustawTreningDzis, type Stan } from './bak';
import { DOMYSLNE_USTAWIENIA } from './dzien';
import { osDnia } from './os-dnia';

const o = (godzina: number, minuta = 0, dzien = 1) => new Date(2026, 11, dzien, godzina, minuta).getTime();
const u = DOMYSLNE_USTAWIENIA;
const OSIEM_H = 480;
const Z_GODZINA_PO_STOP = OSIEM_H + 60;

describe('oś dnia', () => {
	it('przed pierwszym zadaniem 8 h od 8:40, z kotwicą ruchu o 13:00 w dniu treningu i końcem obecności', () => {
		const os = osDnia(pustyStan(), o(8), u);
		expect(os).toMatchObject({ od: '8:40', do: '16:40', segmenty: [] });
		expect(os.teraz).toBeUndefined();
		expect(os.obecnosc).toBeUndefined();
		expect(os.kotwice).toEqual([
			{ rodzaj: 'ruch', pozycja: 260 / OSIEM_H, godzina: '13:00' },
			{ rodzaj: 'koniec', pozycja: 1, godzina: '16:40' }
		]);
	});

	it('przed pierwszym zadaniem po 8:40 oś zaczyna się teraz', () => {
		expect(osDnia(pustyStan(), o(10, 5), u)).toMatchObject({ od: '10:05', do: '18:05', teraz: 0 });
	});

	it('bez treningu dziś albo z ruchem poza osią tylko koniec obecności', () => {
		const s = ustawTreningDzis(pustyStan(), 'brak', o(9));
		expect(osDnia(s, o(9), u).kotwice.map((k) => k.rodzaj)).toEqual(['koniec']);
		expect(osDnia(pustyStan(), o(9, 0, 6), u).kotwice.map((k) => k.rodzaj)).toEqual(['koniec']);
		expect(osDnia(zacznij(pustyStan(), 'praca', 0, o(13, 30)), o(14), u).kotwice.map((k) => k.rodzaj)).toEqual(['koniec']);
	});

	it('oś zaczyna się pierwszym zadaniem i trwa 8 h, odcinki w proporcji, trwający oznaczony, znacznik teraz', () => {
		let s = zacznij(pustyStan(), 'praca', 0, o(9, 10));
		s = zacznij(s, 'przerwa', 5, o(10, 10));
		const os = osDnia(s, o(10, 15), u);
		expect(os).toMatchObject({ od: '9:10', do: '17:10', obecnosc: { obecnoscMs: 65 * 60_000, pelna: false } });
		expect(os.segmenty).toHaveLength(2);
		expect(os.segmenty[0]).toMatchObject({ rodzaj: 'praca', od: 0, trwa: false });
		expect(os.segmenty[0].szerokosc).toBeCloseTo(60 / OSIEM_H);
		expect(os.segmenty[1]).toMatchObject({ rodzaj: 'przerwa', trwa: true });
		expect(os.teraz).toBeCloseTo(65 / OSIEM_H);
		expect(os.kotwice.at(-1)).toEqual({ rodzaj: 'koniec', pozycja: 1, godzina: '17:10' });
	});

	it('czas po Stop jest nieobecnością i wydłuża dzień', () => {
		let s = zatrzymaj(zacznij(pustyStan(), 'praca', 0, o(9)), o(11));
		s = zacznij(s, 'plytka', 0, o(12));
		const os = osDnia(s, o(12, 30), u);
		expect(os).toMatchObject({ od: '9:00', do: '18:00' });
		expect(os.segmenty[0]).toMatchObject({ rodzaj: 'nieobecnosc' });
		expect(os.segmenty[0].od).toBeCloseTo(120 / Z_GODZINA_PO_STOP);
		expect(os.segmenty[0].szerokosc).toBeCloseTo(60 / Z_GODZINA_PO_STOP);
		expect(osDnia(zatrzymaj(s, o(12, 30)), o(13), u).do).toBe('18:30');
	});

	it('po 8 h obecności etap kończy się sam, oś nie rośnie, „✓” na końcu', () => {
		const os = osDnia(zacznij(pustyStan(), 'praca', 0, o(8)), o(17), u);
		expect(os).toMatchObject({ od: '8:00', do: '16:00', obecnosc: { obecnoscMs: OSIEM_H * 60_000, pelna: true } });
		expect(os.teraz).toBeUndefined();
		expect(os.kotwice.at(-1)).toEqual({ rodzaj: 'pelna', godzina: '16:00', pozycja: 1 });
	});

	it('stary zapis z pracą po końcu obecności nie rozciąga osi', () => {
		const s: Stan = { wersja: 2, dni: { '2026-12-01': { odcinki: [{ rodzaj: 'plytka', minuty: 0, start: o(8), koniec: o(18) }], dolewki: 0 } } };
		expect(osDnia(s, o(19), u)).toMatchObject({ od: '8:00', do: '16:00' });
	});

	it('późny start: oś i „koniec” stają na 20:00', () => {
		const os = osDnia(zacznij(pustyStan(), 'plytka', 0, o(14)), o(15), u);
		expect(os).toMatchObject({ od: '14:00', do: '20:00' });
		expect(os.kotwice.at(-1)).toEqual({ rodzaj: 'koniec', pozycja: 1, godzina: '20:00' });
	});
});
