import { describe, expect, it } from 'vitest';
import { dolej, pustyStan, widokDnia, wstrzymaj, zacznij, zatrzymaj } from './bak';
import { aktywnyBlok, celDnia, dlugaPrzerwa, paski, sesja, zostaloPuli, zrobioneMinuty } from './paski';

const min = 60_000;
const o = (godzina: number, minuta = 0) => new Date(2026, 10, 30, godzina, minuta).getTime();

describe('paski bloków', () => {
	it('pusty dzień: trzy paski 1, 2, 3 z zerem zrobionej pracy', () => {
		const p = paski(widokDnia(pustyStan(), o(8)).bloki);
		expect(p.map((x) => [x.podpis, x.opis, x.stan, x.extra])).toEqual([
			['1', '0:00', 'czeka', false],
			['2', '0:00', 'czeka', false],
			['3', '0:00', 'czeka', false]
		]);
		expect(p[0].etykieta).toBe('Blok 1: czeka, praca 0:00 z 1:30');
	});

	it('praca napełnia pasek swojego bloku, licznik mówi ile zrobione, w dół do minuty', () => {
		const s = zacznij(pustyStan(), 'praca', 30, o(8));
		const p = paski(widokDnia(s, o(8, 45) + 59_000).bloki);
		expect(p[0]).toMatchObject({ stan: 'trwa', opis: '0:45', etykieta: 'Blok 1: w toku, praca 0:45 z 1:30' });
		expect(p.slice(1).map((x) => x.opis)).toEqual(['0:00', '0:00']);
		const wToku = paski(widokDnia(s, o(9, 40)).bloki);
		expect(wToku.map((x) => [x.stan, x.opis])).toEqual([
			['trwa', '1:40'],
			['czeka', '0:00'],
			['czeka', '0:00']
		]);
		const poBloku = paski(widokDnia(zatrzymaj(s, o(9, 40)), o(9, 45)).bloki);
		expect(poBloku.map((x) => [x.stan, x.opis])).toEqual([
			['zrobiony', '✓ 1:40'],
			['czeka', '0:00'],
			['czeka', '0:00']
		]);
		expect(poBloku[1].etykieta).toBe('Blok 2: czeka, praca 0:00 z 1:25');
	});

	it('zakończony blok z godzinami pokazuje „✓ 9:05–10:35”, dalsze bloki nie biorą cudzych godzin', () => {
		const s = zacznij(zatrzymaj(zacznij(pustyStan(), 'praca', 30, o(9, 5)), o(10, 35)), 'praca', 30, o(10, 35));
		const p = paski(widokDnia(s, o(10, 50)).bloki, ['9:05–10:35', '10:35–12:05']);
		expect(p[0]).toMatchObject({ opis: '✓ 9:05–10:35', etykieta: 'Blok 1: zrobiony, 9:05–10:35' });
		expect(p[1].opis).toBe('0:15');
	});

	it('extra blok dochodzi jako kolejny pasek „extra”, po Stop niepełny blok jest zaczęty', () => {
		let s = dolej(pustyStan(), o(8));
		for (const godzina of [8, 10, 12]) s = zatrzymaj(zacznij(s, 'praca', 30, o(godzina)), o(godzina, 30) + 60 * min);
		s = zatrzymaj(zacznij(s, 'praca', 30, o(14)), o(14, 10));
		const p = paski(widokDnia(s, o(15)).bloki);
		expect(p.map((x) => x.podpis)).toEqual(['1', '2', '3', 'extra']);
		expect(p.map((x) => x.nazwa)).toEqual(['Blok 1', 'Blok 2', 'Blok 3', 'Extra blok 4']);
		expect(p[3]).toMatchObject({ extra: true, stan: 'zaczety', opis: '0:10', etykieta: 'Extra blok 4: zaczęty, praca 0:10 z 1:30' });
		expect(zrobioneMinuty(widokDnia(s, o(15)).bloki[3])).toBe(10);
	});

	it('aktywny jest jeden pasek: pierwszy niezrobiony blok, także w przerwie i przed startem; po wszystkich żaden', () => {
		const aktywne = (s: ReturnType<typeof pustyStan>, teraz: number) => paski(widokDnia(s, teraz).bloki).map((x) => x.aktywny);
		expect(aktywne(pustyStan(), o(8))).toEqual([true, false, false]);
		const s = zacznij(pustyStan(), 'praca', 30, o(8));
		expect(aktywne(s, o(9, 30))).toEqual([true, false, false]);
		expect(aktywne(zacznij(s, 'przerwa', 10, o(9, 40)), o(9, 45))).toEqual([false, true, false]);
		let caly = pustyStan();
		for (const godzina of [8, 10, 12]) caly = zatrzymaj(zacznij(caly, 'praca', 30, o(godzina)), o(godzina, 30) + 60 * min);
		expect(aktywne(caly, o(13))).toEqual([false, false, false]);
		expect(aktywne(dolej(caly, o(13)), o(13))).toEqual([false, false, false, true]);
		expect(aktywnyBlok(widokDnia(caly, o(13)).bloki)).toBe(-1);
	});

	it('długa przerwa: najbliższa pusta pokazuje plan 20–30 min, w toku czas, od 20 min wystarczy; po ostatnim bloku tylko gdy trwała', () => {
		expect(dlugaPrzerwa({ ms: 0, dlugosc: 30 * min, trwa: false }, 0, false, true)).toEqual({
			widoczna: true,
			opis: '20–30 min',
			etykieta: 'Długa przerwa po bloku 1: 0:00, plan 20–30 min',
			trwa: false,
			wystarczy: false,
			pusta: true,
			zwinieta: false
		});
		expect(dlugaPrzerwa({ ms: 12 * min + 59_000, dlugosc: 30 * min, trwa: true }, 1, false, false)).toMatchObject({ opis: '0:12', trwa: true, wystarczy: false, zwinieta: false });
		expect(dlugaPrzerwa({ ms: 20 * min, dlugosc: 30 * min, trwa: false }, 1, false, false).wystarczy).toBe(true);
		expect(dlugaPrzerwa({ ms: 0, dlugosc: 30 * min, trwa: false }, 1, false, false).zwinieta).toBe(true);
		expect(dlugaPrzerwa({ ms: 0, dlugosc: 30 * min, trwa: false }, 2, true, false).widoczna).toBe(false);
		expect(dlugaPrzerwa({ ms: min, dlugosc: 30 * min, trwa: true }, 2, true, false).widoczna).toBe(true);
	});
});

