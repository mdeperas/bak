import { describe, expect, it } from 'vitest';
import { napisyOsi, rozmiescPodpisy, ulozPodpisy, type PodpisOsi } from './podpisy-osi';

const OS = 320;
const ODSTEP = 8;
const od = { pozycja: 0, szerokosc: 32 };
const ruch = (pozycja: number) => ({ pozycja, szerokosc: 60 });
const koniec = { pozycja: 1, szerokosc: 88 };
const lewe = (podpisy: PodpisOsi[]) => rozmiescPodpisy(podpisy, OS, ODSTEP).map((m) => m.lewo);

describe('podpisy pod osią dnia', () => {
	it('gdy jest miejsce, podpis stoi na środku pod swoją godziną, a skrajne przy krawędziach osi', () => {
		expect(lewe([od, ruch(0.5), koniec])).toEqual([0, 130, 232]);
	});

	it('ruch blisko końca odsuwa się w lewo od „koniec”, łącznik sięga do prawdziwej godziny', () => {
		const [, podpis] = rozmiescPodpisy([od, ruch(414 / 480), koniec], OS, ODSTEP);
		expect(podpis).toEqual({ lewo: 232 - ODSTEP - 60, lacznik: 232 - ODSTEP - 276 });
	});

	it('ruch blisko startu odsuwa się w prawo od godziny startu', () => {
		const [, podpis] = rozmiescPodpisy([od, ruch(0.01), koniec], OS, ODSTEP);
		expect(podpis).toEqual({ lewo: 40, lacznik: 40 - 3.2 });
	});

	it('podpis nad własnym znacznikiem ma łącznik bez długości', () => {
		expect(rozmiescPodpisy([od, ruch(0.5), koniec], OS, ODSTEP).map((m) => m.lacznik)).toEqual([0, 0, 0]);
	});

	it('dla każdej pary kotwic, także „✓” przed ruchem, nic się nie styka i nic nie wychodzi poza oś', () => {
		for (let a = 0; a <= 100; a++)
			for (let b = 0; b <= 100; b++) {
				const podpisy = [od, ruch(a / 100), { pozycja: b / 100, szerokosc: 88 }];
				const ramki = lewe(podpisy)
					.map((lewo, i) => ({ lewo, prawo: lewo + podpisy[i].szerokosc }))
					.sort((x, y) => x.lewo - y.lewo);
				expect(ramki[0].lewo).toBeGreaterThanOrEqual(0);
				expect(ramki[2].prawo).toBeLessThanOrEqual(OS);
				for (const i of [1, 2]) expect(ramki[i].lewo - ramki[i - 1].prawo).toBeGreaterThanOrEqual(ODSTEP - 1e-9);
			}
	});
});

describe('posiłki i zachęta w wierszu podpisów', () => {
	const posilek = (pozycja: number) => ({ pozycja, szerokosc: 56, rodzaj: 'posilek' as const });
	const zacheta = { pozycja: 0, szerokosc: 36, rodzaj: 'zacheta' as const };
	const widoczne = (podpisy: PodpisOsi[], os = OS) => ulozPodpisy(podpisy, os, ODSTEP).map((m) => m !== undefined);

	it('gdy ciasno, odpadają najstarsze posiłki, a stałe podpisy zostają', () => {
		expect(widoczne([posilek(0), od, posilek(0.3), ruch(0.5), koniec])).toEqual([false, true, true, true, true]);
		expect(widoczne([od, posilek(0.2), posilek(0.3), posilek(0.4), posilek(0.6), posilek(0.8), koniec])).toEqual([true, false, false, true, true, true, true]);
		expect(widoczne([od, posilek(0.4), ruch(0.5), koniec], 32 + 60 + 88 + 2 * ODSTEP + 63)).toEqual([true, false, true, true]);
		expect(widoczne([od, posilek(0.4), ruch(0.5), koniec], 32 + 60 + 88 + 2 * ODSTEP + 64)).toEqual([true, true, true, true]);
	});

	it('posiłek przed startem stoi na lewo od godziny startu, po końcu na prawo od „koniec”', () => {
		const lewo = ulozPodpisy([posilek(0), od, koniec, posilek(1)], OS, ODSTEP).map((m) => m!.lewo);
		expect(lewo).toEqual([0, 64, OS - 56 - ODSTEP - 88, OS - 56]);
	});

	it('zachęta stoi obok startu tylko wtedy, gdy nikogo nie przesuwa', () => {
		expect(ulozPodpisy([od, zacheta, ruch(0.5), koniec], OS, ODSTEP)[1]!.lewo).toBe(32 + ODSTEP);
		expect(widoczne([od, zacheta, ruch(0.2), koniec])).toEqual([true, false, true, true]);
		expect(widoczne([od, zacheta, ruch(0.5), koniec], 200)).toEqual([true, false, true, true]);
	});
});

describe('napisy osi', () => {
	const kotwice = [{ rodzaj: 'ruch' as const, pozycja: 0.5, godzina: '09:30' }, { rodzaj: 'koniec' as const, pozycja: 1, godzina: '17:10' }];
	const posilek = (miejsce: 'przed' | 'na' | 'po', pozycja: number, godzina: string) => ({ miejsce, pozycja, godzina });

	it('idą po kolei, także na wspólnej pozycji, a kreskę ma tylko posiłek na osi, ruch i „✓”', () => {
		const posilki = [posilek('przed', 0, '7:00'), posilek('na', 0, '9:10'), posilek('na', 1, '17:10'), posilek('po', 1, '17:20')];
		expect(napisyOsi({ od: '9:10', kotwice, posilki }).map((n) => [n.tekst, n.znacznik])).toEqual([['🍳 7:00', false], ['9:10', false], ['🍳 9:10', true], ['🍳 17:10', true], ['🏃 9:30', true], ['koniec 17:10', false], ['🍳 17:20', false]]);
	});

	it('zachęta stoi po godzinie startu tylko bez posiłków', () => {
		expect(napisyOsi({ od: '9:10', kotwice, posilki: [] }).map((n) => n.tekst)).toEqual(['9:10', '+ 🍳', '🏃 9:30', 'koniec 17:10']);
	});
});
