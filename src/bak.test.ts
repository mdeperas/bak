import { describe, expect, it } from 'vitest';
import { korekta, cofnijOdhaczenie, komunikatLimitu, czas, dekoduj, krotko, normalizuj, doSygnalu, kluczDnia, odhaczPrzerwe, PLAN, poniedzialek, poprawBlok, pustyStan, odcinkiDnia, ruchDnia, tydzien, ustawZmeczenie, widokDnia, wstrzymaj, wyzeruj, wznow, zacznij, zasygnalizowany, zatrzymaj, type Krok, type Stan } from './bak';

const min = 60_000;
const o = (godzina: number, minuta = 0, dzien = 30) => new Date(2026, 10, dzien, godzina, minuta).getTime();

const zKrokiem = (stan: Stan, krok: Krok): Stan => ({ ...stan, krok });
const zDomknietymKrokiem = (stan: Stan, krok: Krok): Stan => {
	const klucz = kluczDnia(krok.start);
	return { ...stan, dni: { ...stan.dni, [klucz]: { ...stan.dni[klucz], kroki: [krok] } } };
};

function praca(stan: Stan, od: number, minuty: number, plan = 30): Stan {
	return zatrzymaj(zacznij(stan, 'praca', plan, od), od + minuty * min);
}

const ruchDzisiaj = (s: Stan, teraz: number) => ruchDnia(odcinkiDnia(s, kluczDnia(teraz), teraz), s.dni[kluczDnia(teraz)]);

