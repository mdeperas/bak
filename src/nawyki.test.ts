import { describe, expect, it, vi } from 'vitest';
import { dekodujNawyki, historiaCzytania, nawykiDnia, normalizujNawyki, poprawMinuty, przelaczSilowy, przelaczStoper, pusteNawyki, wyzerujNawykiDnia, zatrzymajStoper, type Nawyki } from './nawyki';

vi.stubEnv('TZ', 'Europe/Warsaw');

const min = 60_000;
const o = (dzien: number, godzina: number, minuta = 0) => new Date(2026, 11, dzien, godzina, minuta).getTime();
const minuty = (n: Nawyki, klucz: string, teraz: number) => nawykiDnia(n, klucz, teraz).czasy.czytanie / min;

describe('stopery czytania i ruchu', () => {
	it('liczą też przed 5:00, po 20:00 i w weekend; drugie stuknięcie kończy', () => {
		for (const start of [o(31, 4), o(31, 21), o(27, 12)]) {
			const n = przelaczStoper(przelaczStoper(pusteNawyki(), 'czytanie', start), 'czytanie', start + 20 * min);
			expect(n.stoper).toBeUndefined();
			expect(Object.values(n.dni)[0].sesje).toEqual([{ rodzaj: 'czytanie', start, koniec: start + 20 * min }]);
		}
	});

	it('naraz biegnie jeden: start roweru kończy bieg', () => {
		const n = przelaczStoper(przelaczStoper(pusteNawyki(), 'bieg', o(31, 7)), 'rower', o(31, 7, 30));
		expect(n.stoper).toEqual({ rodzaj: 'rower', start: o(31, 7, 30) });
		expect(nawykiDnia(n, '2026-12-31', o(31, 7, 40)).czasy).toEqual({ czytanie: 0, bieg: 30 * min, rower: 10 * min });
	});

	it('sesja przez północ sylwestra należy do dnia startu, także w toku', () => {
		const wToku = przelaczStoper(pusteNawyki(), 'czytanie', o(31, 23, 50));
		expect(historiaCzytania(wToku, o(32, 0, 20))).toEqual({ '2026-12-31': 30 * min });
		expect(zatrzymajStoper(wToku, o(32, 0, 20)).dni).toHaveProperty(['2026-12-31', 'sesje', 'length'], 1);
		expect(minuty(wToku, '2027-01-01', o(32, 0, 20))).toBe(0);
	});

	it('zapomniany stoper kończy się po 3 h od startu, stuknięcie po limicie zaczyna nową sesję', () => {
		const n = przelaczStoper(pusteNawyki(), 'czytanie', o(30, 20));
		expect(normalizujNawyki(n, o(30, 22, 59))).toBe(n);
		const po = normalizujNawyki(n, o(31, 9));
		expect(po.stoper).toBeUndefined();
		expect(po.dni['2026-12-30'].sesje[0].koniec).toBe(o(30, 23));
		expect(przelaczStoper(n, 'czytanie', o(31, 9)).stoper).toEqual({ rodzaj: 'czytanie', start: o(31, 9) });
	});

	it('zmiana czasu nie dodaje ani nie zabiera minut', () => {
		for (const [start, koniec] of [[new Date(2027, 2, 28, 1, 30), new Date(2027, 2, 28, 3, 30)], [new Date(2027, 9, 31, 1, 30), new Date(2027, 9, 31, 3, 30)]]) {
			const n = zatrzymajStoper(przelaczStoper(pusteNawyki(), 'czytanie', start.getTime()), koniec.getTime());
			expect(Object.values(historiaCzytania(n, koniec.getTime()))[0] / min).toBe(start.getMonth() === 2 ? 60 : 180);
		}
	});

	it('stuknięcie krótsze niż sekunda i zegar cofnięty nie zostawiają sesji', () => {
		const n = przelaczStoper(pusteNawyki(), 'bieg', o(31, 8));
		expect(zatrzymajStoper(n, o(31, 8) + 500)).toEqual(pusteNawyki());
		expect(zatrzymajStoper(n, o(31, 7))).toEqual(pusteNawyki());
	});
});

