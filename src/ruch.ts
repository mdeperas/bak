import { przerwyRuchu, ruchDnia, type Dzien, type Odcinek, type Przedzial, type Ruch } from './bak';
import type { Trening } from './dzien';
import type { NawykiDnia } from './nawyki';
import { MINUTA } from './stoper';

const wspolnyCzas = (a: Przedzial, b: Przedzial) => Math.max(0, Math.min(a.koniec, b.koniec) - Math.max(a.start, b.start));
const suma = (liczby: number[]) => liczby.reduce((razem, x) => razem + x, 0);

function treningiPrzerw(d: Dzien, trening: Trening): Set<string> {
	const zKafelkow = (d.aktywnosci ?? []).map((a) => a.id);
	const zOkna = d.oknoRuchu ? [trening === 'silowe' ? 'silowy' : trening] : [];
	return new Set([...zKafelkow, ...zOkna]);
}

export function ruchRazem(odcinki: Odcinek[], d: Dzien, n: NawykiDnia, trening: Trening): Ruch {
	const zPrzerw = ruchDnia(odcinki, d);
	const { zMinutami, policzone } = przerwyRuchu(odcinki, d);
	const wPrzerwach = treningiPrzerw(d, trening);
	const zeStoperow = (['bieg', 'rower'] as const).map((rodzaj): Ruch => {
		const sesje = n.sesje.filter((s) => s.rodzaj === rodzaj);
		const osobne = sesje.filter((s) => !policzone.some((p) => wspolnyCzas(s, p) > 0));
		const pozaPrzerwami = osobne.length === sesje.length || suma(osobne.map((s) => s.koniec - s.start)) >= MINUTA;
		if (n.czasy[rodzaj] < MINUTA) return { razy: 0, ms: 0 };
		const nowy = !wPrzerwach.has(rodzaj) && pozaPrzerwami;
		const powtorzone = suma(sesje.flatMap((s) => zMinutami.map((p) => wspolnyCzas(s, p))));
		return { razy: nowy ? 1 : 0, ms: nowy || sesje.length > 0 ? Math.max(0, n.czasy[rodzaj] - powtorzone) : 0 };
	});
	const silowy = n.silowy && !wPrzerwach.has('silowy') ? 1 : 0;
	return { razy: zPrzerw.razy + silowy + suma(zeStoperow.map((r) => r.razy)), ms: zPrzerw.ms + suma(zeStoperow.map((r) => r.ms)) };
}