describe('cel dnia', () => {
	it('cel dnia, a nadwyżka dnia od pełnej minuty po kropce', () => {
		expect(celDnia(270 * min, 0)).toBe('/ 4:30');
		expect(celDnia(270 * min, 59_000)).toBe('/ 4:30');
		expect(celDnia(360 * min, 50 * min)).toBe('/ 6:00 · +0:50');
	});
});

describe('zostało z puli bloku', () => {
	it('odlicza do końca puli w pełnych minutach w górę, jak licznik', () => {
		expect(zostaloPuli(0, 90 * min)).toBe('1:30');
		expect(zostaloPuli(47 * min, 90 * min)).toBe('0:43');
		expect(zostaloPuli(46 * min + 50_000, 90 * min)).toBe('0:44');
		expect(zostaloPuli(89 * min + 59_000, 90 * min)).toBe('0:01');
		expect(zostaloPuli(90 * min, 90 * min)).toBe('0:00');
	});

	it('liczy od pomniejszonej puli, a po jej wyczerpaniu pokazuje przekroczenie z plusem', () => {
		expect(zostaloPuli(47 * min, 85 * min)).toBe('0:38');
		expect(zostaloPuli(90 * min + 30_000, 90 * min)).toBe('+0:00');
		expect(zostaloPuli(95 * min, 90 * min)).toBe('+0:05');
		expect(zostaloPuli(150 * min, 85 * min)).toBe('+1:05');
	});
});

describe('sesja w rogu', () => {
	it('pusty dzień: blok 1, praca 0 z 1:30', () => {
		expect(sesja(widokDnia(pustyStan(), o(8)).bloki)).toMatchObject({ podpis: '1', praca: 0, cel: 90 * min, trwa: false });
	});

	it('pokazuje pracę bieżącego bloku, nie dnia; po 90 min zostaje w bloku do końca etapu, potem następny z mniejszym celem', () => {
		const s = zacznij(pustyStan(), 'praca', 30, o(8));
		expect(sesja(widokDnia(s, o(8, 47)).bloki)).toMatchObject({ podpis: '1', praca: 47 * min, cel: 90 * min, zostalo: '0:43', trwa: true });
		expect(sesja(widokDnia(s, o(9, 40)).bloki)).toMatchObject({ podpis: '1', praca: 100 * min, cel: 90 * min, zostalo: '+0:10', trwa: true });
		const dalej = zacznij(s, 'praca', 30, o(9, 40));
		expect(sesja(widokDnia(dalej, o(10, 27)).bloki)).toMatchObject({ podpis: '2', praca: 47 * min, cel: 85 * min, zostalo: '0:38' });
	});

	it('po Stop niepełny blok zostaje bieżącym, ale nie trwa', () => {
		const s = zatrzymaj(zacznij(pustyStan(), 'praca', 30, o(8)), o(8, 20));
		expect(sesja(widokDnia(s, o(9)).bloki)).toMatchObject({ podpis: '1', praca: 20 * min, trwa: false });
	});

	it('extra blok ma podpis „extra”, a po całym dniu zostaje ostatni blok pełny', () => {
		let s = dolej(pustyStan(), o(8));
		for (const godzina of [8, 10, 12]) s = zatrzymaj(zacznij(s, 'praca', 30, o(godzina)), o(godzina, 30) + 60 * min);
		s = zacznij(s, 'praca', 30, o(14));
		expect(sesja(widokDnia(s, o(14, 10)).bloki)).toMatchObject({ podpis: 'extra', praca: 10 * min, cel: 90 * min });
		const koniec = zatrzymaj(s, o(15, 40));
		expect(sesja(widokDnia(koniec, o(16)).bloki)).toMatchObject({ podpis: 'extra', praca: 100 * min, cel: 90 * min, trwa: false });
	});

	it('w pauzie praca bloku stoi i nie trwa, a praca ponad plan bez dolewki idzie do bloku „extra”', () => {
		const s = wstrzymaj(zacznij(pustyStan(), 'praca', 30, o(8)), o(8, 30));
		expect(sesja(widokDnia(s, o(9)).bloki)).toMatchObject({ podpis: '1', praca: 30 * min, trwa: false });
		let ponad = pustyStan();
		for (const godzina of [8, 10, 12]) ponad = zatrzymaj(zacznij(ponad, 'praca', 30, o(godzina)), o(godzina, 30) + 60 * min);
		ponad = zacznij(ponad, 'praca', 30, o(14));
		expect(sesja(widokDnia(ponad, o(14, 5)).bloki)).toMatchObject({ podpis: 'extra', praca: 5 * min, trwa: true });
	});
});
