import { krotko } from './bak';

export type KluczPodsumowania = 'kroki' | 'gleboka' | 'plytka' | 'przerwy' | 'ruch';

export interface DaneDnia {
	kroki: number;
	glebokaMs: number;
	plytkaMs: number;
	przerwyMs: number;
	ruch: number;
	maloPrzerw: boolean;
}

export interface PozycjaPodsumowania {
	klucz: KluczPodsumowania;
	tekst: string;
}

export const PUSTY_DZIEN = 'Dziś jeszcze nic';

const czasNiezerowy = (ms: number) => (krotko(ms) === '0:00' ? undefined : krotko(ms));

export function podsumowanie(d: DaneDnia): PozycjaPodsumowania[] {
	const gleboka = czasNiezerowy(d.glebokaMs);
	const plytka = czasNiezerowy(d.plytkaMs);
	const przerwy = [czasNiezerowy(d.przerwyMs), d.maloPrzerw ? '(mało)' : undefined].filter(Boolean).join(' ');
	const pozycje: (PozycjaPodsumowania | false)[] = [
		d.kroki > 0 && { klucz: 'kroki', tekst: `✓ ${d.kroki}` },
		!!gleboka && { klucz: 'gleboka', tekst: `głęboka ${gleboka}` },
		!!plytka && { klucz: 'plytka', tekst: `płytka ${plytka}` },
		!!przerwy && { klucz: 'przerwy', tekst: `odpocz. ${przerwy}` },
		d.ruch > 0 && { klucz: 'ruch', tekst: `ruch ${d.ruch}×` }
	];
	return pozycje.filter((p): p is PozycjaPodsumowania => !!p);
}

export const tekstPodsumowania = (d: DaneDnia) => podsumowanie(d).map((p) => p.tekst).join(' · ') || PUSTY_DZIEN;
