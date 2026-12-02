import { cofnijOdhaczenie, czas, wPauzie, wznow, plytkaDzisiaj, RODZAJE, ustawOknoRuchu, ustawStartJutro, ustawTreningDzis, WERSJE_RUCHU, type WersjaRuchu, dekoduj, MINUTA, najwiecejWBloku, doSygnalu, kluczDnia, krotko, normalizuj, odhaczPrzerwe, PLAN, poniedzialek, poprawBlok, pustyStan, ruchDzisiaj, tydzien, ustawZmeczenie, widokDnia, wyzeruj, zacznij, zamknijKrok, zasygnalizowany, zatrzymaj, zmeczenieDzisiaj, zmienKrok, type Blok, type DzienTygodnia, type Rodzaj, type Stan, type WidokDnia } from './bak';
import { Aktualizacja } from './aktualizacja';
import { dekodujAkceptacje, moznaZaakceptowac, zaakceptowany } from './akceptacja';
import { dekodujDziennik, zKorekta } from './dziennik';
import { godzina, opisPozycji, szczegolyBlokow, zakresBloku, type Pozycja } from './szczegoly';
import { srodowiskoPrzegladarki, type WynikEksportu } from './srodowisko';
import { aktywnyBlok, dlugaPrzerwa, paski, zrobioneMinuty } from './paski';
import { DLUGA_PRZERWA_MIN, osDzisiaj, SZABLON, szablonMs, type DlugaPrzerwa, type OsBloku } from './os';
import { opisDanych, odczytaj, zakoduj, type Paczka, type Wczytane } from './przenoszenie';
import { stuknijRodzaj, WYBIERZ_DLUGOSC, wyborRodzaju } from './sterowanie';
import { maloPrzerw } from './przerwy';
import { chwila, ostatniaMinuta, sygnalKonca, tykniecie, type Chwila } from './sygnaly';
import { czasKroku, domknieteDzisiaj, KROK_MS, komunikatKroku, liczbaKrokow, podpowiedz, sygnalKroku, widokKroku, type WidokKroku } from './kroki';
import { osDnia } from './os-dnia';
import { podsumowanie, tekstPodsumowania, type DaneDnia } from './podsumowanie';
import { dekodujUstawienia, dekodujZagrane, doZagrania, komunikatPrzypomnienia, nastepnyTrening, NAZWA_TRENINGU, ocenaDnia, OPIS_OCENY, poDomknieciu, przypomnieniaDnia, biezacyKrokRytualu, TRENINGI, treningDnia, WERSJE_RUCHU_OPIS, wOknieRuchu, type Trening, type Ustawienia } from './dzien';
import { dekodujMenu, dekodujPropozycje, DOMYSLNE_MENU, propozycja, ZAKRESY, zakoduj as zakodujMenu, type PozycjaMenu, type WybranaPropozycja } from './menu-przerw';
import { dopisek, duchCyfr, FREESTYLE, stoper, type Faza } from './stoper';
import { migawka, zdarzenia, type Migawka } from './zdarzenia';
import { wyspa } from './wyspa';

const srodowisko = srodowiskoPrzegladarki(window.__bakPodrobki);
const glowny = document.querySelector<HTMLElement>('#glowny')!;
const ekranTygodnia = document.querySelector<HTMLElement>('#tydzien')!;
const ekranUstawien = document.querySelector<HTMLElement>('#ustawienia')!;
const ekranDomkniecia = document.querySelector<HTMLElement>('#domkniecie')!;
const $ = <T extends Element>(ekran: Element, selektor: string) => ekran.querySelector<T>(selektor)!;

function wczytaj(): Stan {
	const tekst = srodowisko.magazyn.wczytaj();
	const stan = dekoduj(tekst);
	if (stan) return stan;
	if (tekst !== null) srodowisko.magazyn.odloz(tekst);
	return pustyStan();
}

let stan = wczytaj();
let dziennik = dekodujDziennik(srodowisko.dziennik.wczytaj());
let akceptacja = dekodujAkceptacje(srodowisko.akceptacja.wczytaj());
let menuPrzerw = dekodujMenu(srodowisko.menuPrzerw.wczytaj());
let wybranaPropozycja = dekodujPropozycje(srodowisko.propozycja.wczytaj());
let ustawienia = dekodujUstawienia(srodowisko.ustawienia.wczytaj());
let rytualOdhaczony = dekodujZagrane(srodowisko.rytual.wczytaj(), kluczDnia(srodowisko.teraz()));
let przesuniecieTygodni = 0;
const aktualizacja = new Aktualizacja(() => srodowisko.przeladuj());
if (stan.etap) aktualizacja.poczatekSesji();
srodowisko.poNowejWersji(() => aktualizacja.nowaWersja());
window.rytmWyspa = () => wyspa(stan, akceptacja, srodowisko.teraz());

function pokazStan(nowy: Stan) {
	const wczesniejEtap = !!stan.etap;
	stan = nowy;
	pilnujEkranu();
	if (wczesniejEtap && !stan.etap) aktualizacja.koniecSesji();
	if (!wczesniejEtap && stan.etap) aktualizacja.poczatekSesji();
	rysuj();
}

function zmien(nowy: Stan) {
	srodowisko.magazyn.zapisz(JSON.stringify(nowy));
	pokazStan(nowy);
}

function pilnujEkranu() {
	if (stan.etap && srodowisko.widoczna()) void srodowisko.ekran.trzymaj();
	else if (!stan.etap) srodowisko.ekran.pusc();
}

const postep = $<SVGPathElement>(glowny, '.postep');
const pierscien = $<HTMLElement>(glowny, '.pierscien');
const cyfry = $<HTMLElement>(glowny, '.cyfry');
const dopisekNadwyzki = $<HTMLElement>(glowny, '.dopisek');
const nazwa = $<HTMLElement>(glowny, '.nazwa');
const listaPaskow = $<HTMLOListElement>(glowny, '.paski');
const komunikat = $<HTMLElement>(glowny, '.komunikat');
const stop = $<HTMLButtonElement>(glowny, '[data-akcja="stop"]');
const przyciskMenu = $<HTMLButtonElement>(glowny, '#menu-przycisk');
const listaMenu = $<HTMLElement>(glowny, '#menu-lista');
const pozycjaPoprawy = $<HTMLButtonElement>(listaMenu, '[data-akcja="popraw"]');
const pozycjaTreningu = $<HTMLButtonElement>(listaMenu, '[data-akcja="trening-dzis"]');
const podpowiedzPoprawy = $<HTMLElement>(listaMenu, '#popraw-podpowiedz');
const korekta = $<HTMLDialogElement>(glowny, '#korekta');
const arkusz = $<HTMLDialogElement>(glowny, '#arkusz-bloku');
const przyciskArkusza = (wartosc: string) => $<HTMLButtonElement>(arkusz, `button[value="${wartosc}"]`);
const oknoSzczegolow = $<HTMLDialogElement>(glowny, '#szczegoly-bloku');
const wyborBloku = $<HTMLSelectElement>(korekta, 'select');
const poleZrobione = $<HTMLInputElement>(korekta, 'input');
const wynikEksportu = $<HTMLElement>(ekranTygodnia, '.wynik-eksportu');
const formatDnia = new Intl.DateTimeFormat('pl-PL', { weekday: 'short', day: 'numeric', month: 'short' });
const formatZakresu = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short' });
const nazwyDni = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'Sb', 'Nd'];

const nazwaRodzaju: Record<Rodzaj, string> = { praca: 'Głęboka', plytka: 'Płytka', przerwa: 'Odpoczynek' };
const tekstEksportu: Record<WynikEksportu, string> = { zapisano: 'Zapisano plik', anulowano: 'Anulowano', blad: 'Nie udało się' };
const dlugosciPrzerwy: readonly number[] = [...PLAN.przerwy, FREESTYLE];
const nazwyZakresow = Object.fromEntries(ZAKRESY.map((z) => [z.zakres, z.opis]));
const opisFazy: Partial<Record<Faza, string>> = { przekroczony: ' · po czasie' };
const nazwaDlugosci = (minuty: number) => (minuty === FREESTYLE ? 'Freestyle' : `${minuty} min`);
const krotkaDlugosc = (minuty: number) => (minuty === FREESTYLE ? 'Free' : String(minuty));

type Rozwijane = 'plytka' | 'przerwa' | 'menu';

interface Rozwijany {
	przycisk: HTMLButtonElement;
	panel: HTMLElement;
	obszar: HTMLElement;
}

function rozwijany(selektor: string): Rozwijany {
	const obszar = $<HTMLElement>(glowny, selektor);
	const przycisk = $<HTMLButtonElement>(obszar, ':scope > button[aria-controls]');
	return { obszar, przycisk, panel: $<HTMLElement>(obszar, `#${przycisk.getAttribute('aria-controls')}`) };
}

const rozwijane: Record<Rozwijane, Rozwijany> = {
	menu: rozwijany('.menu'),
	plytka: rozwijany('.wybor[data-rodzaj="plytka"]'),
	przerwa: rozwijany('.wybor[data-rodzaj="przerwa"]')
};
let rozwiniete: Rozwijane | undefined;
const przyciskGlebokiej = $<HTMLButtonElement>(glowny, '.przycisk.praca');
const przyciskiRodzajow: Record<Rodzaj, HTMLButtonElement> = { praca: przyciskGlebokiej, plytka: rozwijane.plytka.przycisk, przerwa: rozwijane.przerwa.przycisk };
const dlugoscPrzerwyNaPrzycisku = $<HTMLElement>(rozwijane.przerwa.przycisk, '.dlugosc');

