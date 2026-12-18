export interface PodpisOsi {
	pozycja: number;
	szerokosc: number;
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
