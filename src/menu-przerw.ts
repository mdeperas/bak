export type Zakres = 'krotka' | 'srednia' | 'dluga';

export interface PozycjaMenu {
	nazwa: string;
	zakres: Zakres;
	ruch: boolean;
}

export const ZAKRESY: { zakres: Zakres; opis: string }[] = [
	{ zakres: 'krotka', opis: '5 min' },
	{ zakres: 'srednia', opis: '10–15 min' },
	{ zakres: 'dluga', opis: '20–30 min' }
];

export const DOMYSLNE_MENU: PozycjaMenu[] = [
	{ nazwa: 'Woda i 10 przysiadów', zakres: 'krotka', ruch: true },
	{ nazwa: 'Okno i 10 oddechów', zakres: 'krotka', ruch: false },
	{ nazwa: 'Rozciąganie karku i bioder', zakres: 'krotka', ruch: true },
	{ nazwa: 'Przejście po mieszkaniu', zakres: 'krotka', ruch: true },
	{ nazwa: '10 pompek', zakres: 'krotka', ruch: true },
	{ nazwa: 'Przekąska siłowa: 1 seria (pompki, przysiady z obciążeniem, wiosłowanie z gumą, podciąganie)', zakres: 'krotka', ruch: true },
	{ nazwa: 'Spacer z Mrówką dookoła bloku', zakres: 'srednia', ruch: true },
	{ nazwa: 'Szybkie zadanie domowe', zakres: 'srednia', ruch: false },
	{ nazwa: 'Krótka seria ćwiczeń', zakres: 'srednia', ruch: true },
	{ nazwa: 'Dłuższy spacer', zakres: 'dluga', ruch: true },
	{ nazwa: 'Posiłek bez ekranu', zakres: 'dluga', ruch: false },
	{ nazwa: 'Trening na pół gwizdka', zakres: 'dluga', ruch: true }
];

export function zakresDlaMinut(minuty: number): Zakres {
	if (minuty <= 0) return 'srednia';
	if (minuty <= 7) return 'krotka';
	return minuty <= 17 ? 'srednia' : 'dluga';
}

const pozycja = (w: unknown): w is PozycjaMenu => {
	const p = w as PozycjaMenu;
	return typeof w === 'object' && w !== null && typeof p.nazwa === 'string' && ZAKRESY.some((z) => z.zakres === p.zakres) && typeof p.ruch === 'boolean';
};

export function dekodujMenu(tekst: string | null): PozycjaMenu[] {
	if (tekst === null) return DOMYSLNE_MENU;
	try {
		const w = JSON.parse(tekst) as unknown;
		return Array.isArray(w) && w.every(pozycja) ? w : DOMYSLNE_MENU;
	} catch {
		return DOMYSLNE_MENU;
	}
}

export const zakoduj = (menu: PozycjaMenu[]) => JSON.stringify(menu.filter((p) => p.nazwa.trim() !== '').map((p) => ({ ...p, nazwa: p.nazwa.trim() })));

export function propozycja(menu: PozycjaMenu[], minuty: number, los: number, poprzednia?: string): PozycjaMenu | undefined {
	const pasujace = menu.filter((p) => p.nazwa.trim() !== '' && p.zakres === zakresDlaMinut(minuty));
	const zrodlo = pasujace.length > 0 ? pasujace : menu.filter((p) => p.nazwa.trim() !== '');
	const inne = zrodlo.length > 1 ? zrodlo.filter((p) => p.nazwa !== poprzednia) : zrodlo;
	return inne[Math.min(inne.length - 1, Math.floor(los * inne.length))];
}

export interface WybranaPropozycja {
	start: number;
	nazwa: string;
}

export function dekodujPropozycje(tekst: string | null): WybranaPropozycja | undefined {
	try {
		const w = JSON.parse(tekst ?? 'null') as WybranaPropozycja | null;
		return w && typeof w.start === 'number' && typeof w.nazwa === 'string' ? w : undefined;
	} catch {
		return undefined;
	}
}
