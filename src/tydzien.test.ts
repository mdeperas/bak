import { describe, expect, it } from 'vitest';
import { odhaczPrzerwe, pustyStan, ustawOknoRuchu, wybierzAktywnosc, zacznij, zatrzymaj, zmienDlugoscPrzerwy, type Stan } from './bak';
import { DOMYSLNE_USTAWIENIA } from './dzien';
import { poprawMinuty, przelaczSilowy, przelaczStoper, pusteNawyki, zatrzymajStoper, type Nawyki, type RodzajStopera } from './nawyki';
import { opisSumy, pozycjeNawykow, sumaNawykow, tydzienRazem } from './tydzien';

const min = 60_000;
const o = (dzien: number, godzina: number, minuta = 0) => new Date(2026, 11, dzien, godzina, minuta).getTime();
const sesja = (n: Nawyki, rodzaj: RodzajStopera, start: number, minuty: number) => zatrzymajStoper(przelaczStoper(n, rodzaj, start), start + minuty * min);
const przerwa = (start: number, minuty: number, id?: string): Stan => {
	const s = zacznij(pustyStan(), 'przerwa', 0, start);
	return zatrzymaj(id ? wybierzAktywnosc(s, id) : s, start + minuty * min);
};
const CZWARTEK = 3;
const razem = (stan: Stan, n: Nawyki, teraz = o(31, 19)) => tydzienRazem(stan, n, DOMYSLNE_USTAWIENIA, teraz, 0);
const ruch = (stan: Stan, n: Nawyki) => razem(stan, n)[CZWARTEK].ruch;

describe('tydzień z czytaniem i ruchem', () => {
	it('sumy pn–nd przez przełom roku; niedziela przed i poniedziałek po nie wchodzą', () => {
		let n = pusteNawyki();
		for (const dzien of [27, 28, 34, 35]) n = przelaczSilowy(sesja(sesja(n, 'czytanie', o(dzien, 6), 30), 'bieg', o(dzien, 7), 20), o(dzien, 8));
		const dni = razem(pustyStan(), n, o(34, 22));
		expect(dni.map((d) => d.klucz)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
		expect(opisSumy(sumaNawykow(dni))).toEqual({ czytanie: 'Czytanie: 1:00 · cel 2/7 dni', ruch: 'Bieg: 0:40 · rower: 0:00 · siłowy 2/2' });
		expect(pozycjeNawykow(dni[0])).toEqual(['czytanie 30/30 min', 'bieg 20 min', 'siłowy ✓']);
		expect(pozycjeNawykow(dni[1])).toEqual([]);
	});

	it('każdy dzień pokazuje cel, który wtedy obowiązywał', () => {
		let n = pusteNawyki();
		for (let dzien = 22; dzien <= 29; dzien++) n = sesja(n, 'czytanie', o(dzien, 6), 31);
		const dni = razem(pustyStan(), n);
		expect(dni.slice(0, 3).map((d) => [d.czytanie.celMin, d.czytanie.zaliczony])).toEqual([[30, true], [35, false], [35, false]]);
	});
});

describe('ruch razem', () => {
	it('bieg, rower i siłowy liczą się po razie, czytanie i stuknięcie poniżej minuty nie', () => {
		let n = sesja(sesja(pusteNawyki(), 'bieg', o(31, 6), 20), 'bieg', o(31, 6, 25), 10);
		expect(ruch(pustyStan(), n)).toEqual({ razy: 1, ms: 30 * min });
		n = przelaczSilowy(sesja(n, 'rower', o(31, 7), 15), o(31, 8));
		expect(ruch(pustyStan(), n)).toEqual({ razy: 3, ms: 45 * min });
		expect(ruch(pustyStan(), sesja(sesja(pusteNawyki(), 'czytanie', o(31, 6), 30), 'bieg', o(31, 7), 0.5))).toEqual({ razy: 0, ms: 0 });
	});

	it('to samo bieganie na stoperze i na kafelku przerwy liczy się raz, z minutami bez powtórki', () => {
		const n = sesja(pusteNawyki(), 'bieg', o(31, 13, 5), 40);
		expect(ruch(przerwa(o(31, 13), 30, 'bieg'), n)).toEqual({ razy: 1, ms: 45 * min });
		expect(ruch(przerwa(o(31, 13), 30, 'toaleta'), n)).toEqual({ razy: 1, ms: 40 * min });
	});

	it('kafelek Bieg stuknięty dopiero po biegu ze stoperem nie dokłada drugiego ruchu, inny rodzaj dokłada', () => {
		expect(ruch(przerwa(o(31, 9), 10, 'bieg'), sesja(pusteNawyki(), 'bieg', o(31, 8, 30), 25))).toEqual({ razy: 1, ms: 35 * min });
		expect(ruch(przerwa(o(31, 9), 10, 'bieg'), sesja(pusteNawyki(), 'rower', o(31, 8, 30), 25))).toEqual({ razy: 2, ms: 35 * min });
	});

	it('minuty wpisane ręcznie przy kafelku Bieg nie dokładają drugiego ruchu, bez kafelka liczą się', () => {
		const n = poprawMinuty(pusteNawyki(), '2026-12-31', 'bieg', 30, o(31, 18));
		expect(ruch(przerwa(o(31, 13), 30, 'bieg'), n).razy).toBe(1);
		expect(ruch(pustyStan(), n)).toEqual({ razy: 1, ms: 30 * min });
	});

	it('siłowy odhaczony i na kafelku albo w oknie treningu siłowego to jeden ruch', () => {
		const n = przelaczSilowy(pusteNawyki(), o(31, 18));
		expect(ruch(przerwa(o(31, 13), 30, 'silowy'), n).razy).toBe(1);
		const wOknie = (trening: 'silowe' | 'bieg') => {
			const s = zatrzymaj(ustawOknoRuchu(zacznij(pustyStan(), 'przerwa', 0, o(31, 13)), 'pelna', o(31, 13, 1)), o(31, 13, 30));
			return { ...s, dni: { '2026-12-31': { ...s.dni['2026-12-31'], trening } } };
		};
		expect(ruch(wOknie('silowe'), n).razy).toBe(1);
		expect(ruch(wOknie('bieg'), n).razy).toBe(2);
		expect(ruch(wOknie('bieg'), sesja(pusteNawyki(), 'bieg', o(31, 13), 30))).toEqual({ razy: 1, ms: 30 * min });
		expect(ruch(wOknie('bieg'), sesja(pusteNawyki(), 'rower', o(31, 13), 30))).toEqual({ razy: 1, ms: 30 * min });
	});

	it('stoper w przerwie z odhaczoną propozycją ruchu nie liczy się drugi raz', () => {
		const s = zatrzymaj(odhaczPrzerwe(zacznij(pustyStan(), 'przerwa', 0, o(31, 13)), 'Spacer', true, o(31, 13)), o(31, 13, 20));
		expect(ruch(s, sesja(pusteNawyki(), 'rower', o(31, 13), 20))).toEqual({ razy: 1, ms: 20 * min });
		const przedluzona = zatrzymaj(zmienDlugoscPrzerwy(odhaczPrzerwe(zacznij(pustyStan(), 'przerwa', 5, o(31, 13)), 'Spacer', true, o(31, 13)), 15, o(31, 13, 5)), o(31, 13, 20));
		expect(ruch(przedluzona, sesja(pusteNawyki(), 'bieg', o(31, 13, 8), 10))).toEqual({ razy: 1, ms: 20 * min });
	});
});
