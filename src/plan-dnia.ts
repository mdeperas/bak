import { czas, krotko, kluczDnia, MINUTA, normalizuj, odcinkiDnia, podzialDzisiaj, wPauzie, type Odcinek, type PodzialDnia, type Rodzaj, type Stan } from './bak';
import { chwilaDnia, type Ustawienia } from './dzien';
import { DLUGA_PRZERWA_MIN } from './os';
import { godzina } from './szczegoly';

const BLOKI_DO_CELU = 2;
export const AKTYWNOSCI_PO_POLOWIE: readonly string[] = ['silowy', 'bieg', 'posilek'];
const TEMPO_PLANU = 90 / 110;
const NAJWOLNIEJSZE_TEMPO = 0.25;
const POMIAR_TEMPA_PO = 30 * MINUTA;
const DLUGA_PRZERWA_MS = DLUGA_PRZERWA_MIN * MINUTA;
const PRZERWA_POLOWY_MS = 45 * MINUTA;
const ZAOKRAGLENIE_SPOZNIENIA = 5;

export type FazaPlanu = 'pierwsza' | 'przerwa' | 'druga';

export interface PlanDnia {
	faza: FazaPlanu;
	cel: string;
	koniecPrzerwy: string;
	domkniete: number;
	blok: number;
	prognoza: number;
	spoznienieMin: number;
	przerwaTrwa: boolean;
	zostaloPrzerwyMs: number;
}

const pracujacy = (o: Odcinek) => o.rodzaj !== 'przerwa';

function chwilaPolowy(podzial: PodzialDnia): number | undefined {
	return podzial.etapy.find((e) => e.blok === BLOKI_DO_CELU - 1 && e.zamknal)?.koniec;
}

function wrocilPoPrzerwie(odcinki: Odcinek[], od: number): boolean {
	let wolneOd = od;
	for (const o of odcinki.filter(pracujacy).sort((a, b) => a.start - b.start)) {
		if (o.koniec <= od) continue;
		if (o.start - wolneOd >= PRZERWA_POLOWY_MS) return true;
		wolneOd = Math.max(wolneOd, o.koniec);
	}
	return false;
}

function prognoza(podzial: PodzialDnia, odcinki: Odcinek[], teraz: number): number {
	const bloki = podzial.bloki.slice(0, BLOKI_DO_CELU);
	const zostalo = bloki.reduce((suma, b) => suma + (b.zamkniety ? 0 : Math.max(0, b.pojemnosc - b.praca)), 0);
	if (zostalo === 0) return teraz;
	const start = odcinki[0]?.start ?? teraz;
	const gleboka = odcinki.filter((o) => o.rodzaj === 'praca').reduce((suma, o) => suma + (o.koniec - o.start), 0);
	const tempo = teraz - start >= POMIAR_TEMPA_PO ? Math.min(1, Math.max(NAJWOLNIEJSZE_TEMPO, gleboka / (teraz - start))) : TEMPO_PLANU;
	const przerwaMiedzyBlokami = bloki[0].zamkniety ? 0 : DLUGA_PRZERWA_MS;
	return teraz + zostalo / tempo + przerwaMiedzyBlokami;
}

export function planDnia(odcinki: Odcinek[], podzial: PodzialDnia, wToku: Rodzaj | undefined, teraz: number, u: Ustawienia): PlanDnia | undefined {
	const cel = chwilaDnia(teraz, u.celBlokow);
	const koniecPrzerwy = chwilaDnia(teraz, u.koniecPrzerwy);
	const domkniete = podzial.bloki.slice(0, BLOKI_DO_CELU).filter((b) => b.zamkniety).length;
	const polowa = chwilaPolowy(podzial);
	const poczatekPrzerwy = Math.min(polowa ?? Infinity, cel);
	const pracowalPrzedCelem = odcinki.some((o) => o.start < cel);
	if (teraz >= cel && !pracowalPrzedCelem) return undefined;
	if (odcinki.length === 0 && teraz < chwilaDnia(teraz, u.poczatek)) return undefined;
	const faza: FazaPlanu =
		teraz < poczatekPrzerwy ? 'pierwsza' : teraz >= koniecPrzerwy || wrocilPoPrzerwie(odcinki, poczatekPrzerwy) ? 'druga' : 'przerwa';
	const koniecBlokow = prognoza(podzial, odcinki, teraz);
	const spoznienie = (koniecBlokow - cel) / MINUTA;
	return {
		faza,
		cel: u.celBlokow,
		koniecPrzerwy: u.koniecPrzerwy,
		domkniete,
		blok: Math.min(BLOKI_DO_CELU, domkniete + 1),
		prognoza: koniecBlokow,
		spoznienieMin: spoznienie > 0 ? Math.max(ZAOKRAGLENIE_SPOZNIENIA, Math.round(spoznienie / ZAOKRAGLENIE_SPOZNIENIA) * ZAOKRAGLENIE_SPOZNIENIA) : 0,
		przerwaTrwa: wToku === 'przerwa',
		zostaloPrzerwyMs: Math.max(0, koniecPrzerwy - teraz)
	};
}

export function planDzisiaj(surowy: Stan, teraz: number, u: Ustawienia): PlanDnia | undefined {
	const stan = normalizuj(surowy, teraz);
	const klucz = kluczDnia(teraz);
	const etap = stan.etap && !wPauzie(stan.etap) ? stan.etap.rodzaj : undefined;
	return planDnia(odcinkiDnia(stan, klucz, teraz), podzialDzisiaj(stan, klucz, teraz), etap, teraz, u);
}

const bezZera = (hhmm: string) => hhmm.replace(/^0/, '');

const czasPrzerwy = (ms: number) => krotko(Math.ceil(ms / MINUTA) * MINUTA);

export function tekstPlanu(p: PlanDnia): string {
	const cel = bezZera(p.cel);
	const koniec = bezZera(p.koniecPrzerwy);
	if (p.faza === 'pierwsza') {
		const tempo = p.spoznienieMin > 0 ? `spóźnienie ~${czas(p.spoznienieMin * MINUTA)}` : `zdążysz · ~${godzina(p.prognoza)}`;
		return `Do ${cel} · blok ${p.blok}/${BLOKI_DO_CELU} · ${tempo}`;
	}
	if (p.faza === 'przerwa') {
		if (p.przerwaTrwa) return `Przerwa do ${koniec} · zostało ${czasPrzerwy(p.zostaloPrzerwyMs)}`;
		const bloki = p.domkniete === BLOKI_DO_CELU ? `Bloki 1–${BLOKI_DO_CELU} ✓` : `Już ${cel} · bloki ${p.domkniete}/${BLOKI_DO_CELU}`;
		return `${bloki} · czas na przerwę do ${koniec}`;
	}
	return 'Druga połowa · dokończ robotę';
}

export const tekstKartyPolowy = (p: PlanDnia) => `Trening i obiad · do ${bezZera(p.koniecPrzerwy)}`;
