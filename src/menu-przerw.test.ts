import { describe, expect, it } from 'vitest';
import { dekodujMenu, dekodujPropozycje, DOMYSLNE_MENU, propozycja, zakoduj, zakresDlaMinut } from './menu-przerw';

describe('menu przerw', () => {
	it('domyślne menu: 6 krótkich (z przekąską siłową), 3 średnie, 3 długie, każda pozycja z flagą ruch', () => {
		expect(['krotka', 'srednia', 'dluga'].map((z) => DOMYSLNE_MENU.filter((p) => p.zakres === z).length)).toEqual([6, 3, 3]);
		expect(DOMYSLNE_MENU.find((p) => p.nazwa.startsWith('Przekąska siłowa'))).toMatchObject({ zakres: 'krotka', ruch: true });
		expect(DOMYSLNE_MENU.every((p) => typeof p.ruch === 'boolean')).toBe(true);
		expect(DOMYSLNE_MENU.find((p) => p.nazwa.includes('Mrówk'))).toMatchObject({ zakres: 'srednia', ruch: true });
	});

	it('zakres do długości przerwy: 5 → krótka, 10–15 → średnia, 20 → długa, Freestyle → średnia', () => {
		expect([5, 10, 15, 20, 30, 0].map(zakresDlaMinut)).toEqual(['krotka', 'srednia', 'srednia', 'dluga', 'dluga', 'srednia']);
	});

	it('propozycja losowa z pasującego zakresu, „inna” omija poprzednią, pusty zakres bierze całe menu', () => {
		expect(propozycja(DOMYSLNE_MENU, 5, 0)?.nazwa).toBe('Woda i 10 przysiadów');
		expect(propozycja(DOMYSLNE_MENU, 5, 0.999)?.nazwa).toMatch(/^Przekąska siłowa/);
		expect(propozycja(DOMYSLNE_MENU, 5, 0, 'Woda i 10 przysiadów')?.nazwa).toBe('Okno i 10 oddechów');
		expect(propozycja(DOMYSLNE_MENU, 20, 0)?.zakres).toBe('dluga');
		const tylkoKrotka = [{ nazwa: 'Woda', zakres: 'krotka' as const, ruch: false }];
		expect(propozycja(tylkoKrotka, 20, 0.5, 'Woda')?.nazwa).toBe('Woda');
		expect(propozycja([], 5, 0)).toBeUndefined();
	});

	it('zapis: puste nazwy wypadają, śmieci i brak = domyślne', () => {
		const menu = [{ nazwa: ' Herbata ', zakres: 'krotka' as const, ruch: false }, { nazwa: '  ', zakres: 'dluga' as const, ruch: true }];
		expect(dekodujMenu(zakoduj(menu))).toEqual([{ nazwa: 'Herbata', zakres: 'krotka', ruch: false }]);
		expect(dekodujMenu(null)).toBe(DOMYSLNE_MENU);
		expect(dekodujMenu('{')).toBe(DOMYSLNE_MENU);
		expect(dekodujMenu('[{"nazwa":"x","zakres":"wieczna","ruch":true}]')).toBe(DOMYSLNE_MENU);
		expect(dekodujMenu('[]')).toEqual([]);
	});

	it('wybrana propozycja: start i nazwa, śmieci = brak', () => {
		expect(dekodujPropozycje('{"start":1,"nazwa":"x"}')).toEqual({ start: 1, nazwa: 'x' });
		expect(dekodujPropozycje(null)).toBeUndefined();
		expect(dekodujPropozycje('nie json')).toBeUndefined();
	});
});
