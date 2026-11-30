import type { Sygnal } from './sygnaly';

export interface Dzwiek {
	odblokuj(): void;
	zagraj(sygnal: Sygnal): boolean;
}

export interface BlokadaEkranu {
	trzymaj(): Promise<void>;
	pusc(): void;
}

export interface Magazyn {
	wczytaj(): string | null;
	zapisz(tekst: string): void;
	odloz(tekst: string): void;
}

export type WynikEksportu = 'zapisano' | 'anulowano' | 'blad';

export interface Srodowisko {
	teraz(): number;
	co(ms: number, akcja: () => void): void;
	poZmianieWidocznosci(akcja: () => void): void;
	poDotyku(akcja: () => void): void;
	przeladuj(): void;
	widoczna(): boolean;
	dzwiek: Dzwiek;
	ekran: BlokadaEkranu;
	magazyn: Magazyn;
	potwierdz(pytanie: string): boolean;
	udostepnij(plik: File): Promise<WynikEksportu>;
	zainstalowana(): boolean;
	poNowejWersji(akcja: () => void): void;
}

export interface Podrobki {
	dzwiek?: Dzwiek;
	ekran?: BlokadaEkranu;
}

declare global {
	interface Window {
		__bakPodrobki?: Podrobki;
	}
}

type Ton = [hz: number, sekundy: number, opoznienie: number];

const tony: Record<Sygnal, Ton[]> = {
	praca: [[784, 0.4, 0], [659, 0.4, 0.22], [523, 0.8, 0.44]],
	przerwa: [[523, 0.35, 0], [659, 0.35, 0.2], [784, 0.7, 0.4]],
	ostrzezenie: [[1175, 0.18, 0], [1175, 0.18, 0.3], [1175, 0.18, 0.6]],
	odliczanie: [[990, 0.12, 0]]
};

function webAudio(): Dzwiek {
	let audio: AudioContext | undefined;
	const wznow = () => {
		if (audio && audio.state !== 'running') void audio.resume().catch(() => {});
	};
	return {
		odblokuj() {
			const Kontekst = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
			if (!Kontekst) return;
			const sesjaAudio = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
			if (sesjaAudio) sesjaAudio.type = 'playback';
			audio ??= new Kontekst();
			wznow();
		},
		zagraj(sygnal) {
			if (!audio) return false;
			wznow();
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

function blokadaWakeLock(): BlokadaEkranu {
	let blokada: WakeLockSentinel | undefined;
	let potrzebna = false;
	return {
		async trzymaj() {
			potrzebna = true;
			if (!('wakeLock' in navigator) || blokada) return;
			try {
				const nowa = await navigator.wakeLock.request('screen');
				if (!potrzebna || blokada) {
					void nowa.release().catch(() => {});
					return;
				}
				blokada = nowa;
				nowa.addEventListener('release', () => {
					if (blokada === nowa) blokada = undefined;
				});
			} catch {}
		},
		pusc() {
			potrzebna = false;
			void blokada?.release().catch(() => {});
			blokada = undefined;
		}
	};
}

const kluczStanu = 'bak.stan';

const magazynLocalStorage: Magazyn = {
	wczytaj: () => localStorage.getItem(kluczStanu),
	zapisz: (tekst) => localStorage.setItem(kluczStanu, tekst),
	odloz: (tekst) => localStorage.setItem(`${kluczStanu}.nieczytelny.${Date.now()}`, tekst)
};

function pobierz(plik: File) {
	const adres = URL.createObjectURL(plik);
	const link = document.createElement('a');
	link.href = adres;
	link.download = plik.name;
	document.body.append(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(adres), 60_000);
}

async function udostepnijLubPobierz(plik: File): Promise<WynikEksportu> {
	try {
		if (navigator.canShare?.({ files: [plik] })) {
			await navigator.share({ files: [plik] });
			return 'zapisano';
		}
	} catch (blad) {
		if (blad instanceof DOMException && blad.name === 'AbortError') return 'anulowano';
	}
	try {
		pobierz(plik);
		return 'zapisano';
	} catch {
		return 'blad';
	}
}

function zainstalowana() {
	return matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function obserwujNoweWersje(akcja: () => void) {
	if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
	const sw = navigator.serviceWorker;
	let pierwszaInstalacja = !sw.controller;
	sw.addEventListener('controllerchange', () => {
		if (pierwszaInstalacja) pierwszaInstalacja = false;
		else akcja();
	});
	sw.register(`${import.meta.env.BASE_URL}sw.js`)
		.then((rejestracja) => {
			document.addEventListener('visibilitychange', () => {
				if (document.visibilityState === 'visible') void rejestracja.update().catch(() => {});
			});
		})
		.catch(() => {});
}

export function srodowiskoPrzegladarki(podrobki: Podrobki = {}): Srodowisko {
	return {
		teraz: () => Date.now(),
		co: (ms, akcja) => void setInterval(akcja, ms),
		poZmianieWidocznosci: (akcja) => document.addEventListener('visibilitychange', akcja),
		widoczna: () => document.visibilityState === 'visible',
		poDotyku: (akcja) => document.addEventListener('pointerdown', akcja, { passive: true }),
		przeladuj: () => location.reload(),
		dzwiek: podrobki.dzwiek ?? webAudio(),
		ekran: podrobki.ekran ?? blokadaWakeLock(),
		magazyn: magazynLocalStorage,
		potwierdz: (pytanie) => confirm(pytanie),
		udostepnij: udostepnijLubPobierz,
		zainstalowana,
		poNowejWersji: obserwujNoweWersje
	};
}
