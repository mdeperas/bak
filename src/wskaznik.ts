export const LUK_STOPNI = 240;

export interface OdcinekLuku {
	dasharray: string;
	dashoffset: number;
	widoczny: boolean;
}

export function odcinekLuku(od: number, dlugosc: number): OdcinekLuku {
	const a = Math.min(1, Math.max(0, od));
	const d = Math.min(1 - a, Math.max(0, dlugosc));
	return { dasharray: `${d} 2`, dashoffset: -a, widoczny: d > 0.0005 };
}

export const katWskazowki = (ulamek: number) => LUK_STOPNI * Math.min(1, Math.max(0, ulamek)) - (LUK_STOPNI - 180) / 2;

export interface WygladBaku {
	rezerwa: OdcinekLuku;
	plan: OdcinekLuku;
	kat: number;
	podzialki: number[];
}

export function wygladBaku(pojemnosc: number, rezerwaZostalo: number, planZostalo: number, blok: number): WygladBaku {
	const r = pojemnosc > 0 ? rezerwaZostalo / pojemnosc : 0;
	const p = pojemnosc > 0 ? planZostalo / pojemnosc : 0;
	const liczba = Math.max(0, Math.round(pojemnosc / blok) - 1);
	return {
		rezerwa: odcinekLuku(0, r),
		plan: odcinekLuku(r, p),
		kat: katWskazowki(r + p),
		podzialki: Array.from({ length: liczba }, (_, i) => katWskazowki(((i + 1) * blok) / pojemnosc))
	};
}

export const ulamekPierscienia = (minelo: number, czas: number) => (czas > 0 ? Math.min(1, Math.max(0, 1 - minelo / czas)) : 0);
