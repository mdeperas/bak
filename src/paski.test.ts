import { describe, expect, it } from 'vitest';
import { dolej, pustyStan, widokDnia, zacznij, zatrzymaj } from './bak';
import { aktywnyBlok, czasBloku, paski, przelacz, przelacznikLicznika } from './paski';

const min = 60_000;
const o = (godzina: number, minuta = 0) => new Date(2026, 10, 30, godzina, minuta).getTime();

describe('paski baku', () => {
	it('pełny bak to trzy pełne paski 1, 2, 3', () => {
		const p = paski(widokDnia(pustyStan(), o(8)).bloki);
		expect(p.map((x) => [x.podpis, x.zostalo, x.stan, x.extra])).toEqual([
			['1', 1, 'czeka', false],
			['2', 1, 'czeka', false],
			['3', 1, 'czeka', false]
		]);
		expect(p[0].etykieta).toBe('Blok 1: czeka, 1:30 zostało');
		expect(p.map((x) => [x.liczba, x.slowo])).toEqual([
			['1:30', 'zostało'],
			['1:30', 'zostało'],
			['1:30', 'zostało']
		]);
	});

	it('praca zjada pasek swojego bloku płynnie, kolejne zostają pełne', () => {
		const s = zacznij(pustyStan(), 'praca', 30, o(8));
		const p = paski(widokDnia(s, o(8, 45) + 30_000).bloki);
		expect(p[0].zostalo).toBeCloseTo(1 - 45.5 / 90, 6);
		expect(p[0]).toMatchObject({ stan: 'trwa', etykieta: 'Blok 1: w toku, 0:45 zostało' });
		expect(p.slice(1).map((x) => x.zostalo)).toEqual([1, 1]);
		const poBloku = paski(widokDnia(s, o(9, 40)).bloki);
		expect(poBloku.map((x) => x.stan)).toEqual(['zrobiony', 'trwa', 'czeka']);
		expect(poBloku[0].zostalo).toBe(0);
		expect(poBloku[1].zostalo).toBeCloseTo(80 / 90, 6);
	});

	it('extra blok dochodzi jako kolejny pasek „extra”, po Stop niepełny blok jest zaczęty', () => {
		const s = zatrzymaj(zacznij(dolej(pustyStan(), o(8)), 'praca', 30, o(8)), o(8) + 280 * min);
		const p = paski(widokDnia(s, o(13)).bloki);
		expect(p.map((x) => x.podpis)).toEqual(['1', '2', '3', 'extra']);
		expect(p[3]).toMatchObject({ extra: true, stan: 'zaczety', etykieta: 'Extra blok 4: zaczęty, 1:20 zostało' });
		expect(p[3].zostalo).toBeCloseTo(80 / 90, 6);
	});

	it('czas bloku: zostało w górę do minuty, zużyte w dół, razem zawsze 1:30', () => {
		const s = zacznij(pustyStan(), 'praca', 30, o(8));
		const [w30s] = widokDnia(s, o(8) + 30_000).bloki;
		expect([czasBloku(w30s, 'zostalo'), czasBloku(w30s, 'zuzyte')]).toEqual(['1:30', '0:00']);
		const [w25] = widokDnia(s, o(8, 25)).bloki;
		expect([czasBloku(w25, 'zostalo'), czasBloku(w25, 'zuzyte')]).toEqual(['1:05', '0:25']);
		const [, w2] = widokDnia(s, o(9, 30) + 59_000).bloki;
		expect([czasBloku(w2, 'zostalo'), czasBloku(w2, 'zuzyte')]).toEqual(['1:30', '0:00']);
		const [, w2Pol] = widokDnia(s, o(10, 15) + 59_999).bloki;
		expect([czasBloku(w2Pol, 'zostalo'), czasBloku(w2Pol, 'zuzyte')]).toEqual(['0:45', '0:45']);
	});

	it('zużyty blok w „zostało” to ✓, w „zużyte” pełne 1:30; przełącznik wraca po dwóch stuknięciach', () => {
		const s = zacznij(pustyStan(), 'praca', 30, o(8));
		const bloki = widokDnia(s, o(9, 55)).bloki;
		const zostalo = paski(bloki, 'zostalo');
		expect(zostalo.map((x) => `${x.liczba} ${x.slowo}`.trim())).toEqual(['✓', '1:05 zostało', '1:30 zostało']);
		expect(zostalo[0].etykieta).toBe('Blok 1: zrobiony, 0:00 zostało');
		const zuzyte = paski(bloki, przelacz('zostalo'));
		expect(zuzyte.map((x) => `${x.liczba} ${x.slowo}`)).toEqual(['1:30 zużyte', '0:25 zużyte', '0:00 zużyte']);
		expect(zuzyte[1].etykieta).toBe('Blok 2: w toku, 0:25 zużyte');
		expect(przelacz(przelacz('zostalo'))).toBe('zostalo');
	});

	it('zakończony blok z godzinami pokazuje „9:05–10:35” w obu licznikach, bez godzin zostaje ✓', () => {
		const bloki = widokDnia(zacznij(pustyStan(), 'praca', 30, o(9, 5)), o(10, 50)).bloki;
		const godziny = ['9:05–10:35', '10:35–12:05'];
		for (const licznik of ['zostalo', 'zuzyte'] as const) {
			const p = paski(bloki, licznik, godziny);
			expect([p[0].liczba, p[0].slowo]).toEqual(['9:05–10:35', '']);
			expect(p[0].etykieta).toBe('Blok 1: zrobiony, 9:05–10:35');
			expect(p[1].liczba).not.toBe('10:35–12:05');
		}
		expect(paski(bloki, 'zostalo', [undefined])[0].liczba).toBe('✓');
	});

	it('aktywny jest jeden pasek: pierwszy niezużyty blok, także w przerwie i przed startem; po zużyciu wszystkich żaden', () => {
		const aktywne = (s: ReturnType<typeof pustyStan>, teraz: number) => paski(widokDnia(s, teraz).bloki).map((x) => x.aktywny);
		expect(aktywne(pustyStan(), o(8))).toEqual([true, false, false]);
		const s = zacznij(pustyStan(), 'praca', 30, o(8));
		expect(aktywne(s, o(8, 10))).toEqual([true, false, false]);
		expect(aktywne(s, o(9, 30))).toEqual([false, true, false]);
		expect(aktywne(zacznij(s, 'przerwa', 10, o(9, 40)), o(9, 45))).toEqual([false, true, false]);
		const caly = zatrzymaj(zacznij(pustyStan(), 'praca', 30, o(8)), o(8) + 270 * min);
		expect(aktywne(caly, o(13))).toEqual([false, false, false]);
		expect(aktywne(dolej(caly, o(13)), o(13))).toEqual([false, false, false, true]);
	});

	it('arkusz bloku: nazwa paska, aktywny blok i napis przełącznika licznika', () => {
		const w = widokDnia(dolej(zatrzymaj(zacznij(pustyStan(), 'praca', 30, o(8)), o(9, 40)), o(9, 40)), o(9, 40));
		expect(paski(w.bloki).map((x) => x.nazwa)).toEqual(['Blok 1', 'Blok 2', 'Blok 3', 'Extra blok 4']);
		expect(aktywnyBlok(w.bloki)).toBe(1);
		expect(przelacznikLicznika('zostalo')).toBe('Pokaż zużyte');
		expect(przelacznikLicznika('zuzyte')).toBe('Pokaż zostało');
	});
});