describe('korekta, siłowy i reset', () => {
	it('korekta ustawia minuty dnia w górę i w dół, a biegnący stoper dolicza dalej', () => {
		let n = poprawMinuty(pusteNawyki(), '2026-12-31', 'czytanie', 25, o(31, 9));
		expect(minuty(n, '2026-12-31', o(31, 9))).toBe(25);
		n = przelaczStoper(n, 'czytanie', o(31, 10));
		n = poprawMinuty(n, '2026-12-31', 'czytanie', 5, o(31, 10, 20));
		expect(minuty(n, '2026-12-31', o(31, 10, 30))).toBe(15);
		expect(minuty(poprawMinuty(n, '2026-12-31', 'czytanie', 0, o(31, 10, 30)), '2026-12-31', o(31, 10, 30))).toBe(0);
	});

	it('zła liczba minut nic nie zmienia, zero w pustym dniu nie zostawia wpisu', () => {
		const n = pusteNawyki();
		for (const zle of [NaN, -1, 1.5, 1441]) expect(poprawMinuty(n, '2026-12-31', 'bieg', zle, o(31, 9))).toBe(n);
		expect(poprawMinuty(n, '2026-12-31', 'bieg', 0, o(31, 9))).toEqual(n);
	});

	it('siłowy raz na dzień, drugie stuknięcie cofa', () => {
		const n = przelaczSilowy(pusteNawyki(), o(31, 9));
		expect(nawykiDnia(n, '2026-12-31', o(31, 9)).silowy).toBe(true);
		expect(przelaczSilowy(n, o(31, 20))).toEqual(pusteNawyki());
	});

	it('reset czyści dziś razem ze stoperem, wczoraj i stoper z wczoraj zostają', () => {
		const wczoraj = przelaczSilowy(pusteNawyki(), o(30, 9));
		expect(wyzerujNawykiDnia(przelaczStoper(przelaczSilowy(wczoraj, o(31, 9)), 'bieg', o(31, 9)), o(31, 10))).toEqual(wczoraj);
		const nocny = przelaczStoper(wczoraj, 'czytanie', o(30, 23, 50));
		expect(wyzerujNawykiDnia(nocny, o(31, 0, 10))).toEqual(nocny);
	});
});

describe('zapis nawyków', () => {
	it('przechodzi przez JSON bez zmian, brak zapisu to puste nawyki', () => {
		const n = przelaczStoper(przelaczSilowy(poprawMinuty(pusteNawyki(), '2026-12-31', 'rower', 12, o(31, 9)), o(31, 9)), 'czytanie', o(31, 10));
		expect(dekodujNawyki(JSON.stringify(n))).toEqual(n);
		expect(dekodujNawyki(null)).toEqual(pusteNawyki());
	});

	it('uszkodzony albo nieznany zapis jest odrzucany', () => {
		const zle = ['{', '[]', 'null', '{"wersja":2,"dni":{}}', '{"wersja":1,"dni":[]}', '{"wersja":1,"dni":{"wczoraj":{"sesje":[]}}}', '{"wersja":1,"dni":{"2026-12-31":{}}}'];
		const dzien = (d: object) => JSON.stringify({ wersja: 1, dni: { '2026-12-31': { sesje: [], ...d } } });
		zle.push(dzien({ sesje: [{ rodzaj: 'czytanie', start: 5, koniec: 1 }] }), dzien({ korekty: { bieg: 'x' } }), dzien({ silowy: 1 }), '{"wersja":1,"dni":{},"stoper":{"rodzaj":"praca","start":1}}');
		for (const tekst of zle) expect(dekodujNawyki(tekst), tekst).toBeUndefined();
	});
});
