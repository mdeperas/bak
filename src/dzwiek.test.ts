import { describe, expect, it } from 'vitest';
import { dzwiekWspolgrajacy, type Kontekst, type SesjaAudio } from './dzwiek';

function wezel() {
	const param = { value: 0, setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} };
	const n = {
		frequency: param,
		gain: param,
		connect: () => n,
		start: () => {},
		stop: () => {}
	};
	return n;
}

function uklad({ zSesja = true, zKontekstem = true } = {}) {
	const sesja: SesjaAudio = { type: 'auto' };
	const typyPrzyUtworzeniu: string[] = [];
	const zdarzenia: string[] = [];
	const zaplanowane: { ms: number; akcja: () => void; anulowane: boolean }[] = [];
	let stan = 'suspended';
	const kontekst: Kontekst = {
		get state() {
			return stan;
		},
		currentTime: 0,
		destination: {} as AudioNode,
		resume: async () => {
			stan = 'running';
			zdarzenia.push(`resume:${sesja.type}`);
		},
		suspend: async () => {
			stan = 'suspended';
			zdarzenia.push('suspend');
		},
		createOscillator: () => {
			zdarzenia.push(`ton:${sesja.type}`);
			return wezel() as unknown as OscillatorNode;
		},
		createGain: () => wezel() as unknown as GainNode
	};
	const dzwiek = dzwiekWspolgrajacy({
		sesja: zSesja ? sesja : undefined,
		utworzKontekst: zKontekstem
			? () => {
					typyPrzyUtworzeniu.push(sesja.type);
					return kontekst;
				}
			: undefined,
		poCzasie: (ms, akcja) => {
			const wpis = { ms, akcja, anulowane: false };
			zaplanowane.push(wpis);
			return () => void (wpis.anulowane = true);
		}
	});
	const uplyw = async () => {
		for (const wpis of zaplanowane.splice(0)) if (!wpis.anulowane) wpis.akcja();
		await Promise.resolve();
	};
	return { dzwiek, sesja, typyPrzyUtworzeniu, zdarzenia, zaplanowane, uplyw };
}

describe('dźwięk współgrający z innymi apkami', () => {
	it('start apki: sesja ambient, bez kontekstu', () => {
		const { sesja, typyPrzyUtworzeniu } = uklad();
		expect(sesja.type).toBe('ambient');
		expect(typyPrzyUtworzeniu).toEqual([]);
	});

	it('dotknięcie tworzy kontekst dopiero w trybie ambient i potem go usypia', async () => {
		const { dzwiek, typyPrzyUtworzeniu, zdarzenia, uplyw } = uklad();
		dzwiek.odblokuj();
		dzwiek.odblokuj();
		expect(typyPrzyUtworzeniu).toEqual(['ambient']);
		await uplyw();
		expect(zdarzenia.at(-1)).toBe('suspend');
	});

	it('cudza zmiana trybu nie przetrwa sygnału: gra w ambient', () => {
		const { dzwiek, sesja, zdarzenia } = uklad();
		dzwiek.odblokuj();
		sesja.type = 'playback';
		expect(dzwiek.zagraj('praca')).toBe(true);
		expect(zdarzenia.filter((z) => z.startsWith('ton:'))).toEqual(['ton:ambient', 'ton:ambient', 'ton:ambient']);
	});

	it('sygnał budzi uśpiony kontekst i usypia go po ostatnim tonie', async () => {
		const { dzwiek, zdarzenia, zaplanowane, uplyw } = uklad();
		dzwiek.odblokuj();
		await uplyw();
		dzwiek.zagraj('praca');
		expect(zdarzenia).toContain('resume:ambient');
		expect(zaplanowane.at(-1)!.ms).toBeGreaterThanOrEqual(1240);
		await uplyw();
		expect(zdarzenia.at(-1)).toBe('suspend');
	});

	it('kolejny sygnał odwołuje wcześniejsze uśpienie', () => {
		const { dzwiek, zaplanowane } = uklad();
		dzwiek.odblokuj();
		dzwiek.zagraj('odliczanie');
		dzwiek.zagraj('odliczanie');
		expect(zaplanowane.filter((z) => !z.anulowane)).toHaveLength(1);
	});

	it('bez dotknięcia sygnał nie gra, a przeglądarka bez Audio Session API dalej działa', () => {
		expect(uklad().dzwiek.zagraj('praca')).toBe(false);
		const bezSesji = uklad({ zSesja: false });
		bezSesji.dzwiek.odblokuj();
		expect(bezSesji.dzwiek.zagraj('przerwa')).toBe(true);
		const bezKontekstu = uklad({ zKontekstem: false });
		bezKontekstu.dzwiek.odblokuj();
		expect(bezKontekstu.dzwiek.zagraj('przerwa')).toBe(false);
	});
});
