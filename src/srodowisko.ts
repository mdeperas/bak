import { dzwiekWspolgrajacy, type Dzwiek, type SesjaAudio } from './dzwiek';

export interface BlokadaEkranu {
	trzymaj(): Promise<void>;
	pusc(): void;
}

export interface Magazyn {
	wczytaj(): string | null;
	zapisz(tekst: string): void;
	odloz(tekst: string): void;
}

export type MagazynZapasu = Pick<Magazyn, 'wczytaj' | 'zapisz'>;

export interface MagazynDziennika extends MagazynZapasu {
	usun(): void;
}

export interface Schowek {
	kopiuj(tekst: string): Promise<boolean>;
	wklej(): Promise<string | undefined>;
}

export type WynikEksportu = 'zapisano' | 'anulowano' | 'blad';

export interface Srodowisko {
	teraz(): number;
	co(ms: number, akcja: () => void): void;
	poZmianieWidocznosci(akcja: () => void): void;
	poDotyku(akcja: () => void): void;
	poZmianieKlawiatury(akcja: (wysokosc: number) => void): void;
	przeladuj(): void;
	widoczna(): boolean;
	dzwiek: Dzwiek;
	ekran: BlokadaEkranu;
	magazyn: Magazyn;
	dziennik: MagazynDziennika;
	zapas: MagazynZapasu;
	akceptacja: MagazynZapasu;
	menuPrzerw: MagazynZapasu;
	propozycja: MagazynZapasu;
	ustawienia: MagazynZapasu;
	rytual: MagazynZapasu;
	zagrane: MagazynZapasu;
	bloki: MagazynZapasu;
	schowek: Schowek;
	potwierdz(pytanie: string): boolean;
	udostepnij(plik: File): Promise<WynikEksportu>;
	zainstalowana(): boolean;
	poNowejWersji(akcja: () => void): void;
}

export interface Podrobki {
	dzwiek?: Dzwiek;
	ekran?: BlokadaEkranu;
	schowek?: Schowek;
}

declare global {
	interface Window {
		__bakPodrobki?: Podrobki;
	}
}

function webAudio(): Dzwiek {
	const KonstruktorAudio = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
	return dzwiekWspolgrajacy({
		sesja: (navigator as unknown as { audioSession?: SesjaAudio }).audioSession,
		utworzKontekst: KonstruktorAudio && (() => new KonstruktorAudio()),
		poCzasie: (ms, akcja) => {
			const id = setTimeout(akcja, ms);
			return () => clearTimeout(id);
		}
	});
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

const kluczDziennika = 'bak.dziennik';

const dziennikLocalStorage: MagazynDziennika = {
	wczytaj: () => {
		try {
			return localStorage.getItem(kluczDziennika);
		} catch {
			return null;
		}
	},
	zapisz: (tekst) => {
		try {
			localStorage.setItem(kluczDziennika, tekst);
		} catch {}
	},
	usun: () => localStorage.removeItem(kluczDziennika)
};

const kluczZapasu = `${kluczStanu}.zapas`;

const zapasLocalStorage: MagazynZapasu = {
	wczytaj: () => localStorage.getItem(kluczZapasu),
	zapisz: (tekst) => localStorage.setItem(kluczZapasu, tekst)
};

function bezpiecznyKlucz(klucz: string): MagazynZapasu {
	return {
		wczytaj: () => {
			try {
				return localStorage.getItem(klucz);
			} catch {
				return null;
			}
		},
		zapisz: (tekst) => {
			try {
				localStorage.setItem(klucz, tekst);
			} catch {}
		}
	};
}

const schowekPrzegladarki: Schowek = {
	async kopiuj(tekst) {
		try {
			await navigator.clipboard.writeText(tekst);
			return true;
		} catch {
			return false;
		}
	},
	async wklej() {
		try {
			return await navigator.clipboard.readText();
		} catch {
			return undefined;
		}
	}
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
		poZmianieKlawiatury: (akcja) => {
			const widok = window.visualViewport;
			widok?.addEventListener('resize', () => akcja(Math.max(0, innerHeight - widok.height - widok.offsetTop)));
		},
		przeladuj: () => location.reload(),
		dzwiek: podrobki.dzwiek ?? webAudio(),
		ekran: podrobki.ekran ?? blokadaWakeLock(),
		magazyn: magazynLocalStorage,
		dziennik: dziennikLocalStorage,
		zapas: zapasLocalStorage,
		akceptacja: bezpiecznyKlucz('bak.akceptacja'),
		menuPrzerw: bezpiecznyKlucz('bak.przerwy.menu'),
		propozycja: bezpiecznyKlucz('bak.przerwy.propozycja'),
		ustawienia: bezpiecznyKlucz('bak.ustawienia'),
		rytual: bezpiecznyKlucz('bak.rytual'),
		zagrane: bezpiecznyKlucz('bak.przypomnienia'),
		bloki: bezpiecznyKlucz('bak.bloki'),
		schowek: podrobki.schowek ?? schowekPrzegladarki,
		potwierdz: (pytanie) => confirm(pytanie),
		udostepnij: udostepnijLubPobierz,
		zainstalowana,
		poNowejWersji: obserwujNoweWersje
	};
}
