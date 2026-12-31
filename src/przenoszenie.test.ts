import { describe, expect, it } from 'vitest';
import { dekoduj, pustyStan, wstrzymaj, zacznij, zatrzymaj, type Stan } from './bak';
import { przelaczSilowy, przelaczStoper, pusteNawyki } from './nawyki';
import { dodajPosilek } from './posilki';
import { BLEDY, MAKS_ZNAKOW, nawykiPoWklejeniu, opisDanych, opisNawykowPaczki, odczytaj, PREFIKS, zakoduj, type Paczka } from './przenoszenie';

const min = 60_000;
const o = (godzina: number, minuta = 0, dzien = 30) => new Date(2026, 10, dzien, godzina, minuta).getTime();

function dzienPracy(): Stan {
	let s = zatrzymaj(zacznij(pustyStan(), 'praca', 30, o(8, 0, 28)), o(9, 0, 28));
	s = zatrzymaj(zacznij(s, 'praca', 25, o(8)), o(8, 25));
	s = zatrzymaj(zacznij(s, 'przerwa', 5, o(8, 25)), o(8, 30));
	return zatrzymaj(zacznij(s, 'praca', 30, o(8, 30)), o(9, 15));
}

const DZIENNIK = JSON.stringify({ wersja: 1, dni: { '2026-11-30': { dopisane: [o(9)], skrocone: [] } } });
const base64 = (tekst: string) => btoa(String.fromCharCode(...new TextEncoder().encode(tekst)));

