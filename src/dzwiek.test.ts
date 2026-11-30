import { describe, expect, it } from 'vitest';
import { dzwiekWspolgrajacy, type Kontekst, type SesjaAudio } from './dzwiek';

function wezel() {
	const param = { value: 0, setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} };
	const atrapa = {
		frequency: param,
		gain: param,
		connect: () => atrapa,
		start: () => {},
		stop: () => {}
	};
	return atrapa;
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
			zdarzenia.push('suspend');
			await Promise.resolve();
			stan = 'suspended';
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
		await Promise.resolve();
	};
	const przerwij = () => void (stan = 'interrupted');
	return { dzwiek, sesja, typyPrzyUtworzeniu, zdarzenia, zaplanowane, uplyw, przerwij };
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
		expect(typyPrzyUtworzeniu).toEqual(['ambient']);
		await uplyw();
		expect(zdarzenia).toEqual(['resume:ambient', 'suspend']);
	});

	it('kolejne dotknięcia nie budzą kontekstu, chyba że iOS go przerwał', async () => {
		const { dzwiek, zdarzenia, uplyw, przerwij } = uklad();
		dzwiek.odblokuj();
		await uplyw();
		dzwiek.odblokuj();
		dzwiek.odblokuj();
		expect(zdarzenia).toEqual(['resume:ambient', 'suspend']);
		przerwij();
		dzwiek.odblokuj();
		expect(zdarzenia.at(-1)).toBe('resume:ambient');
	});

	it('cudza zmiana trybu nie przetrwa sygnału: gra w ambient', () => {
		const { dzwiek, sesja, zdarzenia } = uklad();
		dzwiek.odblokuj();
		sesja.type = 'playback';
		expect(dzwiek.zagraj('praca')).toBe(true);
		expect(zdarzenia.filter((z) => z.startsWith('ton:'))).toEqual(['ton:ambient', 'ton:ambient', 'ton:ambient']);
	});

	it('sygnał budzi kontekst i usypia go dopiero po ciszy za ostatnim tonem', async () => {
		const { dzwiek, zdarzenia, zaplanowane, uplyw } = uklad();
		dzwiek.odblokuj();
		await uplyw();
		zdarzenia.length = 0;
		dzwiek.zagraj('praca');
		expect(zdarzenia[0]).toBe('resume:ambient');
		expect(zaplanowane.at(-1)!.ms).toBeGreaterThanOrEqual(1240 + 1000);
		await uplyw();
		expect(zdarzenia.at(-1)).toBe('suspend');
	});

	it('sygnał w trakcie usypiania i tak budzi kontekst', () => {
		const { dzwiek, zdarzenia, zaplanowane } = uklad();
		dzwiek.odblokuj();
		zaplanowane.splice(0)[0]!.akcja();
		dzwiek.zagraj('praca');
		expect(zdarzenia.slice(1, 3)).toEqual(['suspend', 'resume:ambient']);
	});

	it('kolejny sygnał odwołuje wcześniejsze uśpienie', () => {
		const { dzwiek, zaplanowane } = uklad();
		dzwiek.odblokuj();
		dzwiek.zagraj('odliczanie');
		dzwiek.zagraj('odliczanie');
		expect(zaplanowane.filter((z) => !z.anulowane)).toHaveLength(1);
	});

	it('bez dotknięcia sygnał nie gra', () => {
		expect(uklad().dzwiek.zagraj('praca')).toBe(false);
	});

	it('przeglądarka bez Audio Session API dalej gra', () => {
		const { dzwiek } = uklad({ zSesja: false });
		dzwiek.odblokuj();
		expect(dzwiek.zagraj('przerwa')).toBe(true);
	});

	it('przeglądarka bez Web Audio nie gra i nie wybucha', () => {
		const { dzwiek } = uklad({ zKontekstem: false });
		dzwiek.odblokuj();
		expect(dzwiek.zagraj('przerwa')).toBe(false);
	});
});
