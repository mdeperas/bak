import { kluczDnia } from './bak';
import { DNI_SERII, WZROST_CELU_MIN } from './czytanie';
import { ustawNapis } from './napis';
import { NAJWIECEJ_MINUT_DNIA, RODZAJE_STOPERA, trwaStopera, type RodzajStopera, type Stoper } from './nawyki';
import { MINUTA, stoper as licznik } from './stoper';
import { CEL_SILOWYCH, pelneMinuty, sumaNawykow, type DzienRazem } from './tydzien';

const ZNAK: Record<RodzajStopera, string> = { czytanie: '📖', bieg: '🏃', rower: '🚴' };
const NAZWA: Record<RodzajStopera, string> = { czytanie: 'Czytanie', bieg: 'Bieg', rower: 'Rowerek' };

export interface Poprawka {
	rodzaj: RodzajStopera;
	minuty: number;
}

export function widokNawykow(glowny: HTMLElement, popraw: (dzien: string, poprawki: Poprawka[]) => void) {
	const $ = <T extends HTMLElement>(selektor: string) => glowny.querySelector<T>(selektor)!;
	const pasek = $<HTMLButtonElement>('.pasek-czytania');
	const przyciskRuchu = $<HTMLButtonElement>('.przycisk-ruchu');
	const okno = $<HTMLDialogElement>('#ruch');
	const silowy = $<HTMLButtonElement>('[data-akcja="silowy"]');
	const poprawianie = $<HTMLDetailsElement>('.popraw-minuty');
	const formularz = $<HTMLFormElement>('.popraw-minuty form');
	const poleMinut = (rodzaj: RodzajStopera) => formularz.elements.namedItem(rodzaj) as HTMLInputElement;
	let dzis: DzienRazem | undefined;

	const wiersze = RODZAJE_STOPERA.map((rodzaj) => {
		const wiersz = document.createElement('div');
		wiersz.className = 'wiersz-nawyku';
		wiersz.dataset.rodzaj = rodzaj;
		const nazwa = document.createElement('b');
		nazwa.textContent = `${ZNAK[rodzaj]} ${NAZWA[rodzaj]}`;
		const minuty = document.createElement('span');
		minuty.className = 'minuty-nawyku';
		const przycisk = document.createElement('button');
		przycisk.type = 'button';
		przycisk.className = 'maly';
		przycisk.dataset.akcja = 'stoper';
		przycisk.dataset.stoper = rodzaj;
		wiersz.append(nazwa, minuty, przycisk);
		return { rodzaj, wiersz, minuty, przycisk };
	});
	$('.stopery').append(...wiersze.map((w) => w.wiersz));

	function wypelnijFormularz() {
		if (!dzis) return;
		formularz.dataset.dzien = dzis.klucz;
		for (const rodzaj of RODZAJE_STOPERA) {
			const pole = poleMinut(rodzaj);
			pole.max = String(NAJWIECEJ_MINUT_DNIA);
			pole.defaultValue = String(pelneMinuty(dzis.nawyki[rodzaj]));
			pole.value = pole.defaultValue;
		}
	}

	poprawianie.addEventListener('toggle', () => {
		if (!poprawianie.open) return;
		wypelnijFormularz();
		formularz.scrollIntoView({ block: 'nearest' });
	});

	formularz.addEventListener('submit', (zdarzenie) => {
		zdarzenie.preventDefault();
		const zmienione = RODZAJE_STOPERA.filter((rodzaj) => poleMinut(rodzaj).value !== poleMinut(rodzaj).defaultValue);
		popraw(formularz.dataset.dzien!, zmienione.map((rodzaj) => ({ rodzaj, minuty: poleMinut(rodzaj).valueAsNumber })));
		poprawianie.open = false;
	});

	function rysujPasek(dzien: DzienRazem, stoper: Stoper | undefined, teraz: number) {
		const { celMin, seria, zaliczony } = dzien.czytanie;
		const czyta = stoper?.rodzaj === 'czytanie';
		pasek.dataset.trwa = String(czyta);
		pasek.dataset.zaliczony = String(zaliczony);
		pasek.setAttribute('aria-label', czyta ? 'Zakończ czytanie' : 'Zacznij czytanie');
		pasek.style.setProperty('--postep', `${Math.min(1, dzien.nawyki.czytanie / (celMin * MINUTA)) * 100}%`);
		ustawNapis($('.minuty-czytania'), `${pelneMinuty(dzien.nawyki.czytanie)}/${celMin} min`);
		ustawNapis($('.seria-czytania'), `seria ${seria}/${DNI_SERII}`);
		const odWczoraj = stoper && kluczDnia(stoper.start) !== dzien.klucz;
		const licznikSesji = czyta ? `${odWczoraj ? 'wcz. ' : ''}${licznik(trwaStopera(stoper, teraz))}` : '';
		ustawNapis($('.sesja-czytania'), licznikSesji || (seria === DNI_SERII ? `jutro ${celMin + WZROST_CELU_MIN}` : ''));
	}

	return {
		otworz() {
			poprawianie.open = false;
			okno.showModal();
		},
		zamknij: () => okno.close(),
		rysuj(tydzien: DzienRazem[], stoper: Stoper | undefined, teraz: number) {
			dzis = tydzien.find((d) => d.klucz === kluczDnia(teraz))!;
			const suma = sumaNawykow(tydzien);
			rysujPasek(dzis, stoper, teraz);
			const trwaRuch = stoper && stoper.rodzaj !== 'czytanie';
			przyciskRuchu.dataset.trwa = String(!!trwaRuch);
			ustawNapis($('.minuty-ruchu'), trwaRuch ? `${ZNAK[stoper.rodzaj]} ${licznik(trwaStopera(stoper, teraz))}` : `🏃 ${pelneMinuty(dzis.nawyki.bieg + dzis.nawyki.rower)} min`);
			ustawNapis($('.silowe-tygodnia'), `siłowy ${suma.silowe}/${CEL_SILOWYCH}`);
			for (const { rodzaj, wiersz, minuty, przycisk } of wiersze) {
				const trwa = stoper?.rodzaj === rodzaj;
				wiersz.dataset.trwa = String(trwa);
				minuty.textContent = `dziś ${pelneMinuty(dzis.nawyki[rodzaj])} · tydzień ${pelneMinuty(suma.nawyki[rodzaj])} min`;
				ustawNapis(przycisk, trwa ? `■ ${licznik(trwaStopera(stoper, teraz))}` : '▶ Start');
				przycisk.setAttribute('aria-label', `${trwa ? 'Zatrzymaj' : 'Zacznij'}: ${NAZWA[rodzaj]}`);
			}
			$('.silowe-w-oknie').textContent = `w tym tygodniu ${suma.silowe}/${CEL_SILOWYCH}`;
			silowy.setAttribute('aria-pressed', String(dzis.silowy));
			ustawNapis(silowy, dzis.silowy ? '✓ Dziś' : 'Odhacz');
		}
	};
}