describe('przenoszenie danych', () => {
	it('round-trip: stan i dziennik wracają bajt w bajt', () => {
		const stan = JSON.stringify(dzienPracy());
		const tekst = zakoduj({ stan, dziennik: DZIENNIK });
		expect(tekst.startsWith(PREFIKS)).toBe(true);
		const wynik = odczytaj(tekst);
		expect(wynik).toEqual({ ok: true, paczka: { stan, dziennik: DZIENNIK }, stan: dekoduj(stan) });
	});

	it('bez dziennika paczka nie ma klucza dziennik', () => {
		const stan = JSON.stringify(dzienPracy());
		const wynik = odczytaj(zakoduj({ stan }));
		expect(wynik.ok && Object.keys(wynik.paczka)).toEqual(['stan']);
	});

	it('znosi spacje i złamania linii wstawione przez komunikator', () => {
		const stan = JSON.stringify(dzienPracy());
		const tekst = zakoduj({ stan });
		const polamany = `  ${tekst.slice(0, 20)}\n${tekst.slice(20, 50)} \r\n${tekst.slice(50)}\n`;
		expect(odczytaj(polamany)).toMatchObject({ ok: true, paczka: { stan } });
	});

	it('zły prefiks', () => {
		const tekst = zakoduj({ stan: JSON.stringify(dzienPracy()) });
		expect(odczytaj(tekst.replace(PREFIKS, 'RYTM2:'))).toEqual({ ok: false, blad: BLEDY.prefiks });
		expect(odczytaj(JSON.stringify(dzienPracy()))).toEqual({ ok: false, blad: BLEDY.prefiks });
		expect(odczytaj('   ')).toEqual({ ok: false, blad: BLEDY.pusty });
	});

	it('uszkodzony base64 albo JSON', () => {
		const tekst = zakoduj({ stan: JSON.stringify(dzienPracy()) });
		expect(odczytaj(tekst.slice(0, -3))).toEqual({ ok: false, blad: BLEDY.uszkodzony });
		expect(odczytaj(`${PREFIKS}ab$d`)).toEqual({ ok: false, blad: BLEDY.uszkodzony });
		expect(odczytaj(PREFIKS + base64('{"stan":'))).toEqual({ ok: false, blad: BLEDY.uszkodzony });
		expect(odczytaj(PREFIKS + btoa('{"stan":"\xff"}'))).toEqual({ ok: false, blad: BLEDY.uszkodzony });
		expect(odczytaj(PREFIKS + base64('[1]'))).toEqual({ ok: false, blad: BLEDY.uszkodzony });
	});

	it('zły kształt: stan, którego loader nie przyjmie, albo dziennik bez wersji', () => {
		const paczka = (w: unknown) => PREFIKS + base64(JSON.stringify(w));
		const zlyOdcinek = { wersja: 1, dni: { '2026-11-30': { odcinki: [{ rodzaj: 'spanie', minuty: 1, start: 0, koniec: 1 }], dolewki: 0 } } };
		expect(odczytaj(paczka({ stan: JSON.stringify(zlyOdcinek) }))).toEqual({ ok: false, blad: BLEDY.ksztalt });
		expect(odczytaj(paczka({ stan: JSON.stringify({ wersja: 3, dni: {} }) }))).toEqual({ ok: false, blad: BLEDY.ksztalt });
		expect(odczytaj(paczka({ stan: { wersja: 1, dni: {} } }))).toEqual({ ok: false, blad: BLEDY.ksztalt });
		expect(odczytaj(paczka({ stan: 'nie json' }))).toEqual({ ok: false, blad: BLEDY.ksztalt });
		expect(odczytaj(paczka({ stan: JSON.stringify(pustyStan()), dziennik: '{"dni":{}}' }))).toEqual({ ok: false, blad: BLEDY.ksztalt });
		expect(odczytaj(paczka({ stan: JSON.stringify(pustyStan()), dziennik: 5 }))).toEqual({ ok: false, blad: BLEDY.ksztalt });
	});

	it('za długi tekst odrzuca bez dekodowania', () => {
		expect(odczytaj(PREFIKS + 'A'.repeat(MAKS_ZNAKOW))).toEqual({ ok: false, blad: BLEDY.zaDlugi });
	});

	it('etap w toku i pauza przechodzą bez zmian', () => {
		const wToku = zacznij(dzienPracy(), 'praca', 25, o(9, 50));
		const wPauzie = wstrzymaj(wToku, o(9, 55));
		for (const s of [wToku, wPauzie]) {
			const stan = JSON.stringify(s);
			const wynik = odczytaj(zakoduj({ stan }));
			expect(wynik).toMatchObject({ ok: true, paczka: { stan } });
			expect(wynik.ok && wynik.stan.etap).toEqual(s.etap);
		}
	});

	it('podgląd: ostatni dzień, jego praca z etapem w toku i liczba dni', () => {
		expect(opisDanych(dzienPracy(), o(12))).toBe('dzień 30.11, praca 1:10, 2 dni historii');
		const wToku = zacznij(dzienPracy(), 'praca', 25, o(11));
		expect(opisDanych(wToku, o(11, 20))).toBe('dzień 30.11, praca 1:30, 2 dni historii, etap w toku');
		expect(opisDanych(wstrzymaj(wToku, o(11, 20)), o(11, 50))).toBe('dzień 30.11, praca 1:30, 2 dni historii, etap w pauzie');
		expect(opisDanych(zacznij(pustyStan(), 'praca', 20, o(8)), o(8, 5))).toBe('dzień 30.11, praca 0:05, 1 dzień historii, etap w toku');
		expect(opisDanych(pustyStan(), o(8))).toBe('brak zapisanych dni');
	});

	it('czytanie i ruch jadą w paczce, stara paczka ich nie ma, uszkodzone odrzucają całość', () => {
		const stan = JSON.stringify(dzienPracy());
		const nawyki = przelaczSilowy(pusteNawyki(), o(9));
		expect(odczytaj(zakoduj({ stan, nawyki: JSON.stringify(nawyki) }))).toMatchObject({ ok: true, nawyki });
		expect(odczytaj(zakoduj({ stan }))).not.toHaveProperty('nawyki');
		expect(odczytaj(zakoduj({ stan, nawyki: '{"wersja":9}' }))).toEqual({ ok: false, blad: BLEDY.ksztalt });
	});

	it('opis paczki mówi, co stanie się z czytaniem i ruchem', () => {
		const pelne = przelaczStoper(przelaczSilowy(pusteNawyki(), o(9, 0, 29)), 'bieg', o(9));
		expect(opisNawykowPaczki({ nawyki: pelne }, pusteNawyki())).toBe(', czytanie, ruch i posiłki: 2 dni');
		expect(opisNawykowPaczki({}, pelne)).toBe(', czytanie, ruch i posiłki bez zmian');
		expect(opisNawykowPaczki({ nawyki: pusteNawyki() }, pelne)).toBe(', czytanie, ruch i posiłki: brak');
		expect(opisNawykowPaczki({}, pusteNawyki())).toBe('');
	});

	it('paczka z apki bez posiłków zostawia posiłki z urządzenia, nowa zastępuje je swoimi', () => {
		const stan = JSON.stringify(pustyStan());
		const tutaj = dodajPosilek(pusteNawyki(), o(9));
		const zPaczki = przelaczSilowy(pusteNawyki(), o(10));
		const wczytaj = (paczka: Paczka) => {
			const wynik = odczytaj(zakoduj(paczka));
			if (!wynik.ok) throw new Error(wynik.blad);
			return wynik;
		};
		const stara = wczytaj({ stan, nawyki: JSON.stringify(zPaczki) });
		expect(nawykiPoWklejeniu(stara, tutaj)).toEqual(dodajPosilek(zPaczki, o(9)));
		expect(opisNawykowPaczki(stara, tutaj)).toBe(', czytanie i ruch: 1 dzień, posiłki bez zmian');
		const nowa = wczytaj({ stan, nawyki: JSON.stringify(zPaczki), posilki: true });
		expect(nawykiPoWklejeniu(nowa, tutaj)).toEqual(zPaczki);
		expect(nawykiPoWklejeniu(wczytaj({ stan }), tutaj)).toBe(tutaj);
		expect(nawykiPoWklejeniu(wczytaj({ stan, nawyki: JSON.stringify(tutaj), posilki: true }), zPaczki)).toEqual(tutaj);
	});
});
