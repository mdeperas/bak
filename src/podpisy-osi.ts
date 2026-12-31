import type { KotwicaOsi, OsDnia, PosilekOsi } from './os-dnia';

export type RodzajNapisu = KotwicaOsi['rodzaj'] | 'od' | 'posilek' | 'zacheta';

export interface NapisOsi {
	rodzaj: RodzajNapisu;
	pozycja: number;
	tekst: string;
	znacznik: boolean;
}

const PODPIS_KOTWICY: Record<KotwicaOsi['rodzaj'], string> = { ruch: '🏃', koniec: 'koniec', pelna: '✓' };

export function napisyOsi(os: Pick<OsDnia, 'od' | 'kotwice' | 'posilki'>): NapisOsi[] {
	const posilki = (miejsce: PosilekOsi['miejsce']) => os.posilki.filter((p) => p.miejsce === miejsce).map((p): NapisOsi => ({ rodzaj: 'posilek', pozycja: p.pozycja, tekst: `🍳 ${p.godzina}`, znacznik: miejsce === 'na' }));
	const zacheta: NapisOsi[] = os.posilki.length === 0 ? [{ rodzaj: 'zacheta', pozycja: 0, tekst: '+ 🍳', znacznik: false }] : [];
	return [
		...posilki('przed'),
		{ rodzaj: 'od', pozycja: 0, tekst: os.od, znacznik: false },
		...zacheta,
		...posilki('na'),
		...os.kotwice.map((k) => ({ rodzaj: k.rodzaj, pozycja: k.pozycja, tekst: `${PODPIS_KOTWICY[k.rodzaj]} ${k.godzina.replace(/^0/, '')}`, znacznik: k.rodzaj !== 'koniec' })),
		...posilki('po')
	];
}

export interface PodpisOsi {
	pozycja: number;
	szerokosc: number;
	rodzaj?: RodzajNapisu;
}

export interface MiejscePodpisu {
	lewo: number;
	lacznik: number;
}

export function rozmiescPodpisy(podpisy: readonly PodpisOsi[], szerokoscOsi: number, odstep: number): MiejscePodpisu[] {
	const kolejnosc = podpisy.map((_, i) => i).sort((a, b) => podpisy[a].pozycja - podpisy[b].pozycja || a - b);
	const lewo = podpisy.map((p) => Math.max(0, p.pozycja * szerokoscOsi - p.szerokosc / 2));
	let wolneOd = 0;
	for (const i of kolejnosc) {
		lewo[i] = Math.max(lewo[i], wolneOd);
		wolneOd = lewo[i] + podpisy[i].szerokosc + odstep;
	}
	let wolneDo = szerokoscOsi;
	for (const i of kolejnosc.reverse()) {
		lewo[i] = Math.min(lewo[i], wolneDo - podpisy[i].szerokosc);
		wolneDo = lewo[i] - odstep;
	}
	return podpisy.map((p, i) => {
		const znacznik = p.pozycja * szerokoscOsi;
		const najblizszyPunkt = Math.min(lewo[i] + p.szerokosc, Math.max(lewo[i], znacznik));
		return { lewo: lewo[i], lacznik: najblizszyPunkt - znacznik };
	});
}

export function ulozPodpisy(podpisy: readonly PodpisOsi[], szerokoscOsi: number, odstep: number): (MiejscePodpisu | undefined)[] {
	const uloz = (wybrane: ReadonlySet<PodpisOsi>) => {
		const miejsca = rozmiescPodpisy(podpisy.filter((p) => wybrane.has(p)), szerokoscOsi, odstep).values();
		return podpisy.map((p) => (wybrane.has(p) ? miejsca.next().value : undefined));
	};
	const wybrane = new Set(podpisy.filter((p) => p.rodzaj !== 'posilek' && p.rodzaj !== 'zacheta'));
	let wolne = szerokoscOsi + odstep - [...wybrane].reduce((suma, p) => suma + p.szerokosc + odstep, 0);
	for (const p of podpisy.filter((p) => p.rodzaj === 'posilek').reverse()) {
		wolne -= p.szerokosc + odstep;
		if (wolne < 0) break;
		wybrane.add(p);
	}
	const bezZachety = uloz(wybrane);
	const zacheta = podpisy.find((p) => p.rodzaj === 'zacheta');
	if (!zacheta || wolne < zacheta.szerokosc + odstep) return bezZachety;
	const zZacheta = uloz(new Set([...wybrane, zacheta]));
	return bezZachety.every((m, i) => !m || m.lewo === zZacheta[i]!.lewo) ? zZacheta : bezZachety;
}
