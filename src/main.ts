import { cofnijDolewke, czas, dekoduj, MINUTA, dolej, doSygnalu, kluczDnia, krotko, nadwyzkaTekst, normalizuj, PLAN, poniedzialek, pustyStan, tydzien, widokDnia, wyzeruj, zacznij, zasygnalizowany, zatrzymaj, zegar, type Rodzaj, type Stan, type StanBloku } from './bak';
import { Aktualizacja } from './aktualizacja';
import { srodowiskoPrzegladarki, type WynikEksportu } from './srodowisko';
import { ulamekPierscienia, wygladBaku } from './wskaznik';

const srodowisko = srodowiskoPrzegladarki(window.__bakPodrobki);
const glowny = document.querySelector<HTMLElement>('#glowny')!;
const ekranTygodnia = document.querySelector<HTMLElement>('#tydzien')!;
const $ = <T extends Element>(ekran: Element, selektor: string) => ekran.querySelector<T>(selektor)!;

function wczytaj(): Stan {
	const tekst = srodowisko.magazyn.wczytaj();
	const stan = dekoduj(tekst);
	if (stan) return stan;
	if (tekst !== null) srodowisko.magazyn.odloz(tekst);
	return pustyStan();
}

let stan = wczytaj();
let przesuniecieTygodni = 0;
const aktualizacja = new Aktualizacja(() => srodowisko.przeladuj());
if (stan.etap) aktualizacja.poczatekSesji();
srodowisko.poNowejWersji(() => aktualizacja.nowaWersja());

function zmien(nowy: Stan) {
	const wczesniejEtap = !!stan.etap;
	stan = nowy;
	srodowisko.magazyn.zapisz(JSON.stringify(stan));
	pilnujEkranu();
	if (wczesniejEtap && !stan.etap) aktualizacja.koniecSesji();
	if (!wczesniejEtap && stan.etap) aktualizacja.poczatekSesji();
	rysuj();
}

function pilnujEkranu() {
	if (stan.etap && srodowisko.widoczna()) void srodowisko.ekran.trzymaj();
	else if (!stan.etap) srodowisko.ekran.pusc();
}

const svgNs = 'http://www.w3.org/2000/svg';
const podzialki = $<SVGGElement>(glowny, '.podzialki');
const luki = { plan: $<SVGPathElement>(glowny, '.luk.plan'), rezerwa: $<SVGPathElement>(glowny, '.luk.rezerwa') };
const wskazowka = $<SVGGElement>(glowny, '.wskazowka');
const postep = $<SVGCircleElement>(glowny, '.postep');
const cyfry = $<HTMLElement>(glowny, '.cyfry');
const nazwa = $<HTMLElement>(glowny, '.nazwa');
const listaBlokow = $<HTMLOListElement>(glowny, '.bloki');
const komunikat = $<HTMLElement>(glowny, '.komunikat');
const stop = $<HTMLButtonElement>(glowny, '[data-akcja="stop"]');
const cofnij = $<HTMLButtonElement>(glowny, '[data-akcja="cofnij"]');
const wynikEksportu = $<HTMLElement>(ekranTygodnia, '.wynik-eksportu');
const formatDnia = new Intl.DateTimeFormat('pl-PL', { weekday: 'short', day: 'numeric', month: 'short' });
const formatZakresu = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short' });
const nazwyDni = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'Sb', 'Nd'];

const nazwaRodzaju: Record<Rodzaj, string> = { praca: 'Praca', przerwa: 'Przerwa' };
const nazwaStanuBloku: Record<StanBloku, string> = { zrobiony: 'zrobiony', trwa: 'w toku', zaczety: 'zaczęty', czeka: 'czeka' };
const tekstEksportu: Record<WynikEksportu, string> = { zapisano: 'Zapisano plik', anulowano: 'Anulowano', blad: 'Nie udało się' };
const dlugosciEtapow: Record<Rodzaj, readonly number[]> = { praca: PLAN.praca, przerwa: PLAN.przerwy };

const przyciskiEtapow = (['praca', 'przerwa'] as const).flatMap((rodzaj) => {
	const rzad = $<HTMLElement>(glowny, `.rzad[data-rodzaj="${rodzaj}"]`);
	const przyciski = dlugosciEtapow[rodzaj].map((minuty) => {
		const przycisk = document.createElement('button');
		przycisk.type = 'button';
		przycisk.className = `przycisk ${rodzaj}`;
		przycisk.textContent = `${nazwaRodzaju[rodzaj]} ${minuty}`;
		przycisk.addEventListener('click', () => {
			srodowisko.dzwiek.odblokuj();
			zmien(zacznij(stan, rodzaj, minuty, srodowisko.teraz()));
		});
		return { przycisk, rodzaj, minuty };
	});
	rzad.prepend(...przyciski.map((p) => p.przycisk));
	return przyciski;
});