const pozycjeMenu = () => [...listaMenu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([hidden])')];

function rozwin(co?: Rozwijane) {
	rozwiniete = co;
	for (const [klucz, { przycisk, panel }] of Object.entries(rozwijane)) {
		przycisk.setAttribute('aria-expanded', String(klucz === co));
		panel.hidden = klucz !== co;
	}
	if (co === 'menu') pozycjeMenu()[0]?.focus();
}

function zwinIWrocDo() {
	if (!rozwiniete) return;
	const { przycisk } = rozwijane[rozwiniete];
	rozwin();
	przycisk.focus();
}

for (const [klucz, { przycisk, obszar }] of Object.entries(rozwijane) as [Rozwijane, Rozwijany][]) {
	przycisk.addEventListener('click', () => {
		const przelaczRozwiniecie = () => rozwin(rozwiniete === klucz ? undefined : klucz);
		if (klucz === 'menu') return przelaczRozwiniecie();
		const wynik = stuknijRodzaj(stan, klucz, srodowisko.teraz());
		if (wynik === WYBIERZ_DLUGOSC) return przelaczRozwiniecie();
		rozwin();
		zmien(wynik);
	});
	obszar.addEventListener('focusout', (zdarzenie) => {
		const dokad = zdarzenie.relatedTarget as Node | null;
		if (rozwiniete === klucz && dokad && !obszar.contains(dokad)) rozwin();
	});
}

const przyciskiEtapow = (['przerwa'] as const).flatMap((rodzaj) => {
	const opcje = dlugosciPrzerwy.map((minuty) => {
		const opcja = document.createElement('button');
		opcja.type = 'button';
		opcja.className = `przycisk opcja ${rodzaj}`;
		opcja.setAttribute('aria-label', `${nazwaRodzaju[rodzaj]} ${nazwaDlugosci(minuty)}`);
		if (minuty === FREESTYLE) {
			opcja.classList.add('freestyle');
			opcja.textContent = 'Freestyle';
		} else {
			const jednostka = document.createElement('small');
			jednostka.textContent = 'min';
			opcja.append(String(minuty), jednostka);
		}
		opcja.addEventListener('click', () => {
			rozwin();
			zmien(zacznij(stan, rodzaj, minuty, srodowisko.teraz()));
		});
		return { przycisk: opcja, rodzaj, minuty };
	});
	rozwijane[rodzaj].panel.append(...opcje.map((o) => o.przycisk));
	return opcje;
});

function element<K extends keyof HTMLElementTagNameMap = 'span'>(klasa: string, tag = 'span' as K): HTMLElementTagNameMap[K] {
	const e = document.createElement(tag);
	e.className = klasa;
	return e;
}

function nowyPasek() {
	const li = element('pasek-bloku', 'li');
	const przycisk = element('przycisk-paska');
	przycisk.setAttribute('role', 'button');
	przycisk.tabIndex = 0;
	const tor = element('tor');
	const sloty = element('sloty');
	sloty.append(
		...SZABLON.map((slot) => {
			const e = element('slot');
			e.dataset.rodzaj = slot.rodzaj;
			return e;
		})
	);
	const podzialki = element('podzialki');
	podzialki.append(...SZABLON.slice(1).map(() => element('podzialka')));
	tor.append(sloty, element('wypelnienie'), podzialki);
	const opis = element('opis-paska');
	opis.setAttribute('aria-hidden', 'true');
	przycisk.append(element('podpis'), tor, opis);
	const przerwa = element('dluga-przerwa', 'div');
	przerwa.setAttribute('role', 'img');
	const torPrzerwy = element('tor-przerwy');
	torPrzerwy.append(element('wypelnienie-przerwy'), element('prog-przerwy'));
	const srodek = element('srodek-przerwy');
	const nazwaPrzerwy = element('nazwa-przerwy');
	nazwaPrzerwy.textContent = 'długa przerwa';
	srodek.append(torPrzerwy, nazwaPrzerwy);
	const opisPrzerwy = element('opis-przerwy');
	srodek.setAttribute('aria-hidden', 'true');
	opisPrzerwy.setAttribute('aria-hidden', 'true');
	przerwa.append(element('podpis-przerwy'), srodek, opisPrzerwy);
	li.append(przycisk, przerwa);
	return li;
}

const paskiDoArkusza = () => [...listaPaskow.querySelectorAll<HTMLElement>('.przycisk-paska')];

function stuknietyPasek(cel: EventTarget | null) {
	const pasek = (cel as Element | null)?.closest<HTMLElement>('.przycisk-paska');
	if (!pasek) return;
	const blok = paskiDoArkusza().indexOf(pasek);
	if (widokDnia(stan, srodowisko.teraz()).bloki[blok]?.stan === 'zrobiony') otworzSzczegoly(blok);
	else otworzArkusz(blok);
}

listaPaskow.addEventListener('click', (e) => stuknietyPasek(e.target));
listaPaskow.addEventListener('keydown', (e) => {
	if (e.key !== 'Enter' && e.key !== ' ') return;
	e.preventDefault();
	stuknietyPasek(e.target);
});

const procent = (ms: number, dlugosc: number) => `${(ms / dlugosc) * 100}%`;

function rozmiesc(e: HTMLElement, od: number, ms: number, dlugosc: number) {
	e.style.left = procent(od, dlugosc);
	e.style.width = procent(ms, dlugosc);
}

function dopasujLiczbe(rodzic: Element, liczba: number, nowy: () => Element) {
	while (rodzic.childElementCount > liczba) rodzic.lastElementChild!.remove();
	while (rodzic.childElementCount < liczba) rodzic.append(nowy());
}

function rysujOs(tor: Element, os: OsBloku) {
	const sloty = tor.querySelector('.sloty')!.children;
	const podzialki = tor.querySelector('.podzialki')!.children;
	(tor as HTMLElement).style.setProperty('--szerokosc-osi', String(os.szerokosc));
	os.sloty.forEach((slot, i) => {
		rozmiesc(sloty[i] as HTMLElement, slot.od, slot.do - slot.od, os.dlugosc);
		if (i > 0) (podzialki[i - 1] as HTMLElement).style.left = procent(slot.od, os.dlugosc);
	});
	const wypelnienie = tor.querySelector('.wypelnienie')!;
	dopasujLiczbe(wypelnienie, os.segmenty.length, () => element('odcinek'));
	os.segmenty.forEach((segment, i) => {
		const e = wypelnienie.children[i] as HTMLElement;
		e.dataset.rodzaj = segment.rodzaj;
		e.dataset.trwa = String(segment.trwa);
		rozmiesc(e, segment.od, segment.do - segment.od, os.dlugosc);
	});
}

function rysujDlugaPrzerwe(e: HTMLElement, przerwa: DlugaPrzerwa, poBloku: number, ostatnia: boolean, nastepna: boolean) {
	const widok = dlugaPrzerwa(przerwa, poBloku, ostatnia, nastepna);
	e.hidden = !widok.widoczna;
	e.setAttribute('aria-label', widok.etykieta);
	e.dataset.trwa = String(widok.trwa);
	e.dataset.wystarczy = String(widok.wystarczy);
	e.dataset.pusta = String(widok.pusta);
	e.dataset.zwinieta = String(widok.zwinieta);
	e.style.setProperty('--szerokosc-przerwy', String(Math.min(1, przerwa.dlugosc / szablonMs)));
	(e.querySelector('.wypelnienie-przerwy') as HTMLElement).style.width = procent(przerwa.ms, przerwa.dlugosc);
	(e.querySelector('.prog-przerwy') as HTMLElement).style.left = procent(DLUGA_PRZERWA_MIN * MINUTA, przerwa.dlugosc);
	e.querySelector('.opis-przerwy')!.textContent = widok.opis;
}

function rysujPaski(bloki: Blok[], teraz: number) {
	const szczegoly = szczegolyBlokow(stan, dziennik, teraz);
	const lista = paski(bloki, bloki.map((_, i) => zakresBloku(szczegoly[i])));
	const os = osDzisiaj(stan, teraz);
	dopasujLiczbe(listaPaskow, lista.length, nowyPasek);
	lista.forEach((pasek, i) => {
		const li = listaPaskow.children[i] as HTMLLIElement;
		li.dataset.stan = pasek.stan;
		li.dataset.extra = String(pasek.extra);
		li.dataset.aktywny = String(pasek.aktywny);
		li.querySelector('.przycisk-paska')!.setAttribute('aria-label', pasek.etykieta);
		li.querySelector('.podpis')!.textContent = pasek.podpis;
		li.querySelector('.opis-paska')!.textContent = pasek.opis;
		rysujOs(li.querySelector('.tor')!, os.bloki[i]);
		rysujDlugaPrzerwe(li.querySelector('.dluga-przerwa')!, os.dlugiePrzerwy[i], i, i === lista.length - 1, pasek.aktywny);
	});
	return os;
}

const klasyZdarzen = ['zdarzenie-start', 'zdarzenie-koniec', 'zdarzenie-blok', 'wjazd'];
let poprzedniaMigawka: Migawka | undefined;

const zdejmijZdarzenia = (element: Element) => element.classList.remove(...klasyZdarzen);
const wymusPrzeliczenieStylu = (element: Element) => void (element as HTMLElement).offsetWidth;

function zagraj(element: Element | undefined, klasa: string) {
	if (!element) return;
	zdejmijZdarzenia(element);
	wymusPrzeliczenieStylu(element);
	element.classList.add(klasa);
}

glowny.addEventListener('animationend', (zdarzenie) => zdejmijZdarzenia(zdarzenie.target as Element));

function animujZdarzenia(etap: Stan['etap'], poCzasie: boolean, bloki: Blok[]) {
	const obecna = migawka(etap?.start, poCzasie, bloki.map((b) => b.stan));
	const z = zdarzenia(poprzedniaMigawka, obecna);
	poprzedniaMigawka = obecna;
	if (z.start) zagraj(pierscien, 'zdarzenie-start');
	if (z.koniec) zagraj(pierscien, 'zdarzenie-koniec');
	for (const i of z.skonczoneBloki) zagraj(listaPaskow.children[i], 'zdarzenie-blok');
}

const podsumowanieDnia = $<HTMLElement>(glowny, '.podsumowanie');
const pustyDzien = $<HTMLElement>(podsumowanieDnia, '.pusty-dzien');
const wartoscPodsumowania = (selektor: string) => $<HTMLElement>(podsumowanieDnia, selektor);

function daneDnia(teraz: number, glebokaMs: number, przerwyMs: number): DaneDnia {
	return { kroki: domknieteDzisiaj(stan, teraz), glebokaMs, plytkaMs: plytkaDzisiaj(stan, teraz), przerwyMs, ruch: ruchDzisiaj(stan, teraz).razy, maloPrzerw: maloPrzerw(glebokaMs, przerwyMs) };
}

function pokazPodsumowanie(teraz: number, glebokaMs: number, przerwyMs: number) {
	const d = daneDnia(teraz, glebokaMs, przerwyMs);
	const widoczne = new Set(podsumowanie(d).map((p) => p.klucz));
	for (const pozycja of podsumowanieDnia.querySelectorAll<HTMLElement>('[data-pozycja]')) pozycja.hidden = !widoczne.has(pozycja.dataset.pozycja as never);
	pustyDzien.hidden = widoczne.size > 0;
	wartoscPodsumowania('[data-kroki]').textContent = String(d.kroki);
	wartoscPodsumowania('[data-suma="praca"]').textContent = krotko(glebokaMs);
	wartoscPodsumowania('[data-suma="plytka"]').textContent = krotko(d.plytkaMs);
	const przerwy = wartoscPodsumowania('[data-suma="przerwy"]');
	przerwy.textContent = krotko(przerwyMs);
	przerwy.hidden = krotko(przerwyMs) === '0:00';
	wartoscPodsumowania('.uwaga-przerw').textContent = d.maloPrzerw ? '(mało)' : '';
	wartoscPodsumowania('[data-ruch]').textContent = `${d.ruch}×`;
	const etap = stan.etap && !wPauzie(stan.etap) ? stan.etap.rodzaj : undefined;
	for (const [pozycja, rodzaj] of [['gleboka', 'praca'], ['plytka', 'plytka'], ['przerwy', 'przerwa']] as const) wartoscPodsumowania(`[data-pozycja="${pozycja}"]`).dataset.trwa = String(etap === rodzaj);
	podsumowanieDnia.setAttribute('aria-label', `Dziś: ${tekstPodsumowania(d)}`);
}

const osDniaElement = $<HTMLElement>(glowny, '.os-dnia');
const odcinkiDnia = $<HTMLElement>(osDniaElement, '.odcinki-dnia');
const terazDnia = $<HTMLElement>(osDniaElement, '.teraz-dnia');
const podpisyOsi = $<HTMLElement>(osDniaElement, '.podpisy-osi');
const ZNAK_KOTWICY = { ruch: '🏃', domkniecie: '✓' } as const;
const OPIS_KOTWICY = { ruch: 'ruch', domkniecie: 'domknięcie dnia' } as const;

function rysujOsDnia(teraz: number) {
	const os = osDnia(stan, teraz, ustawienia);
	dopasujLiczbe(odcinkiDnia, os.segmenty.length, () => element('odcinek-dnia'));
	os.segmenty.forEach((segment, i) => {
		const e = odcinkiDnia.children[i] as HTMLElement;
		e.dataset.rodzaj = segment.rodzaj;
		e.dataset.trwa = String(segment.trwa);
		e.style.left = `${segment.od * 100}%`;
		e.style.width = `${segment.szerokosc * 100}%`;
	});
	terazDnia.hidden = os.teraz === undefined;
	if (os.teraz !== undefined) terazDnia.style.left = `${os.teraz * 100}%`;
	const podpisy = [{ rodzaj: 'od', pozycja: 0, tekst: os.od }, ...os.kotwice.map((k) => ({ rodzaj: k.rodzaj, pozycja: k.pozycja, tekst: `${ZNAK_KOTWICY[k.rodzaj]} ${k.godzina.replace(/^0/, '')}` }))];
	dopasujLiczbe(podpisyOsi, podpisy.length, () => element('podpis-osi'));
	podpisy.forEach((p, i) => {
		const e = podpisyOsi.children[i] as HTMLElement;
		e.dataset.rodzaj = p.rodzaj;
		e.dataset.krawedz = p.pozycja >= 0.9 ? 'prawa' : p.pozycja <= 0.1 ? 'lewa' : 'srodek';
		e.style.left = `${p.pozycja * 100}%`;
		e.textContent = p.tekst;
	});
	const kotwice = os.kotwice.map((k) => `${OPIS_KOTWICY[k.rodzaj]} ${k.godzina}`).join(', ');
	osDniaElement.setAttribute('aria-label', `Oś dnia ${os.od}–${os.do}${os.teraz === undefined ? '' : `, teraz ${godzina(teraz)}`}, ${kotwice}`);
}

const pierscienEtapu = (etap: NonNullable<WidokDnia['etap']>, krok: WidokKroku | undefined) => (etap.rodzaj === 'praca' && krok ? Math.min(1, krok.praca / KROK_MS) : etap.pierscien);

const blokiDnia = $<HTMLDetailsElement>(glowny, '.bloki-dnia');
blokiDnia.open = srodowisko.bloki.wczytaj() === 'otwarte';
blokiDnia.addEventListener('toggle', () => srodowisko.bloki.zapisz(blokiDnia.open ? 'otwarte' : 'zwiniete'));

const przyciskAkceptacji = $<HTMLButtonElement>(glowny, '.akceptuj');

function zaakceptuj() {
	if (przyciskAkceptacji.hidden || !stan.etap) return;
	akceptacja = stan.etap.start;
	srodowisko.akceptacja.zapisz(String(akceptacja));
	rysuj();
}

przyciskAkceptacji.addEventListener('click', zaakceptuj);
pierscien.addEventListener('click', zaakceptuj);

const polaKroku = {
	czas: $<HTMLElement>(glowny, '.czas-kroku'),
	podpis: $<HTMLElement>(glowny, '.podpis-czasu-kroku'),
	wartosc: $<HTMLElement>(glowny, '.wartosc-czasu-kroku'),
	karta: $<HTMLElement>(glowny, '.karta-kroku'),
	celTeraz: $<HTMLButtonElement>(glowny, '.cel-teraz'),
	trescCelu: $<HTMLElement>(glowny, '.tresc-celu'),
	notatka: $<HTMLInputElement>(glowny, '.notatka-kroku'),
	przerwij: $<HTMLButtonElement>(glowny, '[data-akcja="przerwij"]'),
	propozycja: $<HTMLElement>(glowny, '.propozycja'),
	trescPropozycji: $<HTMLElement>(glowny, '.tresc-propozycji'),
	zrobione: $<HTMLButtonElement>(glowny, '[data-akcja="zrobione"]'),
	trening: $<HTMLElement>(glowny, '.trening'),
	nazwaTreningu: $<HTMLElement>(glowny, '.nazwa-treningu'),
	wersjeTreningu: $<HTMLElement>(glowny, '.wersje-treningu'),
	rytual: $<HTMLElement>(glowny, '.karta-rytualu'),
	domknijDzien: $<HTMLElement>(glowny, '.domknij-dzien')
};
let przerwijUzbrojonyDla: number | undefined;

function ustawPole(pole: HTMLInputElement, wartosc: string | undefined) {
	if (document.activeElement !== pole && pole.value !== (wartosc ?? '')) pole.value = wartosc ?? '';
}

function pokazCzasKroku(krok: WidokKroku | undefined) {
	polaKroku.czas.hidden = !krok?.pracaTrwa;
	if (!krok) return;
	const { podpis, czas: wartosc } = czasKroku(krok);
	polaKroku.czas.dataset.faza = krok.faza;
	polaKroku.podpis.textContent = podpis;
	polaKroku.wartosc.textContent = wartosc;
}

function pokazKarteKroku(krok: WidokKroku | undefined, przerwa: boolean) {
	polaKroku.karta.hidden = !krok || przerwa || (stan.etap?.rodzaj !== 'praca' && !krok.cel && !krok.notatka);
	if (!krok || !stan.krok) return;
	const uzbrojony = przerwijUzbrojonyDla === stan.krok.start;
	const notatkaWidoczna = uzbrojony || krok.faza !== 'trwa' || !!krok.notatka || document.activeElement === polaKroku.notatka;
	polaKroku.trescCelu.textContent = krok.cel ?? 'Stuknij i wpisz, kiedy krok jest dowieziony';
	polaKroku.celTeraz.dataset.pusty = String(!krok.cel);
	ustawPole(polaKroku.notatka, krok.notatka);
	polaKroku.notatka.hidden = !notatkaWidoczna;
	polaKroku.przerwij.textContent = uzbrojony ? 'Zapisz i przerwij' : 'Przerwij';
	polaKroku.karta.dataset.faza = krok.faza;
}

const arkuszKroku = $<HTMLDialogElement>(glowny, '#start-kroku');
const poleCelu = $<HTMLInputElement>(arkuszKroku, '.cel-kroku');
const podpowiedzCelu = $<HTMLButtonElement>(arkuszKroku, '.podpowiedz-kroku');
const przyciskStartu = $<HTMLButtonElement>(arkuszKroku, '.start');
let notatkaZPodpowiedzi: string | undefined;
let samaEdycjaCelu = false;

function pokazPodpowiedzCelu() {
	const p = poleCelu.value.trim() ? undefined : podpowiedz(stan, srodowisko.teraz());
	podpowiedzCelu.hidden = !p;
	if (p) podpowiedzCelu.textContent = `↻ ${p.cel ?? 'Dokończ poprzedni'}${p.notatka ? ` · ${p.notatka}` : ''}`;
}

function otworzArkuszKroku(edycja: boolean) {
	samaEdycjaCelu = edycja;
	poleCelu.value = stan.krok?.cel ?? '';
	notatkaZPodpowiedzi = undefined;
	przyciskStartu.textContent = edycja ? 'Zapisz' : 'Start';
	pokazPodpowiedzCelu();
	arkuszKroku.returnValue = '';
	arkuszKroku.showModal();
	poleCelu.focus();
}

poleCelu.addEventListener('input', pokazPodpowiedzCelu);
arkuszKroku.addEventListener('close', () => {
	if (arkuszKroku.returnValue === 'start') {
		const teraz = srodowisko.teraz();
		const wynik = samaEdycjaCelu ? stan : stuknijRodzaj(stan, 'praca', teraz);
		if (wynik !== WYBIERZ_DLUGOSC) zmien(zmienKrok(wynik, { cel: poleCelu.value, ...(notatkaZPodpowiedzi !== undefined ? { notatka: notatkaZPodpowiedzi } : {}) }));
	}
	(samaEdycjaCelu && !polaKroku.karta.hidden ? polaKroku.celTeraz : przyciskGlebokiej).focus();
});

przyciskGlebokiej.addEventListener('click', () => {
	rozwin();
	const etap = stan.etap;
	if (etap?.rodzaj === 'praca' && wPauzie(etap)) return zmien(wznow(stan, srodowisko.teraz()));
	if (etap?.rodzaj !== 'praca') otworzArkuszKroku(false);
});

function biezacaPropozycja(start: number, minuty: number): WybranaPropozycja | undefined {
	if (wybranaPropozycja?.start === start && menuPrzerw.some((p) => p.nazwa === wybranaPropozycja?.nazwa)) return wybranaPropozycja;
	return losujPropozycje(start, minuty);
}

function losujPropozycje(start: number, minuty: number, poprzednia?: string): WybranaPropozycja | undefined {
	const p = propozycja(menuPrzerw, minuty, Math.random(), poprzednia);
	wybranaPropozycja = p && { start, nazwa: p.nazwa };
	if (wybranaPropozycja) srodowisko.propozycja.zapisz(JSON.stringify(wybranaPropozycja));
	return wybranaPropozycja;
}

const odhaczona = (start: number) => (stan.dni[kluczDnia(start)]?.zrobione ?? []).find((z) => z.start === start);

function pokazPropozycje() {
	const etap = stan.etap;
	const przerwa = etap?.rodzaj === 'przerwa' ? etap : undefined;
	const wybrana = przerwa && biezacaPropozycja(przerwa.start, przerwa.minuty);
	polaKroku.propozycja.hidden = !wybrana;
	if (!przerwa || !wybrana) return;
	const ruch = menuPrzerw.find((p) => p.nazwa === wybrana.nazwa)?.ruch ?? false;
	polaKroku.trescPropozycji.textContent = `${wybrana.nazwa}${ruch ? ' · ruch' : ''}`;
	const zrobiona = !!odhaczona(przerwa.start);
	polaKroku.zrobione.setAttribute('aria-pressed', String(zrobiona));
	polaKroku.propozycja.dataset.zrobiona = String(zrobiona);
}

const treningDzis = (teraz: number): Trening => treningDnia(teraz, ustawienia, stan.dni[kluczDnia(teraz)]?.trening);
const przypomnieniaDzis = (teraz: number) => przypomnieniaDnia(teraz, ustawienia, stan.dni[kluczDnia(teraz)]?.trening);

function pokazTrening(teraz: number): boolean {
	const trening = treningDzis(teraz);
	polaKroku.trening.hidden = true;
	if (stan.etap?.rodzaj !== 'przerwa' || trening === 'brak' || !wOknieRuchu(teraz, ustawienia)) return false;
	polaKroku.trening.hidden = false;
	const wybrana = stan.dni[kluczDnia(teraz)]?.oknoRuchu;
	polaKroku.nazwaTreningu.textContent = `Trening: ${NAZWA_TRENINGU[trening]} · ${WERSJE_RUCHU_OPIS.pelna.opis[trening]} / ${WERSJE_RUCHU_OPIS.pol.opis[trening]}`;
	if (polaKroku.wersjeTreningu.childElementCount === 0)
		polaKroku.wersjeTreningu.append(
			...WERSJE_RUCHU.map((wersja) => {
				const b = document.createElement('button');
				b.type = 'button';
				b.className = 'maly wersja';
				b.dataset.akcja = 'wersja-treningu';
				b.dataset.wersja = wersja;
				return b;
			})
		);
	for (const b of polaKroku.wersjeTreningu.querySelectorAll<HTMLButtonElement>('button')) {
		const opis = WERSJE_RUCHU_OPIS[b.dataset.wersja as WersjaRuchu];
		b.textContent = `${opis.znak} ${opis.nazwa}`;
		b.setAttribute('aria-label', `${opis.nazwa}: ${opis.opis[trening]}`);
		b.setAttribute('aria-pressed', String(b.dataset.wersja === wybrana));
	}
	return true;
}

function pokazRytual(teraz: number) {
	if (rytualOdhaczony.dzien !== kluczDnia(teraz)) rytualOdhaczony = { dzien: kluczDnia(teraz), id: [] };
	const krok = biezacyKrokRytualu(przypomnieniaDzis(teraz), teraz, rytualOdhaczony.id);
	const karta = polaKroku.rytual;
	const bylaUkryta = karta.hidden;
	karta.hidden = !krok;
	if (!krok) return;
	karta.dataset.id = krok.przypomnienie.id;
	$<HTMLElement>(karta, '.licznik-rytualu').textContent = `Rytuał treningu · ${godzina(krok.przypomnienie.chwila)} · ${krok.numer}/${krok.z}`;
	$<HTMLElement>(karta, '.tekst-rytualu').textContent = krok.przypomnienie.tekst;
	if (bylaUkryta) zagraj(karta, 'wjazd');
}

function pokazDomkniecieDnia(teraz: number, pracaMs: number) {
	const zamkniety = zmeczenieDzisiaj(stan, teraz) !== undefined;
	polaKroku.domknijDzien.hidden = zamkniety || !!stan.etap || (pracaMs < MINUTA && !poDomknieciu(teraz, ustawienia));
}

function rysujDomkniecie(teraz: number) {
	const n = domknieteDzisiaj(stan, teraz);
	const ocena = ocenaDnia(n);
	const wynik = $<HTMLElement>(ekranDomkniecia, '.wynik-dnia');
	wynik.textContent = OPIS_OCENY[ocena];
	wynik.dataset.ocena = ocena;
	for (const li of ekranDomkniecia.querySelectorAll<HTMLElement>('.progi li')) li.dataset.osiagniety = String(li.dataset.prog === ocena);
	const t = tydzien(stan, teraz, 0).find((d) => d.klucz === kluczDnia(teraz))!;
	$<HTMLElement>(ekranDomkniecia, '.podsumowanie-dnia').textContent = tekstPodsumowania({ kroki: n, glebokaMs: t.praca, plytkaMs: t.plytka, przerwyMs: t.przerwy, ruch: t.ruch.razy, maloPrzerw: false });
	ustawPole($<HTMLInputElement>(ekranDomkniecia, '.start-jutro'), stan.dni[kluczDnia(teraz)]?.startJutro);
	const ocenaZm = zmeczenieDzisiaj(stan, teraz);
	for (const przycisk of ekranDomkniecia.querySelectorAll<HTMLButtonElement>('.zmeczenie button')) przycisk.setAttribute('aria-pressed', String(Number(przycisk.dataset.ocena) === ocenaZm));
}

function rysujGlowny(teraz: number) {
	const w = widokDnia(stan, teraz);
	glowny.querySelector('.dzis')!.textContent = formatDnia.format(teraz);
	const os = rysujPaski(w.bloki, teraz);
	const etap = w.etap;
	const krok = widokKroku(stan, teraz);
	pokazPodsumowanie(teraz, os.praca, os.przerwy);
	rysujOsDnia(teraz);
	pokazCzasKroku(krok);
	pokazKarteKroku(krok, etap?.rodzaj === 'przerwa');
	const trening = pokazTrening(teraz);
	polaKroku.propozycja.hidden = trening;
	if (!trening) pokazPropozycje();
	pokazRytual(teraz);
	pokazDomkniecieDnia(teraz, os.praca + plytkaDzisiaj(stan, teraz));
	const poCzasie = etap?.faza === 'przekroczony';
	const krokPoLimicie = etap?.rodzaj === 'praca' && !!krok && krok.faza !== 'trwa';
	glowny.dataset.rodzaj = etap?.rodzaj ?? 'brak';
	glowny.dataset.poCzasie = String(poCzasie);
	glowny.dataset.zaakceptowany = String(poCzasie && zaakceptowany(stan.etap, akceptacja));
	przyciskAkceptacji.hidden = !moznaZaakceptowac(stan.etap, etap?.faza, !!etap?.pauza, akceptacja);
	glowny.dataset.przypomniany = String(etap?.rodzaj === 'praca' && krok ? krokPoLimicie : etap?.faza === 'przypomniany');
	glowny.dataset.pauza = String(!!etap?.pauza);
	glowny.dataset.ostatniaMinuta = String(ostatniaMinuta(etap));
	dopisekNadwyzki.textContent = poCzasie ? dopisek(etap.nadwyzka) : '';
	cyfry.dataset.duch = etap ? duchCyfr(stoper(etap.uplynelo)) : '8:88';
	cyfry.dataset.dlugi = String(cyfry.dataset.duch.length > 5);
	if (!etap) {
		cyfry.textContent = '—';
		nazwa.textContent = 'Wybierz etap';
		postep.setAttribute('stroke-dashoffset', '1');
	} else {
		cyfry.textContent = stoper(etap.uplynelo);
		const dlugosc = etap.rodzaj !== 'przerwa' || etap.freestyle ? '' : ` ${etap.minuty}`;
		nazwa.textContent = etap.pauza ? `Pauza · ${nazwaRodzaju[etap.rodzaj]} wznawia` : `${nazwaRodzaju[etap.rodzaj]}${dlugosc}${opisFazy[etap.faza] ?? ''}`;
		postep.setAttribute('stroke-dashoffset', String(1 - pierscienEtapu(etap, krok)));
	}
	for (const { przycisk, rodzaj, minuty } of przyciskiEtapow) przycisk.setAttribute('aria-pressed', String(etap?.rodzaj === rodzaj && etap.minuty === minuty));
	for (const rodzaj of RODZAJE) {
		const przycisk = przyciskiRodzajow[rodzaj];
		przycisk.dataset.trwa = String(etap?.rodzaj === rodzaj);
		przycisk.dataset.wybor = String(etap?.rodzaj === rodzaj && !etap.pauza);
	}
	const minutyPrzerwy = etap?.rodzaj === 'przerwa' ? etap.minuty : wyborRodzaju(stan, 'przerwa', teraz).minuty;
	dlugoscPrzerwyNaPrzycisku.textContent = krotkaDlugosc(minutyPrzerwy);
	dlugoscPrzerwyNaPrzycisku.dataset.slowo = String(minutyPrzerwy === FREESTYLE);
	stop.disabled = !etap;
	pozycjaTreningu.textContent = `Trening dziś: ${NAZWA_TRENINGU[treningDzis(teraz)]}`;
	pozycjaPoprawy.setAttribute('aria-disabled', String(!!stan.etap));
	podpowiedzPoprawy.hidden = !stan.etap;

	komunikat.textContent = komunikatKroku(krok) ?? (polaKroku.rytual.hidden ? komunikatPrzypomnienia(przypomnieniaDzis(teraz).filter((p) => !p.id.startsWith('rytual-')), teraz) : undefined) ?? '';
	animujZdarzenia(stan.etap, !!etap && etap.zostalo === 0, w.bloki);
}

const opisZmeczenia = (d: DzienTygodnia) => (d.zmeczenie === undefined ? '' : ` · zmęczenie ${d.zmeczenie}/5`);
const opisRuchu = (d: DzienTygodnia) => (d.ruch.razy > 0 ? ` · ruch ${d.ruch.razy}×${d.ruch.ms >= MINUTA ? ` ${Math.round(d.ruch.ms / MINUTA)} min` : ''}` : '');

function wierszDnia(d: DzienTygodnia, i: number, dzisiaj: string) {
	const li = document.createElement('li');
	li.dataset.dzis = String(d.klucz === dzisiaj);
	const nazwaDnia = document.createElement('b');
	nazwaDnia.textContent = nazwyDni[i];
	li.append(nazwaDnia, ` głęboka ${d.kroki} ✓ ${krotko(d.praca)} · płytka ${krotko(d.plytka)}${opisRuchu(d)}${opisZmeczenia(d)}`);
	return li;
}

function rysujTydzien(teraz: number) {
	const dni = tydzien(stan, teraz, przesuniecieTygodni);
	const start = poniedzialek(teraz, przesuniecieTygodni);
	const koniec = new Date(start);
	koniec.setDate(koniec.getDate() + 6);
	$<HTMLElement>(ekranTygodnia, '.zakres').textContent = przesuniecieTygodni === 0 ? 'Ten tydzień' : `${formatZakresu.format(start)} – ${formatZakresu.format(koniec)}`;
	$<HTMLButtonElement>(ekranTygodnia, '[data-akcja="nastepny"]').disabled = przesuniecieTygodni >= 0;
	const skala = Math.max(PLAN.blokMin * MINUTA, ...dni.map((d) => Math.max(d.praca, d.plytka, d.przerwy)));
	const slupki = $<HTMLOListElement>(ekranTygodnia, '.slupki');
	const dzisiaj = kluczDnia(teraz);
	slupki.replaceChildren(
		...dni.map((d, i) => {
			const li = document.createElement('li');
			li.className = 'dzien';
			li.dataset.dzis = String(d.klucz === dzisiaj);
			li.setAttribute('aria-label', `${nazwyDni[i]}: głęboka ${d.kroki} ${liczbaKrokow(d.kroki)}, ${czas(d.praca)}, płytka ${czas(d.plytka)}${d.przerwy >= MINUTA ? `, przerwy ${czas(d.przerwy)}` : ''}${opisRuchu(d)}${opisZmeczenia(d)}`);
			const os = document.createElement('div');
			os.className = 'os-slupka';
			const slupek = document.createElement('div');
			slupek.className = 'slupek';
			const praca = document.createElement('div');
			praca.className = 'czesc plan';
			praca.style.height = `${(d.praca / skala) * 100}%`;
			slupek.append(praca);
			const slupekPlytkiej = document.createElement('div');
			slupekPlytkiej.className = 'slupek plytka';
			const plytka = document.createElement('div');
			plytka.className = 'czesc plytka';
			plytka.style.height = `${(d.plytka / skala) * 100}%`;
			slupekPlytkiej.append(plytka);
			const slupekPrzerw = document.createElement('div');
			slupekPrzerw.className = 'slupek przerwy';
			const przerwy = document.createElement('div');
			przerwy.className = 'czesc przerwy';
			przerwy.style.height = `${(d.przerwy / skala) * 100}%`;
			slupekPrzerw.append(przerwy);
			os.append(slupek, slupekPlytkiej, slupekPrzerw);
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
	$<HTMLElement>(ekranTygodnia, '.dni-tygodnia').replaceChildren(...dni.map((d, i) => wierszDnia(d, i, dzisiaj)));
	const kroki = dni.reduce((suma, d) => suma + d.kroki, 0);
	$<HTMLElement>(ekranTygodnia, '.suma').textContent = `Głęboka: ${kroki} ${liczbaKrokow(kroki)} · ${krotko(dni.reduce((suma, d) => suma + d.praca, 0))} · płytka ${krotko(dni.reduce((suma, d) => suma + d.plytka, 0))}`;
}

function wierszMenu(p: PozycjaMenu, i: number) {
	const li = document.createElement('li');
	li.dataset.indeks = String(i);
	const nazwa = document.createElement('input');
	nazwa.type = 'text';
	nazwa.value = p.nazwa;
	nazwa.maxLength = 80;
	nazwa.dataset.pole = 'nazwa';
	nazwa.setAttribute('aria-label', `Pozycja ${nazwyZakresow[p.zakres]}`);
	const ruch = document.createElement('label');
	const pole = document.createElement('input');
	pole.type = 'checkbox';
	pole.checked = p.ruch;
	pole.dataset.pole = 'ruch';
	ruch.append(pole, ' ruch');
	const usun = document.createElement('button');
	usun.type = 'button';
	usun.className = 'maly usun';
	usun.dataset.akcja = 'usun-pozycje';
	usun.textContent = '✕';
	usun.setAttribute('aria-label', `Usuń: ${p.nazwa || 'pusta pozycja'}`);
	li.append(nazwa, ruch, usun);
	return li;
}

function rysujUstawienia() {
	$<HTMLElement>(ekranUstawien, '.grupy-menu').replaceChildren(
		...ZAKRESY.map(({ zakres, opis }) => {
			const grupa = document.createElement('section');
			grupa.className = 'grupa-menu';
			grupa.dataset.zakres = zakres;
			const naglowek = document.createElement('h2');
			naglowek.textContent = opis;
			const lista = document.createElement('ul');
			lista.append(...menuPrzerw.map((p, i) => (p.zakres === zakres ? wierszMenu(p, i) : undefined)).filter((li): li is HTMLLIElement => !!li));
			const dodaj = document.createElement('button');
			dodaj.type = 'button';
			dodaj.className = 'maly';
			dodaj.dataset.akcja = 'dodaj-pozycje';
			dodaj.textContent = `+ Dodaj (${opis})`;
			grupa.append(naglowek, lista, dodaj);
			return grupa;
		})
	);
}

function zapiszMenu(nowe: PozycjaMenu[], przerysuj = true) {
	menuPrzerw = nowe;
	srodowisko.menuPrzerw.zapisz(zakodujMenu(nowe));
	if (przerysuj) rysujUstawienia();
}

ekranUstawien.addEventListener('input', (zdarzenie) => {
	const pole = zdarzenie.target as HTMLInputElement;
	const indeks = Number(pole.closest<HTMLElement>('li')?.dataset.indeks);
	if (!Number.isInteger(indeks) || !menuPrzerw[indeks]) return;
	const zmiana = pole.dataset.pole === 'ruch' ? { ruch: pole.checked } : { nazwa: pole.value };
	zapiszMenu(menuPrzerw.map((p, i) => (i === indeks ? { ...p, ...zmiana } : p)), false);
});

function pokazEkran(ekran: HTMLElement) {
	for (const e of [glowny, ekranTygodnia, ekranUstawien, ekranDomkniecia]) e.hidden = e !== ekran;
}

function rysuj() {
	const teraz = srodowisko.teraz();
	if (!glowny.hidden) rysujGlowny(teraz);
	if (!ekranTygodnia.hidden) rysujTydzien(teraz);
	if (!ekranDomkniecia.hidden) rysujDomkniecie(teraz);
}

let blokiDoPoprawy: Blok[] = [];

function pokazZrobioneBloku() {
	const blok = blokiDoPoprawy[Number(wyborBloku.value)];
	poleZrobione.max = String(Math.floor(najwiecejWBloku(blok) / MINUTA));
	poleZrobione.value = String(zrobioneMinuty(blok));
}

let wybranyBlok = 0;
let powrotPoKorekcie: HTMLElement = przyciskMenu;

function pokazDostepnoscPoprawy(okno: HTMLDialogElement) {
	$<HTMLButtonElement>(okno, 'button[value="popraw"]').disabled = !!stan.etap;
	$<HTMLElement>(okno, '.podpowiedz-arkusza').hidden = !stan.etap;
}

function otworzArkusz(blok: number) {
	wybranyBlok = blok;
	const teraz = srodowisko.teraz();
	const bloki = widokDnia(stan, teraz).bloki;
	$<HTMLElement>(arkusz, 'h2').textContent = paski(bloki)[blok].nazwa;
	przyciskArkusza('szczegoly').hidden = !szczegolyBlokow(stan, dziennik, teraz)[blok];
	przyciskArkusza('wykonany').disabled = !!stan.etap || bloki[blok].stan === 'zrobiony';
	pokazDostepnoscPoprawy(arkusz);
	arkusz.returnValue = '';
	arkusz.showModal();
}

arkusz.addEventListener('close', () => {
	const pasek = paskiDoArkusza()[wybranyBlok];
	const wybor = arkusz.returnValue;
	if (wybor === 'wykonany') popraw(wybranyBlok, widokDnia(stan, srodowisko.teraz()).bloki[wybranyBlok].pojemnosc);
	if (wybor === 'popraw') return otworzKorekte(wybranyBlok, pasek);
	if (wybor === 'szczegoly') return otworzSzczegoly(wybranyBlok);
	pasek?.focus();
});

function popraw(blok: number, praca: number) {
	const teraz = srodowisko.teraz();
	const nowy = poprawBlok(stan, blok, praca, teraz);
	if (nowy === stan) return;
	dziennik = zKorekta(dziennik, stan, nowy, teraz);
	srodowisko.dziennik.zapisz(JSON.stringify(dziennik));
	zmien(nowy);
}

const godzinaLubBrak = (ms?: number) => (ms === undefined ? '—' : godzina(ms));

function pozycjaSzczegolow(p: Pozycja) {
	const li = document.createElement('li');
	li.dataset.rodzaj = p.rodzaj;
	const tekst = opisPozycji(p);
	const godziny = document.createElement('span');
	godziny.className = 'godziny';
	godziny.textContent = tekst.godziny;
	const opis = document.createElement('span');
	opis.textContent = tekst.opis;
	li.append(godziny, ' ', opis);
	return li;
}

function otworzSzczegoly(blok: number) {
	wybranyBlok = blok;
	const teraz = srodowisko.teraz();
	const szczegoly = szczegolyBlokow(stan, dziennik, teraz)[blok];
	const pole = (nazwa: string) => $<HTMLElement>(oknoSzczegolow, `[data-pole="${nazwa}"]`);
	$<HTMLElement>(oknoSzczegolow, 'h2').textContent = paski(widokDnia(stan, teraz).bloki)[blok].nazwa;
	pole('start').textContent = godzinaLubBrak(szczegoly?.start);
	pole('koniec').textContent = godzinaLubBrak(szczegoly?.koniec);
	pole('praca').textContent = czas(szczegoly?.praca ?? 0);
	pole('przerwy').textContent = czas(szczegoly?.przerwy ?? 0);
	$<HTMLElement>(oknoSzczegolow, '.etapy-bloku').replaceChildren(...(szczegoly?.pozycje ?? []).map(pozycjaSzczegolow));
	pokazDostepnoscPoprawy(oknoSzczegolow);
	oknoSzczegolow.returnValue = '';
	oknoSzczegolow.showModal();
}

oknoSzczegolow.addEventListener('close', () => {
	const pasek = paskiDoArkusza()[wybranyBlok];
	if (oknoSzczegolow.returnValue === 'popraw') return otworzKorekte(wybranyBlok, pasek);
	pasek?.focus();
});

function otworzKorekte(blok?: number, powrot: HTMLElement = przyciskMenu) {
	if (stan.etap) return;
	powrotPoKorekcie = powrot;
	blokiDoPoprawy = widokDnia(stan, srodowisko.teraz()).bloki;
	wyborBloku.replaceChildren(...paski(blokiDoPoprawy).map((pasek, i) => new Option(pasek.nazwa, String(i))));
	const aktywny = aktywnyBlok(blokiDoPoprawy);
	wyborBloku.value = String(blok ?? (aktywny < 0 ? blokiDoPoprawy.length - 1 : aktywny));
	pokazZrobioneBloku();
	korekta.returnValue = '';
	korekta.showModal();
}

wyborBloku.addEventListener('change', pokazZrobioneBloku);
korekta.addEventListener('close', () => {
	if (korekta.returnValue === 'zapisz') popraw(Number(wyborBloku.value), poleZrobione.valueAsNumber * MINUTA);
	powrotPoKorekcie.focus();
});

const oknoPrzenoszenia = $<HTMLDialogElement>(glowny, '#przenies');
type PolePrzenoszenia = 'tutaj' | 'wynik-kopii' | 'podglad';
const polePrzenoszenia = (nazwa: PolePrzenoszenia) => $<HTMLElement>(oknoPrzenoszenia, `[data-pole="${nazwa}"]`);
const przyciskPrzenoszenia = (nazwa: string) => $<HTMLButtonElement>(oknoPrzenoszenia, `[data-przenies="${nazwa}"]`);
const tekstKopii = $<HTMLTextAreaElement>(oknoPrzenoszenia, '.tekst-kopii');
const wklejone = $<HTMLTextAreaElement>(oknoPrzenoszenia, '.wklejone');
let doWklejenia: Wczytane | undefined;

function obecnaPaczka(): Paczka {
	const zDziennikiem = srodowisko.dziennik.wczytaj() !== null;
	return { stan: JSON.stringify(stan), ...(zDziennikiem ? { dziennik: JSON.stringify(dziennik) } : {}) };
}

function pokazWynik(pole: Exclude<PolePrzenoszenia, 'tutaj'>, tekst: string, rodzaj: 'ok' | 'blad' | '' = '') {
	const e = polePrzenoszenia(pole);
	e.textContent = tekst;
	e.dataset.rodzaj = rodzaj;
}

function zapasDoPrzywrocenia() {
	const zapas = srodowisko.zapas.wczytaj();
	const wynik = zapas === null ? undefined : odczytaj(zapas);
	return wynik?.ok ? wynik : undefined;
}

function odswiezPrzenoszenie() {
	polePrzenoszenia('tutaj').textContent = opisDanych(stan, srodowisko.teraz());
	przyciskPrzenoszenia('przywroc').hidden = !zapasDoPrzywrocenia();
}

function otworzPrzenoszenie() {
	tekstKopii.hidden = true;
	tekstKopii.value = '';
	wklejone.value = '';
	sprawdzWklejone();
	pokazWynik('wynik-kopii', '');
	odswiezPrzenoszenie();
	oknoPrzenoszenia.showModal();
}

function sprawdzWklejone() {
	doWklejenia = undefined;
	przyciskPrzenoszenia('zastap').disabled = true;
	if (wklejone.value.trim() === '') return pokazWynik('podglad', '');
	const wynik = odczytaj(wklejone.value);
	if (!wynik.ok) return pokazWynik('podglad', wynik.blad, 'blad');
	doWklejenia = wynik;
	przyciskPrzenoszenia('zastap').disabled = false;
	pokazWynik('podglad', `Po wklejeniu: ${opisDanych(wynik.stan, srodowisko.teraz())}`, 'ok');
}

function zapiszDziennikSprawdzony(tekst: string | null) {
	if (tekst === null) srodowisko.dziennik.usun();
	else srodowisko.dziennik.zapisz(tekst);
	if (srodowisko.dziennik.wczytaj() !== tekst) throw new Error('dziennik niezapisany');
}

function przyjmij({ paczka, stan: nowy }: Wczytane) {
	const dziennikPrzed = srodowisko.dziennik.wczytaj();
	try {
		srodowisko.zapas.zapisz(zakoduj(obecnaPaczka()));
		zapiszDziennikSprawdzony(paczka.dziennik ?? null);
		srodowisko.magazyn.zapisz(paczka.stan);
	} catch {
		try {
			zapiszDziennikSprawdzony(dziennikPrzed);
		} catch {}
		return false;
	}
	dziennik = dekodujDziennik(paczka.dziennik ?? null);
	poprzedniaChwila = undefined;
	poprzedniaMigawka = undefined;
	pokazStan(nowy);
	return true;
}

const akcjePrzenoszenia: Record<string, () => void> = {
	kopiuj: () => {
		const tekst = zakoduj(obecnaPaczka());
		tekstKopii.hidden = true;
		void srodowisko.schowek.kopiuj(tekst).then((udane) => {
			if (udane) return pokazWynik('wynik-kopii', 'Skopiowano. Na drugim urządzeniu: ☰ → Przenieś dane → wklej.', 'ok');
			pokazWynik('wynik-kopii', 'Schowek niedostępny. Zaznacz cały tekst poniżej i skopiuj.', 'blad');
			tekstKopii.value = tekst;
			tekstKopii.hidden = false;
			tekstKopii.focus();
			tekstKopii.select();
		});
	},
	wklej: () => {
		void srodowisko.schowek.wklej().then((tekst) => {
			if (tekst === undefined) return pokazWynik('podglad', 'Nie udało się odczytać schowka. Przytrzymaj pole i wybierz „Wklej”.', 'blad');
			wklejone.value = tekst;
			sprawdzWklejone();
		});
	},
	zastap: () => {
		if (!doWklejenia) return;
		if (!przyjmij(doWklejenia)) return pokazWynik('podglad', 'Nie udało się zapisać. Dane bez zmian.', 'blad');
		wklejone.value = '';
		sprawdzWklejone();
		pokazWynik('podglad', 'Zastąpiono. Poprzednie dane są w zapasie.', 'ok');
		odswiezPrzenoszenie();
	},
	przywroc: () => {
		const zapas = zapasDoPrzywrocenia();
		if (!zapas || !srodowisko.potwierdz(`Przywrócić poprzednie dane (${opisDanych(zapas.stan, srodowisko.teraz())})? Obecne trafią do zapasu.`)) return;
		if (!przyjmij(zapas)) return pokazWynik('podglad', 'Nie udało się przywrócić. Dane bez zmian.', 'blad');
		pokazWynik('podglad', 'Przywrócono poprzednie dane.', 'ok');
		odswiezPrzenoszenie();
	}
};

wklejone.addEventListener('input', sprawdzWklejone);
oknoPrzenoszenia.addEventListener('click', (zdarzenie) => {
	const cel = (zdarzenie.target as Element).closest<HTMLButtonElement>('[data-przenies]');
	if (cel && !cel.disabled) akcjePrzenoszenia[cel.dataset.przenies!]?.();
});
oknoPrzenoszenia.addEventListener('close', () => przyciskMenu.focus());

let poprzedniaChwila: Chwila | undefined;

function tik() {
	const teraz = srodowisko.teraz();
	const po = normalizuj(stan, teraz);
	if (po !== stan) return zmien(po);
	const biezacaChwila = chwila(stan, teraz);
	if (tykniecie(poprzedniaChwila, biezacaChwila)) srodowisko.dzwiek.zagraj('odliczanie');
	poprzedniaChwila = biezacaChwila;
	const doSygnaluKroku = sygnalKroku(stan, teraz);
	if (doSygnaluKroku === 'zagraj') srodowisko.dzwiek.zagraj('przypomnienie');
	if (doSygnaluKroku) return zmien(zmienKrok(stan, { zasygnalizowany: true }));
	if (doSygnalu(stan, teraz) && srodowisko.dzwiek.zagraj(sygnalKonca(stan.etap!))) return zmien(zasygnalizowany(stan));
	pilnujPrzypomnien(teraz);
	rysuj();
}

let zagrane = dekodujZagrane(srodowisko.zagrane.wczytaj(), kluczDnia(srodowisko.teraz()));

function pilnujPrzypomnien(teraz: number) {
	if (zagrane.dzien !== kluczDnia(teraz)) zagrane = { dzien: kluczDnia(teraz), id: [] };
	const p = doZagrania(przypomnieniaDzis(teraz), teraz, zagrane);
	if (!p) return;
	if (p.glosno) srodowisko.dzwiek.zagraj('przypomnienie');
	zagrane = { ...zagrane, id: [...zagrane.id, p.przypomnienie.id] };
	srodowisko.zagrane.zapisz(JSON.stringify(zagrane));
}

function zapiszPolaKroku() {
	if (!stan.krok) return;
	const notatka = polaKroku.notatka.value;
	if ((stan.krok.notatka ?? '') !== notatka.trim()) zmien(zmienKrok(stan, { notatka }));
}

for (const pole of [polaKroku.notatka]) {
	pole.addEventListener('input', zapiszPolaKroku);
	pole.addEventListener('keydown', (zdarzenie) => {
		if (zdarzenie.key === 'Enter') pole.blur();
	});
}

const oknoPomocy = $<HTMLDialogElement>(glowny, '#pomoc');
const poleStartJutro = $<HTMLInputElement>(ekranDomkniecia, '.start-jutro');
poleStartJutro.addEventListener('input', () => zmien(ustawStartJutro(stan, poleStartJutro.value, srodowisko.teraz())));
poleStartJutro.addEventListener('keydown', (zdarzenie) => {
	if (zdarzenie.key === 'Enter') poleStartJutro.blur();
});

const nazwyDniPelne = ['poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota', 'niedziela'];

function zapiszUstawienia(nowe: Ustawienia, przerysuj = true) {
	ustawienia = nowe;
	srodowisko.ustawienia.zapisz(JSON.stringify(nowe));
	if (przerysuj) rysujUstawieniaDnia();
}

function poleGodziny(wartosc: string, etykieta: string) {
	const pole = document.createElement('input');
	pole.type = 'time';
	pole.value = wartosc;
	pole.setAttribute('aria-label', etykieta);
	return pole;
}

function rysujUstawieniaDnia() {
	const pole = (nazwa: string) => $<HTMLInputElement>(ekranUstawien, `[data-ustawienie="${nazwa}"]`);
	pole('okno-od').value = ustawienia.oknoRuchu.od;
	pole('okno-do').value = ustawienia.oknoRuchu.do;
	pole('domkniecie').value = ustawienia.domkniecie;
	pole('przygotowanie').value = ustawienia.przygotowanie;
	$<HTMLElement>(ekranUstawien, '.treningi').replaceChildren(
		...ustawienia.treningi.map((t, i) => {
			const etykieta = document.createElement('label');
			const wybor = document.createElement('select');
			wybor.dataset.trening = String(i);
			wybor.append(...TRENINGI.map((x) => new Option(NAZWA_TRENINGU[x], x, false, x === t)));
			etykieta.append(nazwyDniPelne[i], wybor);
			return etykieta;
		})
	);
	$<HTMLElement>(ekranUstawien, '.kroki-rytualu').replaceChildren(
		...ustawienia.rytual.map((k, i) => {
			const li = document.createElement('li');
			li.dataset.indeks = String(i);
			const godz = poleGodziny(k.godzina, `Godzina kroku ${i + 1}`);
			godz.dataset.rytual = 'godzina';
			const tekst = document.createElement('input');
			tekst.type = 'text';
			tekst.value = k.tekst;
			tekst.maxLength = 140;
			tekst.dataset.rytual = 'tekst';
			tekst.setAttribute('aria-label', `Krok ${i + 1}`);
			const usun = document.createElement('button');
			usun.type = 'button';
			usun.className = 'maly usun';
			usun.dataset.akcja = 'usun-rytual';
			usun.textContent = '✕';
			usun.setAttribute('aria-label', `Usuń krok ${i + 1}`);
			li.append(godz, tekst, usun);
			return li;
		})
	);
}

ekranUstawien.addEventListener('change', (zdarzenie) => {
	const e = zdarzenie.target as HTMLInputElement | HTMLSelectElement;
	const ok = /^\d\d:\d\d$/.test(e.value);
	if (e.dataset.trening) return zapiszUstawienia({ ...ustawienia, treningi: ustawienia.treningi.map((t, i) => (i === Number(e.dataset.trening) ? (e.value as Trening) : t)) });
	const nazwa = e.dataset.ustawienie;
	if (nazwa && ok) {
		if (nazwa === 'okno-od' || nazwa === 'okno-do') return zapiszUstawienia({ ...ustawienia, oknoRuchu: { ...ustawienia.oknoRuchu, [nazwa === 'okno-od' ? 'od' : 'do']: e.value } });
		return zapiszUstawienia({ ...ustawienia, [nazwa]: e.value });
	}
	const indeks = Number(e.closest<HTMLElement>('.kroki-rytualu li')?.dataset.indeks);
	if (e.dataset.rytual === 'godzina' && ok) zapiszUstawienia({ ...ustawienia, rytual: ustawienia.rytual.map((k, i) => (i === indeks ? { ...k, godzina: e.value } : k)) }, false);
	if (e.dataset.rytual === 'tekst') zapiszUstawienia({ ...ustawienia, rytual: ustawienia.rytual.map((k, i) => (i === indeks ? { ...k, tekst: e.value } : k)) }, false);
});

const akcje: Record<string, (cel?: HTMLElement) => void> = {
	stop: () => {
		const teraz = srodowisko.teraz();
		zmien(zatrzymaj(stan, teraz));
		if (poDomknieciu(teraz, ustawienia) && zmeczenieDzisiaj(stan, teraz) === undefined) akcje['domknij-dzien']();
	},
	domknij: () => {
		zapiszPolaKroku();
		zmien(zamknijKrok(stan, srodowisko.teraz(), true));
	},
	przerwij: () => {
		if (!stan.krok) return;
		if (przerwijUzbrojonyDla !== stan.krok.start && !polaKroku.notatka.value.trim()) {
			przerwijUzbrojonyDla = stan.krok.start;
			rysuj();
			polaKroku.notatka.focus();
			return;
		}
		przerwijUzbrojonyDla = undefined;
		zapiszPolaKroku();
		zmien(zamknijKrok(stan, srodowisko.teraz(), false, polaKroku.notatka.value));
	},
	podpowiedz: () => {
		const p = podpowiedz(stan, srodowisko.teraz());
		if (!p) return;
		poleCelu.value = p.cel ?? '';
		notatkaZPodpowiedzi = p.notatka;
		pokazPodpowiedzCelu();
		poleCelu.focus();
	},
	'edytuj-cel': () => otworzArkuszKroku(true),
	inna: () => {
		const etap = stan.etap;
		if (etap?.rodzaj !== 'przerwa') return;
		losujPropozycje(etap.start, etap.minuty, wybranaPropozycja?.nazwa);
		rysuj();
	},
	zrobione: () => {
		const etap = stan.etap;
		if (etap?.rodzaj !== 'przerwa' || !wybranaPropozycja) return;
		if (odhaczona(etap.start)) return zmien(cofnijOdhaczenie(stan));
		const ruch = menuPrzerw.find((p) => p.nazwa === wybranaPropozycja?.nazwa)?.ruch ?? false;
		zmien(odhaczPrzerwe(stan, wybranaPropozycja.nazwa, ruch, srodowisko.teraz()));
	},
	zmeczenie: (cel) => zmien(ustawZmeczenie(stan, Number(cel?.dataset.ocena), srodowisko.teraz())),
	pomoc: () => oknoPomocy.showModal(),
	'domknij-dzien': () => {
		pokazEkran(ekranDomkniecia);
		rysuj();
		$<HTMLButtonElement>(ekranDomkniecia, '[data-akcja="wroc"]').focus();
	},
	'trening-dzis': () => {
		const teraz = srodowisko.teraz();
		zmien(ustawTreningDzis(stan, nastepnyTrening(treningDzis(teraz)), teraz));
	},
	'wersja-treningu': (cel) => {
		const teraz = srodowisko.teraz();
		const wersja = cel?.dataset.wersja as WersjaRuchu;
		zmien(ustawOknoRuchu(stan, stan.dni[kluczDnia(teraz)]?.oknoRuchu === wersja ? undefined : wersja, teraz));
	},
	'rytual-dalej': () => {
		const id = polaKroku.rytual.dataset.id;
		if (!id) return;
		rytualOdhaczony = { ...rytualOdhaczony, id: [...rytualOdhaczony.id, id] };
		srodowisko.rytual.zapisz(JSON.stringify(rytualOdhaczony));
		rysuj();
	},
	'dodaj-rytual': () => zapiszUstawienia({ ...ustawienia, rytual: [...ustawienia.rytual, { godzina: ustawienia.oknoRuchu.od, tekst: '', sygnal: true }] }),
	'usun-rytual': (cel) => {
		const i = Number(cel?.closest<HTMLElement>('li')?.dataset.indeks);
		zapiszUstawienia({ ...ustawienia, rytual: ustawienia.rytual.filter((_, k) => k !== i) });
	},
	ustawienia: () => {
		pokazEkran(ekranUstawien);
		rysujUstawienia();
		rysujUstawieniaDnia();
		$<HTMLButtonElement>(ekranUstawien, '[data-akcja="wroc"]').focus();
	},
	'dodaj-pozycje': (cel) => {
		const zakres = cel?.closest<HTMLElement>('.grupa-menu')?.dataset.zakres as PozycjaMenu['zakres'] | undefined;
		if (!zakres) return;
		zapiszMenu([...menuPrzerw, { nazwa: '', zakres, ruch: false }]);
		const pola = ekranUstawien.querySelectorAll<HTMLInputElement>(`.grupa-menu[data-zakres="${zakres}"] input[type="text"]`);
		pola[pola.length - 1]?.focus();
	},
	'usun-pozycje': (cel) => {
		const indeks = Number(cel?.closest<HTMLElement>('li')?.dataset.indeks);
		zapiszMenu(menuPrzerw.filter((_, i) => i !== indeks));
	},
	'domyslne-menu': () => {
		if (srodowisko.potwierdz('Przywrócić domyślne menu przerw?')) zapiszMenu(DOMYSLNE_MENU);
	},
	wyzeruj: () => {
		if (srodowisko.potwierdz('Resetować dzień? Dzisiejsza praca, extra bloki i trwający etap znikną.')) zmien(wyzeruj(stan, srodowisko.teraz()));
	},
	popraw: () => otworzKorekte(),
	przenies: () => otworzPrzenoszenie(),
	tydzien: () => {
		przesuniecieTygodni = 0;
		wynikEksportu.textContent = '';
		pokazEkran(ekranTygodnia);
		rysuj();
		$<HTMLButtonElement>(ekranTygodnia, '[data-akcja="wroc"]').focus();
	},
	wroc: () => {
		pokazEkran(glowny);
		rysuj();
		przyciskMenu.focus();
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
		const nazwaPliku = `rytm-pracy-${kluczDnia(srodowisko.teraz())}.json`;
		wynikEksportu.textContent = '';
		const teraz = srodowisko.teraz();
		const eksport = { ...stan, tydzien: tydzien(stan, teraz, przesuniecieTygodni) };
		void srodowisko.udostepnij(new File([JSON.stringify(eksport, null, 2)], nazwaPliku, { type: 'application/json' })).then((wynik) => {
			wynikEksportu.textContent = tekstEksportu[wynik];
		});
	}
};

function przeniesFokusZWylaczonego(przycisk: HTMLElement) {
	if (przycisk instanceof HTMLButtonElement && przycisk.disabled) przycisk.parentElement?.querySelector<HTMLButtonElement>('button:enabled')?.focus();
}

function zwinPoStuknieciuObok(cel: EventTarget | null) {
	if (rozwiniete && !rozwijane[rozwiniete].obszar.contains(cel as Node)) rozwin();
}

document.addEventListener('pointerdown', (zdarzenie) => zwinPoStuknieciuObok(zdarzenie.target));

document.addEventListener('click', (zdarzenie) => {
	zwinPoStuknieciuObok(zdarzenie.target);
	const cel = (zdarzenie.target as Element).closest<HTMLElement>('[data-akcja]');
	if (!cel) return;
	if (listaMenu.contains(cel)) {
		rozwin();
		przyciskMenu.focus();
	}
	srodowisko.dzwiek.odblokuj();
	akcje[cel.dataset.akcja!]?.(cel);
	przeniesFokusZWylaczonego(cel);
});

document.addEventListener('keydown', (zdarzenie) => {
	if (zdarzenie.key === 'Escape') return zwinIWrocDo();
	if (rozwiniete !== 'menu') return;
	const pozycje = pozycjeMenu();
	const obecna = pozycje.indexOf(document.activeElement as HTMLButtonElement);
	if (obecna < 0) return;
	const nastepna = { ArrowDown: obecna + 1, ArrowUp: obecna - 1, Home: 0, End: pozycje.length - 1 }[zdarzenie.key];
	if (nastepna === undefined) return;
	zdarzenie.preventDefault();
	pozycje.at(nastepna % pozycje.length)?.focus();
});

$<HTMLElement>(glowny, '.instalacja').hidden = srodowisko.zainstalowana();
$<HTMLElement>(ekranTygodnia, '.wersja').textContent = `Wersja ${__WERSJA__} · ${__DATA_WYDANIA__}`;
srodowisko.poZmianieWidocznosci(() => {
	pilnujEkranu();
	tik();
});
srodowisko.poDotyku(() => srodowisko.dzwiek.odblokuj());
srodowisko.poZmianieKlawiatury((wysokosc) => document.documentElement.style.setProperty('--klawiatura', `${wysokosc}px`));
srodowisko.co(250, tik);
pilnujEkranu();
tik();
rysuj();
