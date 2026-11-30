import { describe, expect, it } from 'vitest';
import { dzwiekWspolgrajacy, type Kontekst, type SesjaAudio } from './dzwiek';

function wezel(szczyty: number[] = []) {
	const param = { value: 0, setValueAtTime: () => {}, exponentialRampToValueAtTime: (v: number) => void (v > 0.001 && szczyty.push(v)) };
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
	const przelaczenia: string[] = [];
	let typ = 'auto';
	const sesja: SesjaAudio = {
		get type() {
			return typ;
		},
		set type(nowy) {
			typ = nowy;
			przelaczenia.push(nowy);
		}
	};
	const typyPrzyUtworzeniu: string[] = [];
	const zdarzenia: string[] = [];
	const zaplanowane: { ms: number; akcja: () => void; anulowane: boolean }[] = [];
	const szczyty: number[] = [];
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
			zdarzenia.push(`suspend:${sesja.type}`);
			await Promise.resolve();
			stan = 'suspended';
		},
		createOscillator: () => {
			zdarzenia.push(`ton:${sesja.type}`);
			return wezel() as unknown as OscillatorNode;
		},
		createGain: () => wezel(szczyty) as unknown as GainNode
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
		await new Promise((gotowe) => setTimeout(gotowe, 0));
	};
	const przerwij = () => void (stan = 'interrupted');
	return { dzwiek, sesja, przelaczenia, typyPrzyUtworzeniu, zdarzenia, zaplanowane, szczyty, uplyw, przerwij };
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
		expect(zdarzenia).toEqual(['resume:ambient', 'suspend:ambient']);
	});

	it('kolejne dotknięcia nie budzą kontekstu, chyba że iOS go przerwał', async () => {
		const { dzwiek, zdarzenia, uplyw, przerwij } = uklad();
		dzwiek.odblokuj();
		await uplyw();
		dzwiek.odblokuj();
		dzwiek.odblokuj();
		expect(zdarzenia).toEqual(['resume:ambient', 'suspend:ambient']);
		przerwij();
		dzwiek.odblokuj();
		expect(zdarzenia.at(-1)).toBe('resume:ambient');
	});

	it('sygnał gra w trybie playback, a po ciszy za nim sesja wraca na ambient', async () => {
		const { dzwiek, sesja, zdarzenia, uplyw } = uklad();
		dzwiek.odblokuj();
		await uplyw();
		expect(sesja.type).toBe('ambient');
		expect(dzwiek.zagraj('praca')).toBe(true);
		expect(zdarzenia.filter((z) => z.startsWith('ton:'))).toEqual(['ton:playback', 'ton:playback', 'ton:playback']);
		expect(zdarzenia.filter((z) => z.startsWith('resume:')).at(-1)).toBe('resume:playback');
		await uplyw();
		expect(sesja.type).toBe('ambient');
	});

	it('przypomnienie Freestyle to jeden cichy ton, też w playback i z powrotem na ambient', async () => {
		const { dzwiek, sesja, zdarzenia, szczyty, uplyw } = uklad();
		dzwiek.odblokuj();
		await uplyw();
		dzwiek.zagraj('praca');
		const glosnyKoniec = Math.max(...szczyty.splice(0));
		expect(dzwiek.zagraj('przypomnienie')).toBe(true);
		expect(zdarzenia.filter((z) => z.startsWith('ton:'))).toHaveLength(4);
		expect(Math.max(...szczyty)).toBeLessThan(glosnyKoniec / 2);
		expect(sesja.type).toBe('playback');
		await uplyw();
		expect(sesja.type).toBe('ambient');
	});

	it('cudza zmiana trybu nie przetrwa sygnału', () => {
		const { dzwiek, sesja, zdarzenia } = uklad();
		dzwiek.odblokuj();
		sesja.type = 'auto';
		dzwiek.zagraj('praca');
		expect(zdarzenia.filter((z) => z.startsWith('ton:'))).toEqual(['ton:playback', 'ton:playback', 'ton:playback']);
	});

	it('tyknięcia 3-2-1 i koniec etapu to jedna seria: jedno przełączenie tam i z powrotem', async () => {
		const { dzwiek, przelaczenia, zaplanowane, uplyw } = uklad();
		dzwiek.odblokuj();
		await uplyw();
		przelaczenia.length = 0;
		for (const sygnal of ['odliczanie', 'odliczanie', 'odliczanie', 'praca'] as const) {
			dzwiek.zagraj(sygnal);
			expect(zaplanowane.filter((z) => !z.anulowane).every((z) => z.ms > 1000)).toBe(true);
		}
		expect(przelaczenia).toEqual(['playback']);
		await uplyw();
		expect(przelaczenia).toEqual(['playback', 'ambient']);
	});

	it('uśpienie nie przychodzi przed końcem sygnału, a na ambient wraca dopiero uśpiony kontekst', async () => {
		const { dzwiek, sesja, zdarzenia, zaplanowane, uplyw } = uklad();
		dzwiek.odblokuj();
		await uplyw();
		dzwiek.zagraj('praca');
		const zywe = zaplanowane.filter((z) => !z.anulowane);
		expect(zywe).toHaveLength(1);
		expect(zywe[0]!.ms).toBeGreaterThan(1240);
		await uplyw();
		expect(zdarzenia.at(-1)).toBe('suspend:playback');
		expect(sesja.type).toBe('ambient');
	});

	it('dotknięcie po sygnale zostawia sesję w ambient', async () => {
		const { dzwiek, sesja, uplyw, przerwij } = uklad();
		dzwiek.odblokuj();
		dzwiek.zagraj('ostrzezenie');
		await uplyw();
		przerwij();
		dzwiek.odblokuj();
		expect(sesja.type).toBe('ambient');
	});

	it('sygnał budzi kontekst i usypia go dopiero po ciszy za ostatnim tonem', async () => {
		const { dzwiek, zdarzenia, zaplanowane, uplyw } = uklad();
		dzwiek.odblokuj();
		await uplyw();
		zdarzenia.length = 0;
		dzwiek.zagraj('praca');
		expect(zdarzenia[0]).toBe('resume:playback');
		expect(zaplanowane.at(-1)!.ms).toBeGreaterThanOrEqual(1240 + 1000);
		await uplyw();
		expect(zdarzenia.at(-1)).toBe('suspend:playback');
	});

	it('sygnał w trakcie usypiania i tak budzi kontekst', () => {
		const { dzwiek, zdarzenia, zaplanowane } = uklad();
		dzwiek.odblokuj();
		zaplanowane.splice(0)[0]!.akcja();
		dzwiek.zagraj('praca');
		expect(zdarzenia.slice(1, 3)).toEqual(['suspend:ambient', 'resume:playback']);
	});

	it('spóźniony koniec usypiania nie przełącza nowego sygnału na ambient', async () => {
		const { dzwiek, sesja, zaplanowane } = uklad();
		dzwiek.odblokuj();
		dzwiek.zagraj('odliczanie');
		zaplanowane.filter((z) => !z.anulowane)[0]!.akcja();
		dzwiek.zagraj('praca');
		await new Promise((gotowe) => setTimeout(gotowe, 0));
		expect(sesja.type).toBe('playback');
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

	it('przeglądarka bez Audio Session API dalej gra', async () => {
		const { dzwiek, zdarzenia, uplyw } = uklad({ zSesja: false });
		dzwiek.odblokuj();
		expect(dzwiek.zagraj('przerwa')).toBe(true);
		await uplyw();
		expect(zdarzenia.at(-1)).toBe('suspend:auto');
	});

	it('przeglądarka bez Web Audio nie gra i nie wybucha', () => {
		const { dzwiek } = uklad({ zKontekstem: false });
		dzwiek.odblokuj();
		expect(dzwiek.zagraj('przerwa')).toBe(false);
	});
});