function rysujPodzialki(pojemnosc: number) {
	const wyglad = wygladBaku(pojemnosc, 0, 0, PLAN.blokMin * MINUTA);
	if (podzialki.childElementCount === wyglad.podzialki.length) return;
	podzialki.replaceChildren(
		...wyglad.podzialki.map((kat) => {
			const linia = document.createElementNS(svgNs, 'line');
			linia.setAttribute('x1', '20');
			linia.setAttribute('x2', '36');
			linia.setAttribute('y1', '110');
			linia.setAttribute('y2', '110');
			linia.setAttribute('transform', `rotate(${kat} 120 110)`);
			return linia;
		})
	);
}

function rysujGlowny(teraz: number) {
	const w = widokDnia(stan, teraz);
	glowny.querySelector('.dzis')!.textContent = formatDnia.format(teraz);
	const bak = wygladBaku(w.pojemnosc, w.rezerwaZostalo, w.planZostalo, PLAN.blokMin * MINUTA);
	for (const [luk, odcinek] of [[luki.plan, bak.plan], [luki.rezerwa, bak.rezerwa]] as const) {
		luk.setAttribute('stroke-dasharray', odcinek.dasharray);
		luk.setAttribute('stroke-dashoffset', String(odcinek.dashoffset));
		luk.style.visibility = odcinek.widoczny ? 'visible' : 'hidden';
	}
	wskazowka.setAttribute('transform', `rotate(${bak.kat} 120 110)`);
	rysujPodzialki(w.pojemnosc);
	$<HTMLElement>(glowny, '.zostalo b').textContent = w.napisZostalo;
	const zuzyte = $<HTMLElement>(glowny, '.zuzyte');
	zuzyte.textContent = `zużyte ${czas(w.zuzyte)}`;
	if (w.dolewki > 0) zuzyte.append(` · extra +${czas(w.dolewki * PLAN.dolewkaMin * MINUTA)}`);
	if (w.ponad >= MINUTA) {
		const ponad = document.createElement('span');
		ponad.className = 'ponad';
		ponad.textContent = ` · ponad bak +${czas(w.ponad)}`;
		zuzyte.append(ponad);
	}

	const etap = w.etap;
	glowny.dataset.rodzaj = etap?.rodzaj ?? 'brak';
	glowny.dataset.poCzasie = String(!!etap && etap.nadwyzka > 0);
	if (!etap) {
		cyfry.textContent = '—';
		nazwa.textContent = 'Wybierz etap';
		postep.setAttribute('stroke-dashoffset', '1');
	} else {
		const poCzasie = etap.nadwyzka > 0;
		cyfry.textContent = poCzasie ? nadwyzkaTekst(etap.nadwyzka) : zegar(etap.zostalo);
		nazwa.textContent = `${nazwaRodzaju[etap.rodzaj]} ${etap.minuty}${poCzasie ? ' · po czasie' : ''}`;
		postep.setAttribute('stroke-dashoffset', String(poCzasie ? 0 : 1 - ulamekPierscienia(etap.uplynelo, etap.minuty * MINUTA)));
	}
	for (const { przycisk, rodzaj, minuty } of przyciskiEtapow) przycisk.setAttribute('aria-pressed', String(etap?.rodzaj === rodzaj && etap.minuty === minuty));
	stop.disabled = !etap;
	cofnij.hidden = !w.moznaCofnacDolewke;

	while (listaBlokow.childElementCount > w.bloki.length) listaBlokow.lastElementChild!.remove();
	while (listaBlokow.childElementCount < w.bloki.length) listaBlokow.append(document.createElement('li'));
	w.bloki.forEach((blok, i) => {
		const li = listaBlokow.children[i] as HTMLLIElement;
		li.className = 'blok';
		li.dataset.stan = blok.stan;
		li.dataset.extra = String(blok.extra);
		li.style.setProperty('--w', String(blok.wypelnienie));
		li.textContent = String(i + 1);
		li.setAttribute('aria-label', `${blok.extra ? 'Extra blok' : 'Blok'} ${i + 1}: ${nazwaStanuBloku[blok.stan]}`);
	});
	komunikat.textContent = w.komunikat ?? '';
}

