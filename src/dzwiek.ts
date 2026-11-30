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

type Ton = [hz: number, sekundy: number, opoznienie: number];

const tony: Record<Sygnal, Ton[]> = {
	praca: [[784, 0.4, 0], [659, 0.4, 0.22], [523, 0.8, 0.44]],
	przerwa: [[523, 0.35, 0], [659, 0.35, 0.2], [784, 0.7, 0.4]],
	ostrzezenie: [[1175, 0.18, 0], [1175, 0.18, 0.3], [1175, 0.18, 0.6]],
	odliczanie: [[990, 0.12, 0]]
};

const ciszaPrzedUspieniemMs = 2000;

const dlugoscMs = (sygnal: Sygnal) => Math.max(...tony[sygnal].map(([, sekundy, opoznienie]) => (sekundy + opoznienie) * 1000));

export function dzwiekWspolgrajacy({ sesja, utworzKontekst, poCzasie }: GraniceDzwieku): Dzwiek {
	let audio: Kontekst | undefined;
	let anulujUspienie = () => {};
	const mieszajZInnymi = () => {
		if (sesja) sesja.type = 'ambient';
	};
	const obudz = (kontekst: Kontekst, naMs: number) => {
		anulujUspienie();
		void kontekst.resume().catch(() => {});
		anulujUspienie = poCzasie(naMs + ciszaPrzedUspieniemMs, () => void kontekst.suspend().catch(() => {}));
	};
	mieszajZInnymi();
	return {
		odblokuj() {
			if (!utworzKontekst) return;
			if (audio && audio.state !== 'interrupted') return;
			mieszajZInnymi();
			audio ??= utworzKontekst();
			obudz(audio, 0);
		},
		zagraj(sygnal) {
			if (!audio) return false;
			mieszajZInnymi();
			obudz(audio, dlugoscMs(sygnal));
			for (const [hz, sekundy, opoznienie] of tony[sygnal]) {
				const t = audio.currentTime + opoznienie;
				const oscylator = audio.createOscillator();
				const glosnosc = audio.createGain();
				oscylator.frequency.value = hz;
				glosnosc.gain.setValueAtTime(0.0001, t);
				glosnosc.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
				glosnosc.gain.exponentialRampToValueAtTime(0.0001, t + sekundy);
				oscylator.connect(glosnosc).connect(audio.destination);
				oscylator.start(t);
				oscylator.stop(t + sekundy + 0.05);
			}
			return true;
		}
	};
}
