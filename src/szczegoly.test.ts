import { describe, expect, it } from 'vitest';
import { poprawBlok, pustyStan, wstrzymaj, wznow, zacznij, zatrzymaj, type Stan } from './bak';
import { dekodujDziennik, pustyDziennik, zKorekta } from './dziennik';
import { opisPozycji, szczegolyBlokow, zakres, zakresBloku } from './szczegoly';

const min = 60_000;
const o = (godzina: number, minuta = 0) => new Date(2026, 10, 30, godzina, minuta).getTime();

function praca(stan: Stan, od: number, minuty: number): Stan {
	return zatrzymaj(zacznij(stan, 'praca', 30, od), od + minuty * min);
}

const opis = (s: Stan, dziennik = pustyDziennik(), teraz = o(18)) =>
	szczegolyBlokow(s, dziennik, teraz).map((b) => ({
		zakres: zakresBloku(b),
		praca: b.praca / min,
		przerwy: b.przerwy / min,
		pozycje: b.pozycje.map((p) => `${p.rodzaj} ${zakres(p.start, p.koniec)}${p.korekta ? ` ${p.korekta}` : ''}`)
	}));

describe('szczegóły bloków', () => {
	it('blok w jednym etapie: start i koniec to początek i 90. minuta pracy', () => {
		const s = praca(pustyStan(), o(9, 5), 90);
		expect(opis(s)).toEqual([{ zakres: '9:05–10:35', praca: 90, przerwy: 0, pozycje: ['praca 9:05–10:35'] }]);
	});

	it('etap, który przekroczył 90 min, zostaje cały w bloku i kończy go; przerwy idą do bloku, w którym się zaczęły', () => {
		let s = praca(pustyStan(), o(8), 60);
		s = zatrzymaj(zacznij(s, 'przerwa', 10, o(9)), o(9, 10));
		s = praca(s, o(9, 10), 50);
		s = zatrzymaj(zacznij(s, 'przerwa', 25, o(10)), o(10, 25));
		s = praca(s, o(10, 25), 20);
		const [pierwszy, drugi] = opis(s);
		expect(pierwszy).toEqual({ zakres: '8:00–10:00', praca: 110, przerwy: 35, pozycje: ['praca 8:00–9:00', 'przerwa 9:00–9:10', 'praca 9:10–10:00', 'przerwa 10:00–10:25'] });
		expect(drugi).toEqual({ zakres: undefined, praca: 20, przerwy: 0, pozycje: ['praca 10:25–10:45'] });
	});

	it('przerwa między blokami należy do bloku, który się skończył, a nie znika', () => {
		let s = praca(pustyStan(), o(8), 90);
		s = zatrzymaj(zacznij(s, 'przerwa', 10, o(9, 30)), o(9, 50));
		s = praca(s, o(9, 50), 10);
		const [pierwszy, drugi] = opis(s);
		expect(pierwszy).toMatchObject({ zakres: '8:00–9:30', przerwy: 20, pozycje: ['praca 8:00–9:30', 'przerwa 9:30–9:50'] });
		expect(drugi).toMatchObject({ przerwy: 0, pozycje: ['praca 9:50–10:00'] });
	});

	it('wiersz szczegółów: godziny i czas w pełnych minutach, korekta bez godzin, skrócona z dopiskiem', () => {
		const p = { start: o(9, 5), koniec: o(9, 30) - 400 };
		expect(opisPozycji({ rodzaj: 'praca', ...p })).toEqual({ godziny: '9:05–9:29', opis: 'Praca 25 min' });
		expect(opisPozycji({ rodzaj: 'pauza', ...p })).toEqual({ godziny: '9:05–9:29', opis: '⏸ Pauza 25 min' });
		expect(opisPozycji({ rodzaj: 'praca', korekta: 'dopisana', ...p })).toEqual({ godziny: 'korekta', opis: 'Praca 25 min' });
		expect(opisPozycji({ rodzaj: 'praca', korekta: 'skrocona', ...p }).opis).toBe('Praca 25 min · skrócona korektą');
	});

	it('pauza w środku pracy jest pozycją bloku i liczy się do przerw, nie do pracy', () => {
		let s = zacznij(pustyStan(), 'praca', 30, o(8));
		s = wstrzymaj(s, o(8, 20));
		s = wznow(s, o(8, 35));
		s = zatrzymaj(s, o(9, 45));
		expect(opis(s)).toEqual([{ zakres: '8:00–9:45', praca: 90, przerwy: 15, pozycje: ['praca 8:00–8:20', 'pauza 8:20–8:35', 'praca 8:35–9:45'] }]);
	});

	it('trwający etap i trwająca pauza są w szczegółach do teraz', () => {
		const s = wstrzymaj(zacznij(pustyStan(), 'praca', 30, o(8)), o(8, 10));
		expect(opis(s, pustyDziennik(), o(8, 15))).toEqual([{ zakres: undefined, praca: 10, przerwy: 5, pozycje: ['praca 8:00–8:10', 'pauza 8:10–8:15'] }]);
	});

	it('praca dopisana korektą jest oznaczona i nie udaje startu bloku, skrócona też', () => {
		const przed = praca(pustyStan(), o(8), 60);
		const po = poprawBlok(przed, 0, 90 * min, o(10));
		const dziennik = zKorekta(pustyDziennik(), przed, po, o(10));
		expect(opis(po, dziennik)).toEqual([{ zakres: '8:00–10:00', praca: 90, przerwy: 0, pozycje: ['praca 8:00–9:00', 'praca 9:30–10:00 dopisana'] }]);

		const tylkoKorekta = poprawBlok(pustyStan(), 0, 90 * min, o(10));
		expect(opis(tylkoKorekta, zKorekta(pustyDziennik(), pustyStan(), tylkoKorekta, o(10)))[0].zakres).toBeUndefined();

		const dwaBloki = poprawBlok(przed, 1, 20 * min, o(10));
		const dziennikDwoch = zKorekta(pustyDziennik(), przed, dwaBloki, o(10));
		expect(opis(dwaBloki, dziennikDwoch).map((b) => [b.zakres, b.praca, b.pozycje])).toEqual([
			['8:00–9:40', 90, ['praca 8:00–9:00', 'praca 9:10–9:40 dopisana']],
			[undefined, 20, ['praca 9:40–10:00 dopisana']]
		]);

		const skrocony = poprawBlok(po, 0, 20 * min, o(11));
		const poSkroceniu = zKorekta(dziennik, po, skrocony, o(11));
		expect(opis(skrocony, poSkroceniu)[0].pozycje).toEqual(['praca 8:00–8:20 skrocona']);
	});

	it('bez dziennika praca z korekty wygląda jak zwykła, nic się nie wysypuje', () => {
		const po = poprawBlok(praca(pustyStan(), o(8), 60), 0, 90 * min, o(10));
		expect(opis(po, dekodujDziennik(null))[0]).toMatchObject({ zakres: '8:00–10:00', pozycje: ['praca 8:00–9:00', 'praca 9:30–10:00'] });
	});

	it('uszkodzony dziennik to mniej szczegółów, nie błąd', () => {
		const s = praca(pustyStan(), o(8), 90);
		for (const zepsuty of ['{', '[]', '{"wersja":2,"dni":{}}', '{"wersja":1,"dni":null}', '{"wersja":1,"dni":{"2026-11-30":{"dopisane":"x"}}}']) {
			const dziennik = dekodujDziennik(zepsuty);
			expect(dziennik).toEqual(pustyDziennik());
			expect(opis(s, dziennik)[0].zakres).toBe('8:00–9:30');
		}
		const czesciowo = dekodujDziennik(JSON.stringify({ wersja: 1, dni: { zly: 1, '2026-11-30': { dopisane: [o(8)], skrocone: [] } } }));
		expect(czesciowo.dni).toEqual({ '2026-11-30': { dopisane: [o(8)], skrocone: [] } });
	});

	it('dziennik zapomina dni, których nie ma już w stanie, i starty usuniętej pracy', () => {
		const wczoraj = { dopisane: [1], skrocone: [] };
		const przed = praca(pustyStan(), o(8), 30);
		const dopisany = poprawBlok(przed, 0, 90 * min, o(10));
		const d = zKorekta({ wersja: 1, dni: { '2026-11-29': wczoraj } }, przed, dopisany, o(10));
		expect(Object.keys(d.dni)).toEqual(['2026-11-30']);
		const wycofany = poprawBlok(dopisany, 0, 30 * min, o(11));
		expect(zKorekta(d, dopisany, wycofany, o(11)).dni).toEqual({});
	});
});