function rysujTydzien(teraz: number) {
	const dni = tydzien(stan, teraz, przesuniecieTygodni);
	const start = poniedzialek(teraz, przesuniecieTygodni);
	const koniec = new Date(start);
	koniec.setDate(koniec.getDate() + 6);
	$<HTMLElement>(ekranTygodnia, '.zakres').textContent = przesuniecieTygodni === 0 ? 'Ten tydzień' : `${formatZakresu.format(start)} – ${formatZakresu.format(koniec)}`;
	$<HTMLButtonElement>(ekranTygodnia, '[data-akcja="nastepny"]').disabled = przesuniecieTygodni >= 0;
	const skala = Math.max(dni[0].plan + PLAN.blokMin * MINUTA, ...dni.map((d) => d.praca));
	const slupki = $<HTMLOListElement>(ekranTygodnia, '.slupki');
	slupki.style.setProperty('--plan', String(dni[0].plan / skala));
	const dzisiaj = kluczDnia(teraz);
	slupki.replaceChildren(
		...dni.map((d, i) => {
			const li = document.createElement('li');
			li.className = 'dzien';
			li.dataset.dzis = String(d.klucz === dzisiaj);
			li.setAttribute('aria-label', `${nazwyDni[i]}: ${czas(d.praca)}${d.ponadPlan > 0 ? `, ponad plan ${czas(d.ponadPlan)}` : ''}`);
			const os = document.createElement('div');
			os.className = 'os-slupka';
			const slupek = document.createElement('div');
			slupek.className = 'slupek';
			for (const [klasa, ms] of [['plan', d.praca - d.ponadPlan], ['ponad', d.ponadPlan]] as const) {
				const czesc = document.createElement('div');
				czesc.className = `czesc ${klasa}`;
				czesc.style.height = `${(ms / skala) * 100}%`;
				slupek.append(czesc);
			}
			os.append(slupek);
			const nazwaDnia = document.createElement('span');
			nazwaDnia.className = 'dzien-nazwa';
			nazwaDnia.textContent = nazwyDni[i];
			const czasDnia = document.createElement('span');
			czasDnia.className = 'dzien-czas';
			czasDnia.textContent = krotko(d.praca);
			li.append(os, nazwaDnia, czasDnia);
			return li;
		})
	);
	$<HTMLElement>(ekranTygodnia, '.suma').textContent = `Suma tygodnia: ${czas(dni.reduce((suma, d) => suma + d.praca, 0))}`;
}

function rysuj() {
	const teraz = srodowisko.teraz();
	if (!glowny.hidden) rysujGlowny(teraz);
	if (!ekranTygodnia.hidden) rysujTydzien(teraz);
}

function tik() {
	const teraz = srodowisko.teraz();
	const po = normalizuj(stan, teraz);
	if (po !== stan) return zmien(po);
	if (doSygnalu(stan, teraz) && srodowisko.dzwiek.zagraj(stan.etap!.rodzaj)) return zmien(zasygnalizowany(stan));
	rysuj();
}

const akcje: Record<string, () => void> = {
	stop: () => zmien(zatrzymaj(stan, srodowisko.teraz())),
	dolej: () => zmien(dolej(stan, srodowisko.teraz())),
	cofnij: () => zmien(cofnijDolewke(stan, srodowisko.teraz())),
	wyzeruj: () => {
		if (srodowisko.potwierdz('Wyzerować dziś? Dzisiejsza praca, extra bloki i trwający etap znikną.')) zmien(wyzeruj(stan, srodowisko.teraz()));
	},
	tydzien: () => {
		przesuniecieTygodni = 0;
		wynikEksportu.textContent = '';
		glowny.hidden = true;
		ekranTygodnia.hidden = false;
		rysuj();
		$<HTMLButtonElement>(ekranTygodnia, '[data-akcja="wroc"]').focus();
	},
	wroc: () => {
		ekranTygodnia.hidden = true;
		glowny.hidden = false;
		rysuj();
		$<HTMLButtonElement>(glowny, '[data-akcja="tydzien"]').focus();
	},
	poprzedni: () => {
		przesuniecieTygodni--;
		rysuj();
	},
	nastepny: () => {
		przesuniecieTygodni = Math.min(0, przesuniecieTygodni + 1);
		rysuj();
	},
	eksport: () => {
		const nazwaPliku = `bak-${kluczDnia(srodowisko.teraz())}.json`;
		wynikEksportu.textContent = '';
		void srodowisko.udostepnij(new File([JSON.stringify(stan, null, 2)], nazwaPliku, { type: 'application/json' })).then((wynik) => {
			wynikEksportu.textContent = tekstEksportu[wynik];
		});
	}
};

document.addEventListener('click', (zdarzenie) => {
	const cel = (zdarzenie.target as Element).closest<HTMLElement>('[data-akcja]');
	if (!cel) return;
	srodowisko.dzwiek.odblokuj();
	akcje[cel.dataset.akcja!]?.();
});

$<HTMLElement>(glowny, '.instalacja').hidden = srodowisko.zainstalowana();
$<HTMLElement>(ekranTygodnia, '.wersja').textContent = `Wersja ${__WERSJA__} · ${__DATA_WYDANIA__}`;
srodowisko.poZmianieWidocznosci(() => {
	pilnujEkranu();
	tik();
});
srodowisko.poDotyku(() => srodowisko.dzwiek.odblokuj());
srodowisko.co(250, tik);
pilnujEkranu();
tik();
rysuj();