describe('bak', () => {
	it('plan to oś 3 bloków po 90 min, praca 20/25/30, przerwy 5/10/15/20', () => {
		expect(PLAN).toMatchObject({ bloki: 3, blokMin: 90, praca: [20, 25, 30], przerwy: [5, 10, 15, 20] });
	});

	it('pusty dzień: zero pracy i trzy czekające bloki osi', () => {
		const w = widokDnia(pustyStan(), o(8));
		expect(w.zuzyte).toBe(0);
		expect(w.bloki.map((b) => b.stan)).toEqual(['czeka', 'czeka', 'czeka']);
		expect(w.etap).toBeUndefined();
	});

	it('praca dnia rośnie tylko w pracy, przerwa jej nie dokłada', () => {
		let s = zacznij(pustyStan(), 'praca', 25, o(8));
		expect(widokDnia(s, o(8, 10)).zuzyte).toBe(10 * min);
		s = zacznij(s, 'przerwa', 5, o(8, 25));
		expect(widokDnia(s, o(8, 30)).zuzyte).toBe(25 * min);
		s = zatrzymaj(s, o(8, 30));
		expect(widokDnia(s, o(12)).zuzyte).toBe(25 * min);
	});

	it('etap liczy się od znacznika startu, nadwyżka po czasie też schodzi z baku', () => {
		const s = zacznij(pustyStan(), 'praca', 20, o(8));
		const w = widokDnia(s, o(8, 27));
		expect(w.etap).toMatchObject({ rodzaj: 'praca', minuty: 20, zostalo: 0, nadwyzka: 7 * min });
		expect(w.zuzyte).toBe(27 * min);
	});

	it('nowy etap zamyka poprzedni, stop zamyka bieżący', () => {
		let s = zacznij(pustyStan(), 'praca', 30, o(8));
		s = zacznij(s, 'praca', 20, o(8, 10));
		s = zatrzymaj(s, o(8, 15));
		expect(s.etap).toBeUndefined();
		expect(s.dni[kluczDnia(o(8))].odcinki.map((x) => x.koniec - x.start)).toEqual([10 * min, 5 * min]);
	});

	it('sygnał raz, gdy minie czas etapu', () => {
		let s = zacznij(pustyStan(), 'przerwa', 5, o(8));
		expect(doSygnalu(s, o(8, 4))).toBe(false);
		expect(doSygnalu(s, o(8, 5))).toBe(true);
		s = zasygnalizowany(s);
		expect(doSygnalu(s, o(8, 9))).toBe(false);
		expect(doSygnalu(zatrzymaj(s, o(8, 9)), o(8, 9))).toBe(false);
	});

	it('Freestyle: przerwa przypomina raz po 10 min, Głęboka raz po 75 min, licznik leci dalej', () => {
		let s = zacznij(pustyStan(), 'przerwa', 0, o(8));
		expect(doSygnalu(s, o(8, 10) - 1)).toBe(false);
		expect(doSygnalu(s, o(8, 10))).toBe(true);
		s = zasygnalizowany(s);
		expect(doSygnalu(s, o(9))).toBe(false);
		expect(widokDnia(s, o(9)).etap).toMatchObject({ minuty: 0, freestyle: true, uplynelo: 60 * min, faza: 'przypomniany', nadwyzka: 0 });
		const gleboka = zacznij(pustyStan(), 'praca', 0, o(8));
		expect(doSygnalu(gleboka, o(9, 15) - 1)).toBe(false);
		expect(doSygnalu(gleboka, o(9, 15))).toBe(true);
		expect(doSygnalu(zasygnalizowany(gleboka), o(10))).toBe(false);
		expect(widokDnia(gleboka, o(9, 15)).etap).toMatchObject({ pierscien: 1, faza: 'przypomniany' });
		expect(widokDnia(gleboka, o(9)).zuzyte).toBe(60 * min);
		expect(dekoduj(JSON.stringify(gleboka))).toEqual(gleboka);
		expect(doSygnalu(zacznij(pustyStan(), 'praca', 20, o(8)), o(8, 20))).toBe(true);
	});

	it('blok to 90 min pracy: zrobiony, trwa, czeka', () => {
		let s = praca(pustyStan(), o(8), 90);
		s = praca(s, o(10), 30);
		const w = widokDnia(s, o(11));
		expect(w.bloki.map((b) => b.stan)).toEqual(['zrobiony', 'zaczety', 'czeka']);
		expect(w.bloki[1].wypelnienie).toBeCloseTo(1 / 3);
	});

	it('blok jest „w toku” tylko w trakcie pracy, po Stop i w przerwie jest zaczęty', () => {
		let s = zacznij(pustyStan(), 'praca', 30, o(8));
		expect(widokDnia(s, o(8, 10)).bloki.map((b) => b.stan)).toEqual(['trwa', 'czeka', 'czeka']);
		s = zacznij(s, 'przerwa', 5, o(8, 30));
		expect(widokDnia(s, o(8, 32)).bloki[0].stan).toBe('zaczety');
		s = zatrzymaj(s, o(8, 35));
		expect(widokDnia(s, o(8, 40)).bloki[0].stan).toBe('zaczety');
	});

	it('odcinek krótszy niż sekunda nie trafia do historii', () => {
		let s = zacznij(pustyStan(), 'praca', 20, o(8));
		s = zacznij(s, 'przerwa', 5, o(8) + 8);
		s = zacznij(s, 'praca', 25, o(8) + 999);
		s = zatrzymaj(s, o(8) + 2000);
		expect(s.dni[kluczDnia(o(8))].odcinki).toEqual([{ rodzaj: 'praca', minuty: 25, start: o(8) + 999, koniec: o(8) + 2000 }]);
		expect(zatrzymaj(zacznij(pustyStan(), 'praca', 20, o(9)), o(9) + 500).dni).toEqual({});
	});

	it('nowy dzień zaczyna od zera zrobionej pracy, wczorajsza zostaje w swoim dniu', () => {
		const s = praca(pustyStan(), o(8), 200);
		expect(widokDnia(s, new Date(2026, 11, 1, 7).getTime())).toMatchObject({ zuzyte: 0, pojemnosc: 270 * min });
		expect(widokDnia(s, o(23)).bloki.map((b) => b.pojemnosc / min)).toEqual([90, 90, 90]);
		expect(widokDnia(s, o(23)).zuzyte).toBe(200 * min);
	});

	it('wyzeruj czyści tylko dzisiaj, historia zostaje', () => {
		let s = praca(pustyStan(), o(8, 0, 29), 60);
		s = praca(s, o(8), 30);
		s = zacznij(s, 'praca', 25, o(10));
		s = wyzeruj(s, o(10, 5));
		expect(widokDnia(s, o(10, 5))).toMatchObject({ zuzyte: 0, dolewki: 0, etap: undefined });
		expect(s.krok).toBeUndefined();
		expect(s.dni['2026-11-29'].odcinki).toHaveLength(1);
	});

	it('tydzień od poniedziałku: kroki, praca, przerwy, ruch i zmęczenie dnia', () => {
		let s = praca(pustyStan(), o(8, 0, 30), 300);
		s = praca(s, o(8, 0, 29), 60);
		const t = tydzien(s, o(9, 0, 30) + 300 * min, 0);
		expect(t[0]).toEqual({ klucz: '2026-11-30', praca: 300 * min, plytka: 0, przerwy: 0, kroki: 0, ruch: { razy: 0, ms: 0 } });
		const zPrzerwa = tydzien(zatrzymaj(zacznij(s, 'przerwa', 10, o(14)), o(14, 12)), o(15), 0);
		expect(zPrzerwa[0]).toMatchObject({ praca: 300 * min, przerwy: 12 * min });
		expect(t.map((d) => d.klucz)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
		const poprzedni = tydzien(s, o(9, 0, 30), -1);
		expect(poprzedni[6]).toMatchObject({ klucz: '2026-11-29', praca: 60 * min });
		let z = zDomknietymKrokiem(zatrzymaj(zacznij(pustyStan(), 'praca', 30, o(8)), o(8, 40)), { start: o(8), koniec: o(8, 40), domkniety: true });
		z = zacznij(z, 'przerwa', 10, o(9));
		z = zatrzymaj(odhaczPrzerwe(z, 'Spacer z Mrówką dookoła bloku', true, o(9, 2)), o(9, 12));
		z = ustawZmeczenie(z, 3, o(18));
		expect(tydzien(z, o(18), 0)[0]).toMatchObject({ kroki: 1, przerwy: 12 * min, ruch: { razy: 1, ms: 12 * min }, zmeczenie: 3 });
	});

	it('poniedziałek tygodnia dla niedzieli to sześć dni wcześniej', () => {
		expect(kluczDnia(poniedzialek(o(12, 0, 29)))).toBe('2026-11-23');
		expect(kluczDnia(poniedzialek(o(12, 0, 30)))).toBe('2026-11-30');
	});

	it('formaty czasu', () => {
		expect(czas(270 * min)).toBe('4 h 30 min');
		expect(czas(180 * min)).toBe('3 h');
		expect(czas(45 * min + 59_000)).toBe('45 min');
		expect(krotko(225 * min + 59_000)).toBe('3:45');
		expect(krotko(0)).toBe('0:00');
	});

	it('dekoduje zapis z etapem, odrzuca nieczytelny', () => {
		const s = zacznij(praca(pustyStan(), o(8), 30), 'przerwa', 5, o(9));
		expect(dekoduj(JSON.stringify(s))).toEqual(s);
		expect(dekoduj(null)).toEqual(pustyStan());
		expect(dekoduj('{"wersja":3,"dni":{}}')).toBeUndefined();
		expect(dekoduj('{"wersja":2,"dni":{"2026-11-30":{"odcinki":[],"dolewki":0,"zmeczenie":6}}}')).toBeUndefined();
		expect(dekoduj('{"wersja":2,"dni":{},"krok":{"cel":"x"}}')).toBeUndefined();
		expect(dekoduj('{')).toBeUndefined();
		expect(dekoduj('{"wersja":1,"dni":{"x":{"odcinki":[],"dolewki":0}}}')).toBeUndefined();
		expect(dekoduj('{"wersja":1,"dni":{},"etap":{"rodzaj":"spanie","minuty":5,"start":1,"zasygnalizowany":false}}')).toBeUndefined();
	});

	describe('pauza', () => {
		it('zamraża odliczanie i bak, wznowienie liczy dalej', () => {
			let s = zacznij(pustyStan(), 'praca', 25, o(8));
			s = wstrzymaj(s, o(8, 10));
			const wPauzie = widokDnia(s, o(8, 40));
			expect(wPauzie.etap).toMatchObject({ pauza: true, uplynelo: 10 * min, zostalo: 15 * min, nadwyzka: 0 });
			expect(wPauzie.zuzyte).toBe(10 * min);
			expect(wPauzie.bloki[0].stan).toBe('zaczety');
			expect(doSygnalu(s, o(9))).toBe(false);
			s = wznow(s, o(8, 40));
			const poWznowieniu = widokDnia(s, o(8, 50));
			expect(poWznowieniu.etap).toMatchObject({ pauza: false, zostalo: 5 * min });
			expect(poWznowieniu.zuzyte).toBe(20 * min);
			expect(poWznowieniu.bloki[0].stan).toBe('trwa');
			expect(doSygnalu(s, o(8, 55))).toBe(true);
		});

		it('odcinki w historii nie obejmują pauzy, stop w pauzie kończy etap', () => {
			let s = zacznij(pustyStan(), 'praca', 30, o(8));
			s = wznow(wstrzymaj(s, o(8, 10)), o(8, 30));
			s = zatrzymaj(wstrzymaj(s, o(8, 35)), o(9));
			expect(s.etap).toBeUndefined();
			const d = s.dni[kluczDnia(o(8))];
			expect(d.odcinki.map((x) => [x.start, x.koniec])).toEqual([[o(8), o(8, 10)], [o(8, 30), o(8, 35)]]);
			expect(d.pauzy).toEqual([{ start: o(8, 10), koniec: o(8, 30) }, { start: o(8, 35), koniec: o(9) }]);
			expect(widokDnia(s, o(10)).zuzyte).toBe(15 * min);
		});

		it('nowy etap w pauzie kończy pauzowany, pauza nie jest przerwą', () => {
			let s = zacznij(pustyStan(), 'praca', 30, o(8));
			s = zacznij(wstrzymaj(s, o(8, 10)), 'przerwa', 5, o(8, 20));
			expect(s.etap).toMatchObject({ rodzaj: 'przerwa', start: o(8, 20) });
			expect(s.dni[kluczDnia(o(8))].odcinki.map((x) => x.rodzaj)).toEqual(['praca']);
			expect(widokDnia(s, o(8, 22)).zuzyte).toBe(10 * min);
		});

		it('pauza bez etapu i drugie wstrzymanie nic nie zmienia', () => {
			expect(wstrzymaj(pustyStan(), o(8))).toEqual(pustyStan());
			const s = wstrzymaj(zacznij(pustyStan(), 'praca', 20, o(8)), o(8, 5));
			expect(wstrzymaj(s, o(8, 9))).toEqual(s);
			expect(wznow(pustyStan(), o(8))).toEqual(pustyStan());
		});

		it('dekoduje zapis z pauzą, odrzuca zepsute pola pauzy', () => {
			const s = wstrzymaj(wznow(wstrzymaj(zacznij(pustyStan(), 'praca', 20, o(8)), o(8, 5)), o(8, 9)), o(8, 12));
			expect(dekoduj(JSON.stringify(s))).toEqual(s);
			expect(dekoduj('{"wersja":1,"dni":{},"etap":{"rodzaj":"praca","minuty":5,"start":1,"zasygnalizowany":false,"pauzaOd":"x"}}')).toBeUndefined();
			expect(dekoduj('{"wersja":1,"dni":{"2026-11-30":{"odcinki":[],"dolewki":0,"pauzy":[{"start":1}]}}}')).toBeUndefined();
		});
	});

	describe('poprawBlok', () => {
		const pracaBlokow = (s: Stan, teraz: number) => widokDnia(s, teraz).bloki.map((b) => Math.round(b.praca / min));

		it('blok 1 ustawiony na 80 min: dopisuje brakującą pracę kończącą się teraz', () => {
			const s = poprawBlok(praca(pustyStan(), o(8), 60), 0, 80 * min, o(10));
			expect(widokDnia(s, o(10)).zuzyte).toBe(80 * min);
			expect(pracaBlokow(s, o(10))).toEqual([80, 0, 0]);
			expect(s.dni[kluczDnia(o(8))].odcinki.at(-1)).toEqual({ rodzaj: 'praca', minuty: 20, start: o(9, 40), koniec: o(10) });
			expect(dekoduj(JSON.stringify(s))).toEqual(s);
		});

		it('zmniejszenie pracy przycina najpóźniejszą pracę, przerwy zostają', () => {
			let s = praca(pustyStan(), o(8), 30);
			s = zatrzymaj(zacznij(s, 'przerwa', 5, o(8, 30)), o(8, 35));
			s = praca(s, o(8, 35), 30);
			const po = poprawBlok(s, 0, 20 * min, o(10));
			expect(widokDnia(po, o(10)).zuzyte).toBe(20 * min);
			expect(po.dni[kluczDnia(o(8))].odcinki.map((x) => [x.rodzaj, (x.koniec - x.start) / min])).toEqual([
				['praca', 20],
				['przerwa', 5]
			]);
		});

		it('zwiększenie i zmniejszenie pracy w tym samym bloku', () => {
			const s = praca(pustyStan(), o(8), 85);
			expect(pracaBlokow(poprawBlok(s, 0, 80 * min, o(10)), o(10))[0]).toBe(80);
			expect(pracaBlokow(poprawBlok(s, 0, 60 * min, o(10)), o(10))[0]).toBe(60);
		});

		it('blok 2 bez pracy to pełny blok 1 i nic dalej', () => {
			const s = poprawBlok(praca(pustyStan(), o(8), 120), 1, 0, o(11));
			expect(pracaBlokow(s, o(11))).toEqual([120, 0, 0]);
			expect(widokDnia(poprawBlok(pustyStan(), 0, 0, o(8)), o(8)).zuzyte).toBe(0);
			const zPustego = poprawBlok(praca(pustyStan(), o(8), 40), 1, 0, o(10));
			expect(widokDnia(zPustego, o(10)).bloki.map((b) => [b.stan, b.praca / min])).toEqual([
				['zrobiony', 90],
				['czeka', 0],
				['czeka', 0]
			]);
		});

		it('praca równa pojemności zamyka blok bez nadwyżki, blok 2 zostaje pusty', () => {
			const s = poprawBlok(praca(pustyStan(), o(8), 40), 0, 90 * min, o(10));
			expect(pracaBlokow(s, o(10))).toEqual([90, 0, 0]);
			expect(widokDnia(s, o(10)).bloki.map((b) => b.stan)).toEqual(['zrobiony', 'czeka', 'czeka']);
			expect(widokDnia(s, o(10)).bloki.map((b) => b.pojemnosc / min)).toEqual([90, 90, 90]);
		});

		it('extra blok, minuty spoza zakresu przycięte do 0–pojemności, Tydzień liczy poprawiony czas', () => {
			const zDolewka = (s: Stan): Stan => ({ ...s, dni: { ...s.dni, [kluczDnia(o(12))]: { ...s.dni[kluczDnia(o(12))], dolewki: 1 } } });
			const s = poprawBlok(zDolewka(praca(pustyStan(), o(8), 30)), 3, 120 * min, o(12));
			expect(widokDnia(s, o(12)).zuzyte).toBe(360 * min);
			expect(pracaBlokow(s, o(12))).toEqual([90, 90, 90, 90]);
			expect(tydzien(poprawBlok(s, 0, -5 * min, o(12)), o(12), 0).find((d) => d.klucz === kluczDnia(o(12)))!.praca).toBe(0);
			expect(poprawBlok(s, 7, 10 * min, o(12))).toEqual(s);
		});

		it('po 20:00 dopisana praca kończy się o 20:00, w granicach dnia', () => {
			const s = poprawBlok(praca(pustyStan(), o(18), 30), 0, 90 * min, o(21));
			expect(s.dni[kluczDnia(o(18))].odcinki.at(-1)).toMatchObject({ start: o(19), koniec: o(20) });
			expect(korekta(praca(pustyStan(), o(18), 30), 0, 90 * min, o(21))).toHaveProperty('stan');
		});

		it('po 20:00 praca dopisana na już zajęty czas przed 20:00: komunikat zamiast podwójnej pracy', () => {
			const s = zatrzymaj(zacznij(pustyStan(), 'praca', 0, o(19)), o(19, 50));
			expect(korekta(s, 0, 90 * min, o(21))).toEqual({ blad: 'Do 20:00 nie ma już miejsca · wpisz mniej' });
			expect(poprawBlok(s, 0, 60 * min, o(21)).dni[kluczDnia(o(19))].odcinki.at(-1)).toMatchObject({ start: o(19, 50), koniec: o(20) });
			expect(korekta(zatrzymaj(zacznij(pustyStan(), 'praca', 0, o(9)), o(9, 50)), 0, 90 * min, o(10))).toHaveProperty('stan');
		});

		it('praca, która nie zmieści się od 5:00 albo w 8 h obecności: komunikat zamiast zapisu', () => {
			const rano = pustyStan();
			expect(korekta(rano, 0, 30 * min, o(4, 50))).toEqual({ blad: 'Przed 5:00 praca się nie liczy · wpisz mniej' });
			expect(poprawBlok(rano, 0, 30 * min, o(4, 50))).toBe(rano);
			expect(korekta(rano, 0, 60 * min, o(5, 50))).toEqual({ blad: 'Przed 5:00 praca się nie liczy · wpisz mniej' });
			expect(korekta(rano, 0, 50 * min, o(5, 50))).toHaveProperty('stan');
			const dlugiDzien = zatrzymaj(zacznij(pustyStan(), 'plytka', 0, o(8)), o(15, 30));
			expect(korekta(dlugiDzien, 0, 60 * min, o(16, 30))).toEqual({ blad: 'Ponad 8 h obecności · wpisz mniej' });
			expect(poprawBlok(dlugiDzien, 0, 60 * min, o(16, 30))).toBe(dlugiDzien);
			expect(korekta(dlugiDzien, 0, 30 * min, o(16, 30))).toHaveProperty('stan');
			expect(korekta(praca(pustyStan(), o(8), 90), 0, 20 * min, o(23))).toHaveProperty('stan');
		});

		it('bez odcinków krótszych niż 1 s: okruch sekund dolicza do ostatniej pracy', () => {
			const dlugosc = (s: Stan) => s.dni[kluczDnia(o(8))].odcinki.map((x) => x.koniec - x.start);
			const s = zatrzymaj(zacznij(praca(pustyStan(), o(8), 30), 'praca', 30, o(8, 40)), o(8, 40) + 49 * min + 59_700);
			const wiecej = poprawBlok(s, 0, 80 * min, o(10));
			expect(widokDnia(wiecej, o(10)).zuzyte).toBe(80 * min);
			expect(dlugosc(wiecej)).toEqual([30 * min, 50 * min]);
			let r = zatrzymaj(zacznij(pustyStan(), 'praca', 30, o(8)), o(8, 30) - 500);
			r = zatrzymaj(zacznij(r, 'praca', 30, o(8, 31)), o(8, 31) + 1000);
			r = praca(r, o(8, 35), 10);
			const mniej = poprawBlok(r, 0, 30 * min, o(10));
			expect(widokDnia(mniej, o(10)).zuzyte).toBe(30 * min);
			expect(dlugosc(mniej)).toEqual([30 * min]);
		});

		it('w trakcie etapu albo pauzy nic nie zmienia, ostatni wybór zostaje', () => {
			const trwa = zacznij(praca(pustyStan(), o(8), 30), 'praca', 25, o(9));
			expect(poprawBlok(trwa, 0, 80 * min, o(9, 5))).toEqual(normalizuj(trwa, o(9, 5)));
			const pauza = wstrzymaj(trwa, o(9, 5));
			expect(poprawBlok(pauza, 0, 80 * min, o(9, 10))).toEqual(pauza);
			const po = poprawBlok(zatrzymaj(trwa, o(9, 10)), 0, 80 * min, o(9, 20));
			expect(po.ostatni).toEqual({ rodzaj: 'praca', minuty: 25 });
		});
	});
});

describe('migracja zapisu', () => {
	it('zapis wersji 1 wczytuje się jako wersja 2 bez utraty danych', () => {
		const v1 = { wersja: 1, dni: { '2026-11-30': { odcinki: [{ rodzaj: 'praca', minuty: 30, start: o(8), koniec: o(8, 30) }], dolewki: 1, pauzy: [] } }, ostatni: { rodzaj: 'praca', minuty: 30 } };
		const s = dekoduj(JSON.stringify(v1))!;
		expect(s).toEqual({ ...v1, wersja: 2 });
		expect(widokDnia(s, o(9)).zuzyte).toBe(30 * min);
		expect(dekoduj(JSON.stringify(s))).toEqual(s);
	});
});

describe('kroki ze starego zapisu', () => {
	it('start pracy nie otwiera kroku', () => {
		let s = zacznij(pustyStan(), 'praca', 30, o(8));
		s = zatrzymaj(zacznij(s, 'przerwa', 5, o(8, 30)), o(8, 35));
		s = zacznij(s, 'praca', 0, o(9));
		expect(s.krok).toBeUndefined();
		expect(s.dni[kluczDnia(o(8))].kroki).toBeUndefined();
	});

	it('otwarty krok z celem wczytuje się i zamyka jako niedomknięty przy starcie Głębokiej, przerwa go nie rusza', () => {
		const stary = zKrokiem(zatrzymaj(zacznij(pustyStan(), 'praca', 30, o(8)), o(8, 20)), { start: o(8), cel: 'PR', notatka: 'testy' });
		expect(dekoduj(JSON.stringify(stary))).toEqual(stary);
		expect(zacznij(stary, 'przerwa', 5, o(8, 30)).krok).toEqual({ start: o(8), cel: 'PR', notatka: 'testy' });
		const s = zacznij(stary, 'praca', 0, o(9));
		expect(s.krok).toBeUndefined();
		expect(s.dni[kluczDnia(o(8))].kroki).toEqual([{ start: o(8), cel: 'PR', notatka: 'testy', koniec: o(8, 20), domkniety: false }]);
		expect(s.etap?.rodzaj).toBe('praca');
	});

	it('krok z poprzedniego dnia zamyka się w swoim dniu', () => {
		const stary = zKrokiem(zatrzymaj(zacznij(pustyStan(), 'praca', 30, o(16)), o(16, 50)), { start: o(16), cel: 'Y' });
		const jutro = new Date(2026, 11, 1, 8).getTime();
		const s = zacznij(stary, 'praca', 30, jutro);
		expect(s.dni['2026-11-30'].kroki).toEqual([{ start: o(16), cel: 'Y', koniec: o(16, 50), domkniety: false }]);
		expect(s.krok).toBeUndefined();
	});

	it('wznowienie pauzy pracy zamyka stary krok i nie otwiera nowego', () => {
		const stara: Stan = { wersja: 2, dni: {}, etap: { rodzaj: 'praca', minuty: 30, start: o(8), liczonyOd: o(8, 10), pauzaOd: o(8, 10), zasygnalizowany: false } };
		expect(wznow(stara, o(8, 20)).krok).toBeUndefined();
		const s = wznow({ ...stara, krok: { start: o(8) } }, o(8, 20));
		expect(s.krok).toBeUndefined();
		expect(s.etap?.pauzaOd).toBeUndefined();
		expect(s.dni[kluczDnia(o(8))].kroki).toEqual([{ start: o(8), koniec: o(8), domkniety: false }]);
	});
});

describe('przerwy odhaczone i zmęczenie', () => {
	it('odhaczenie zapisuje propozycję przy przerwie, drugie nadpisuje, cofnięcie usuwa; poza przerwą nic', () => {
		let s = zacznij(pustyStan(), 'przerwa', 5, o(8));
		s = odhaczPrzerwe(s, '10 pompek', true, o(8, 1));
		s = odhaczPrzerwe(s, 'Okno i 10 oddechów', false, o(8, 2));
		expect(s.dni[kluczDnia(o(8))].zrobione).toEqual([{ start: o(8), nazwa: 'Okno i 10 oddechów', ruch: false }]);
		expect(cofnijOdhaczenie(s).dni[kluczDnia(o(8))].zrobione).toEqual([]);
		const praca30 = zacznij(pustyStan(), 'praca', 30, o(8));
		expect(odhaczPrzerwe(praca30, 'x', true, o(8, 1))).toBe(praca30);
	});

	it('ruch dziś: liczba odhaczonych przerw z ruchem i ich czas, także trwającej', () => {
		let s = zacznij(pustyStan(), 'przerwa', 5, o(8));
		s = odhaczPrzerwe(s, '10 pompek', true, o(8, 1));
		s = zacznij(s, 'praca', 30, o(8, 6));
		s = zacznij(s, 'przerwa', 10, o(8, 40));
		s = odhaczPrzerwe(s, 'Okno', false, o(8, 41));
		expect(ruchDzisiaj(s, o(8, 45))).toEqual({ razy: 1, ms: 6 * min });
		s = zacznij(s, 'przerwa', 15, o(8, 50));
		s = odhaczPrzerwe(s, 'Spacer', true, o(8, 51));
		expect(ruchDzisiaj(s, o(9))).toEqual({ razy: 2, ms: 16 * min });
	});

	it('zmęczenie 1–5 na dzień, poza zakresem bez zmian', () => {
		const s = ustawZmeczenie(pustyStan(), 4, o(18));
		expect(s.dni[kluczDnia(o(18))].zmeczenie).toBe(4);
		expect(ustawZmeczenie(s, 6, o(18))).toBe(s);
		expect(ustawZmeczenie(s, 2, o(19)).dni[kluczDnia(o(18))].zmeczenie).toBe(2);
	});
});

describe('limit obecności 8 h i koniec liczenia o 20:00', () => {
	const odcinkiZ = (s: Stan, dzien = 30) => s.dni[kluczDnia(o(12, 0, dzien))]?.odcinki ?? [];

	it('trwający etap kończy się o 20:00, także liczony dopiero następnego dnia', () => {
		const s = zacznij(praca(pustyStan(), o(13), 60), 'plytka', 0, o(17));
		expect(normalizuj(s, o(19, 59)).etap).toBeDefined();
		const rano = normalizuj(s, new Date(2026, 11, 1, 9).getTime());
		expect(rano.etap).toBeUndefined();
		expect(odcinkiZ(rano).at(-1)).toMatchObject({ rodzaj: 'plytka', start: o(17), koniec: o(20) });
		expect(rano.dni['2026-12-01']).toBeUndefined();
	});

	it('po 20:00 nowy etap nie startuje i komunikat mówi dlaczego', () => {
		expect(komunikatLimitu(pustyStan(), o(19, 59))).toBeUndefined();
		const s = zacznij(pustyStan(), 'praca', 0, o(20, 30));
		expect(s.etap).toBeUndefined();
		expect(s.krok).toBeUndefined();
		expect(komunikatLimitu(s, o(20, 30))).toBe('Po 20:00 czas się nie liczy');
	});

	it('po 8 h obecności od pierwszego startu etap kończy się sam dokładnie na granicy, przerwy i płytka się wliczają', () => {
		let s = zacznij(pustyStan(), 'praca', 0, o(8));
		s = zacznij(s, 'przerwa', 10, o(9));
		s = zacznij(s, 'plytka', 0, o(9, 10));
		expect(normalizuj(s, o(15, 59)).etap).toBeDefined();
		const po = normalizuj(s, o(17));
		expect(po.etap).toBeUndefined();
		expect(odcinkiZ(po).at(-1)).toMatchObject({ rodzaj: 'plytka', koniec: o(16) });
	});

	it('czas po Stop przesuwa granicę 8 h', () => {
		let s = zatrzymaj(zacznij(pustyStan(), 'praca', 0, o(8)), o(10));
		s = zacznij(s, 'plytka', 0, o(11));
		expect(odcinkiZ(normalizuj(s, o(18))).at(-1)).toMatchObject({ start: o(11), koniec: o(17) });
	});

	it('po pełnych 8 h nowy etap nie startuje, komunikat o końcu dnia', () => {
		const s = praca(pustyStan(), o(8), 8 * 60);
		expect(zacznij(s, 'przerwa', 5, o(16, 30)).etap).toBeUndefined();
		expect(komunikatLimitu(s, o(16, 30))).toBe('8 h obecności · koniec dnia');
		expect(komunikatLimitu(zacznij(pustyStan(), 'praca', 0, o(9)), o(9, 30))).toBeUndefined();
	});

	it('przed 5:00 nic nie startuje i komunikat mówi dlaczego', () => {
		const s = zacznij(pustyStan(), 'praca', 0, o(4, 59));
		expect(s.etap).toBeUndefined();
		expect(komunikatLimitu(s, o(4, 59))).toBe('Przed 5:00 czas się nie liczy');
		expect(zacznij(pustyStan(), 'praca', 0, o(5)).etap).toBeDefined();
	});

	it('po samym końcu etapu na granicy otwarty krok zamyka się jako niedomknięty; po ręcznym Stop zostaje do następnego dnia', () => {
		let s = zKrokiem(zacznij(pustyStan(), 'praca', 0, o(19)), { start: o(19), cel: 'PR' });
		expect(normalizuj(zatrzymaj(s, o(19, 30)), o(19, 40)).krok).toEqual({ start: o(19), cel: 'PR' });
		s = normalizuj(s, o(20, 10));
		expect(s.krok).toBeUndefined();
		expect(s.dni[kluczDnia(o(19))].kroki).toEqual([{ start: o(19), cel: 'PR', koniec: o(20), domkniety: false }]);
		const poStop = normalizuj(zatrzymaj(zKrokiem(zacznij(pustyStan(), 'praca', 0, o(19)), { start: o(19), cel: 'PR' }), o(19, 50)), o(20, 10));
		expect(poStop.krok).toEqual({ start: o(19), cel: 'PR' });
		expect(normalizuj(poStop, new Date(2026, 11, 1, 8).getTime()).krok).toBeUndefined();
	});

	it('pauza też kończy się na granicy', () => {
		const s = wstrzymaj(zacznij(pustyStan(), 'praca', 0, o(18)), o(19));
		const po = normalizuj(s, o(21));
		expect(po.etap).toBeUndefined();
		expect(po.dni[kluczDnia(o(18))].pauzy).toEqual([{ start: o(19), koniec: o(20) }]);
	});

	describe('etap zapomniany na weekend', () => {
		const pt = (godzina: number, minuta = 0) => new Date(2026, 11, 11, godzina, minuta).getTime();
		const polnoc = (dzien: number) => new Date(2026, 11, dzien).getTime();
		const poniedzialek = new Date(2026, 11, 14, 9).getTime();

		it('bez zapisu po drodze kończy się w piątek o 20:00, poniedziałek pusty', () => {
			const s = zacznij(praca(pustyStan(), pt(9), 4 * 60), 'praca', 0, pt(17));
			const po = normalizuj(s, poniedzialek);
			expect(po.etap).toBeUndefined();
			expect(po.dni['2026-12-11'].odcinki.at(-1)).toMatchObject({ start: pt(17), koniec: pt(20) });
			expect(Object.keys(po.dni)).toEqual(['2026-12-11']);
		});

		it('zapis pocięty o północy przez starą wersję: po wczytaniu weekend znika, piątek przycięty do 8 h', () => {
			const stary: Stan = {
				wersja: 2,
				dni: {
					'2026-12-11': { odcinki: [{ rodzaj: 'praca', minuty: 0, start: pt(9), koniec: polnoc(12) }], dolewki: 0 },
					'2026-12-12': { odcinki: [{ rodzaj: 'praca', minuty: 0, start: polnoc(12), koniec: polnoc(13) }], dolewki: 0 },
					'2026-12-13': { odcinki: [{ rodzaj: 'praca', minuty: 0, start: polnoc(13), koniec: polnoc(14) }], dolewki: 0 }
				},
				etap: { rodzaj: 'praca', minuty: 0, start: pt(9), liczonyOd: polnoc(14), zasygnalizowany: false }
			};
			const po = normalizuj(dekoduj(JSON.stringify(stary))!, poniedzialek);
			expect(po.etap).toBeUndefined();
			expect(po.dni['2026-12-11'].odcinki).toEqual([{ rodzaj: 'praca', minuty: 0, start: pt(9), koniec: pt(17) }]);
			expect(po.dni['2026-12-12'].odcinki).toEqual([]);
			expect(po.dni['2026-12-13'].odcinki).toEqual([]);
			expect(po.dni['2026-12-14']).toBeUndefined();
			expect(tydzien(po, poniedzialek, -1).map((d) => d.praca / min)).toEqual([0, 0, 0, 0, 480, 0, 0]);
		});

		it('odpoczynek zamknięty już przez starą wersję w poniedziałek 9:19: dziś pusto, piątek do 8 h, krok „Start” zamknięty', () => {
			const zapis: Stan = {
				wersja: 2,
				dni: {
					'2026-12-11': { odcinki: [{ rodzaj: 'przerwa', minuty: 10, start: pt(9), koniec: polnoc(12) }], dolewki: 0 },
					'2026-12-12': { odcinki: [{ rodzaj: 'przerwa', minuty: 10, start: polnoc(12), koniec: polnoc(13) }], dolewki: 0 },
					'2026-12-13': { odcinki: [{ rodzaj: 'przerwa', minuty: 10, start: polnoc(13), koniec: polnoc(14) }], dolewki: 0 },
					'2026-12-14': { odcinki: [{ rodzaj: 'przerwa', minuty: 10, start: polnoc(14), koniec: new Date(2026, 11, 14, 9, 19).getTime() }], dolewki: 0 }
				},
				krok: { start: pt(8, 30), cel: 'Start' }
			};
			const teraz = new Date(2026, 11, 14, 9, 47).getTime();
			const po = normalizuj(dekoduj(JSON.stringify(zapis))!, teraz);
			expect(po.dni['2026-12-14'].odcinki).toEqual([]);
			expect(po.dni['2026-12-11'].odcinki).toEqual([{ rodzaj: 'przerwa', minuty: 10, start: pt(9), koniec: pt(17) }]);
			expect(po.krok).toBeUndefined();
			expect(po.dni['2026-12-11'].kroki).toEqual([{ start: pt(8, 30), cel: 'Start', koniec: pt(8, 30), domkniety: false }]);
			expect(komunikatLimitu(po, teraz)).toBeUndefined();
			expect(zacznij(po, 'praca', 0, teraz).etap).toMatchObject({ start: teraz });
		});

		it('jedna noc: etap trwający od północy wraca do piątku 20:00', () => {
			const stary: Stan = {
				wersja: 2,
				dni: { '2026-12-11': { odcinki: [{ rodzaj: 'plytka', minuty: 0, start: pt(17), koniec: polnoc(12) }], dolewki: 0 } },
				etap: { rodzaj: 'plytka', minuty: 0, start: pt(17), liczonyOd: polnoc(12), zasygnalizowany: false }
			};
			const po = normalizuj(dekoduj(JSON.stringify(stary))!, new Date(2026, 11, 12, 9).getTime());
			expect(po.etap).toBeUndefined();
			expect(po.dni['2026-12-11'].odcinki).toEqual([{ rodzaj: 'plytka', minuty: 0, start: pt(17), koniec: pt(20) }]);
			expect(po.dni['2026-12-12']).toBeUndefined();
		});

		it('dawna praca przez północ, skończona przed 5:00, zostaje bez zmian', () => {
			const noc: Stan = {
				wersja: 2,
				dni: {
					'2026-12-11': { odcinki: [{ rodzaj: 'praca', minuty: 0, start: pt(23), koniec: polnoc(12) }], pauzy: [{ start: pt(22), koniec: pt(23) }], dolewki: 0 },
					'2026-12-12': { odcinki: [{ rodzaj: 'praca', minuty: 0, start: polnoc(12), koniec: polnoc(12) + 60 * min }], dolewki: 0 }
				}
			};
			expect(dekoduj(JSON.stringify(noc))).toEqual(noc);
		});

		it('pocięta pauza po wczytaniu kończy się w piątek o 20:00', () => {
			const stary: Stan = {
				wersja: 2,
				dni: {
					'2026-12-11': { odcinki: [{ rodzaj: 'praca', minuty: 0, start: pt(19), koniec: pt(19, 30) }], pauzy: [{ start: pt(19, 30), koniec: polnoc(12) }], dolewki: 0 },
					'2026-12-12': { odcinki: [], pauzy: [{ start: polnoc(12), koniec: polnoc(13) }], dolewki: 0 }
				},
				etap: { rodzaj: 'praca', minuty: 0, start: pt(19), liczonyOd: polnoc(13), pauzaOd: polnoc(13), wstrzymane: 100, zasygnalizowany: false }
			};
			const po = normalizuj(dekoduj(JSON.stringify(stary))!, poniedzialek);
			expect(po.etap).toBeUndefined();
			expect(po.dni['2026-12-11'].pauzy).toEqual([{ start: pt(19, 30), koniec: pt(20) }]);
			expect(po.dni['2026-12-12'].pauzy).toEqual([]);
		});
	});
});
