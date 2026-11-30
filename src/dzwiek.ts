import type { Sygnal } from './sygnaly';

export interface Dzwiek {
	odblokuj(): void;
	zagraj(sygnal: Sygnal): boolean;
}

export interface SesjaAudio {
	type: string;
}

export interface Kontekst {
	readonly state: string;
	readonly currentTime: number;
	readonly destination: AudioNode;
	resume(): Promise<void>;
	suspend(): Promise<void>;
	createOscillator(): OscillatorNode;
	createGain(): GainNode;
}

export interface GraniceDzwieku {
	sesja: SesjaAudio | undefined;
	utworzKontekst: (() => Kontekst) | undefined;
	poCzasie(ms: number, akcja: () => void): () => void;
}

export type TrybSesji = 'transient' | 'ambient' | 'playback';

export const trybSygnalu: TrybSesji = 'playback';

const trybSpoczynku: TrybSesji = 'ambient';

type Ton = [hz: number, sekundy: number, opoznienie: number];

const GLOSNO = 0.3;
const CICHO = 0.08;

const tony: Record<Sygnal, Ton[]> = {
	praca: [[784, 0.4, 0], [659, 0.4, 0.22], [523, 0.8, 0.44]],
	przerwa: [[523, 0.35, 0], [659, 0.35, 0.2], [784, 0.7, 0.4]],
	ostrzezenie: [[1175, 0.18, 0], [1175, 0.18, 0.3], [1175, 0.18, 0.6]],
	odliczanie: [[990, 0.12, 0]],
	przypomnienie: [[660, 0.9, 0]]
};

const glosnosc: Record<Sygnal, number> = { praca: GLOSNO, przerwa: GLOSNO, ostrzezenie: GLOSNO, odliczanie: GLOSNO, przypomnienie: CICHO };

const ciszaPrzedUspieniemMs = 2000;

const dlugoscMs = (sygnal: Sygnal) => Math.max(...tony[sygnal].map(([, sekundy, opoznienie]) => (sekundy + opoznienie) * 1000));

export function dzwiekWspolgrajacy({ sesja, utworzKontekst, poCzasie}: GraniceDzwieku): Dzwiek {
	let audio: Kontekst | undefined;
	let anulujUspienie = () => {};
	const ustawTryb = (nowy: TrybSesji) => {
		if (sesja && sesja.type !== nowy) sesja.type = nowy;
	};
	const uspij = (kontekst: Kontekst, wciazAktualne: () => boolean) => {
		void kontekst
			.suspend()
			.catch(() => {})
			.then(() => {
				if (wciazAktualne()) ustawTryb(trybSpoczynku);
			});
	};
	const obudz = (kontekst: Kontekst, naCzas: TrybSesji, naMs: number) => {
		anulujUspienie();
		ustawTryb(naCzas);
		void kontekst.resume().catch(() => {});
		let aktualne = true;
		const anulujCzas = poCzasie(naMs + ciszaPrzedUspieniemMs, () => uspij(kontekst, () => aktualne));
		anulujUspienie = () => {
			aktualne = false;
			anulujCzas();
		};
	};
	ustawTryb(trybSpoczynku);
	return {
		odblokuj() {
			if (!utworzKontekst) return;
			if (audio && audio.state !== 'interrupted') return;
			audio ??= utworzKontekst();
			obudz(audio, trybSpoczynku, 0);
		},
		zagraj(sygnal) {
			if (!audio) return false;
			obudz(audio, trybSygnalu, dlugoscMs(sygnal));
			for (const [hz, sekundy, opoznienie] of tony[sygnal]) {
				const t = audio.currentTime + opoznienie;
				const oscylator = audio.createOscillator();
				const wzmocnienie = audio.createGain();
				oscylator.frequency.value = hz;
				wzmocnienie.gain.setValueAtTime(0.0001, t);
				wzmocnienie.gain.exponentialRampToValueAtTime(glosnosc[sygnal], t + 0.02);
				wzmocnienie.gain.exponentialRampToValueAtTime(0.0001, t + sekundy);
				oscylator.connect(wzmocnienie).connect(audio.destination);
				oscylator.start(t);
				oscylator.stop(t + sekundy + 0.05);
			}
			return true;
		}
	};
}
