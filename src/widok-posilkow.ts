import type { Posilek } from './nawyki';
import type { WynikPoprawki } from './posilki';
import { godzina } from './szczegoly';

const wartoscPola = (o: number) => godzina(o).padStart(5, '0');

interface Wiersz {
	o: number;
	li: HTMLLIElement;
	pole: HTMLInputElement;
	usun: HTMLButtonElement;
}

export function widokPosilkow(glowny: HTMLElement, popraw: (o: number, godzina: string) => WynikPoprawki) {
	const okno = glowny.querySelector<HTMLDialogElement>('#posilki')!;
	const lista = okno.querySelector<HTMLUListElement>('.lista-posilkow')!;
	const pusto = okno.querySelector<HTMLElement>('.brak-posilkow')!;
	const blad = okno.querySelector<HTMLElement>('[role="alert"]')!;
	const zjadlem = okno.querySelector<HTMLButtonElement>('[data-akcja="zjadlem"]')!;
	let wiersze: Wiersz[] = [];
	let wierszZBledem: Wiersz | undefined;
	let wcisniete = false;

	function opisz(wiersz: Wiersz) {
		wiersz.pole.value = wartoscPola(wiersz.o);
		wiersz.usun.setAttribute('aria-label', `Usuń posiłek ${godzina(wiersz.o)}`);
	}

	function zapiszPole(wiersz: Wiersz) {
		if (wiersz.pole.value === wartoscPola(wiersz.o)) return;
		const wynik = popraw(wiersz.o, wiersz.pole.value);
		wierszZBledem = 'blad' in wynik ? wiersz : undefined;
		blad.textContent = 'blad' in wynik ? wynik.blad : '';
		if (!('blad' in wynik)) wiersz.o = wynik.o;
		opisz(wiersz);
	}

	function nowyWiersz(o: number): Wiersz {
		const li = document.createElement('li');
		const znak = document.createElement('span');
		znak.textContent = '🍳';
		znak.setAttribute('aria-hidden', 'true');
		const pole = document.createElement('input');
		pole.type = 'time';
		pole.required = true;
		pole.setAttribute('aria-label', 'Godzina posiłku');
		const usun = document.createElement('button');
		usun.type = 'button';
		usun.className = 'maly usun';
		usun.dataset.akcja = 'usun-posilek';
		usun.textContent = '✕';
		li.append(znak, pole, usun);
		const wiersz = { o, li, pole, usun };
		pole.addEventListener('focusout', () => zapiszPole(wiersz));
		opisz(wiersz);
		return wiersz;
	}

	const edytowany = () => wiersze.find((w) => w.pole === document.activeElement);
	const zapomnijBlad = () => (wierszZBledem = undefined);

	function zapiszEdycje() {
		edytowany()?.pole.blur();
		wiersze.forEach(zapiszPole);
	}

	function ukryjStaryBlad(usuwany?: Wiersz) {
		if (!wierszZBledem || wierszZBledem === usuwany) blad.textContent = '';
	}

	okno.addEventListener('pointerdown', zapomnijBlad, true);
	okno.addEventListener('keydown', zapomnijBlad, true);
	okno.addEventListener('close', zapiszEdycje);
	okno.addEventListener('pointerdown', () => (wcisniete = true), true);
	for (const koniec of ['pointerup', 'pointercancel']) window.addEventListener(koniec, () => (wcisniete = false), true);

	return {
		zapiszEdycje,
		otworz() {
			blad.textContent = '';
			okno.showModal();
		},
		zamknij() {
			zapiszEdycje();
			if (!wierszZBledem) okno.close();
		},
		poDodaniu(o: number) {
			ukryjStaryBlad();
			wiersze.find((w) => w.o === o)?.li.scrollIntoView({ block: 'nearest' });
		},
		doUsuniecia(przycisk: HTMLElement | undefined): number | undefined {
			zapiszEdycje();
			const wiersz = wiersze.find((w) => w.usun === przycisk);
			ukryjStaryBlad(wiersz);
			zjadlem.focus();
			const scalony = wiersze.some((w) => w !== wiersz && w.o === wiersz?.o);
			return scalony ? undefined : wiersz?.o;
		},
		rysuj(posilki: readonly Posilek[]) {
			pusto.hidden = posilki.length > 0;
			if (wcisniete) return;
			if (posilki.length === wiersze.length && posilki.every((p, i) => p.o === wiersze[i].o)) return;
			const wEdycji = edytowany();
			if (wEdycji && posilki.some((p) => p.o === wEdycji.o)) return;
			wiersze = posilki.map((p) => wiersze.find((w) => w.o === p.o) ?? nowyWiersz(p.o));
			lista.replaceChildren(...wiersze.map((w) => w.li));
		}
	};
}
