import { describe, expect, it } from 'vitest';
import { rozmiescPodpisy, type PodpisOsi } from './podpisy-osi';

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
