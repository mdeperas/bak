import { cofnijDolewke, czas, dekoduj, koniecBloku, MINUTA, najwiecejWBloku, dolej, doSygnalu, kluczDnia, krotko, normalizuj, PLAN, poniedzialek, poprawBlok, pustyStan, tydzien, widokDnia, wPauzie, wyzeruj, zacznij, zasygnalizowany, zatrzymaj, type Blok, type Rodzaj, type Stan, type WidokDnia } from './bak';
import { Aktualizacja } from './aktualizacja';
import { dekodujAkceptacje, moznaZaakceptowac, zaakceptowany } from './akceptacja';
import { dekodujDziennik, zKorekta } from './dziennik';
import { godzina, opisPozycji, szczegolyBlokow, zakresBloku, type Pozycja } from './szczegoly';
import { srodowiskoPrzegladarki, type WynikEksportu } from './srodowisko';
import { aktywnyBlok, celDnia, dlugaPrzerwa, paski, sesja, zrobioneMinuty } from './paski';
import { DLUGA_PRZERWA_MIN, osDzisiaj, SZABLON, szablonMs, type DlugaPrzerwa, type OsBloku } from './os';
import { BLEDY, linkDoApki, MAKS_ZNAKOW, opisDanych, odczytaj, zakoduj, type Paczka, type Wczytane } from './przenoszenie';
import { stuknijRodzaj, WYBIERZ_DLUGOSC, wyborRodzaju } from './sterowanie';
import { limitPrzerw, tonPrzerw } from './przerwy';
import { chwila, ostatniaMinuta, ostrzezenie, ostrzezony, sygnalKonca, tykniecie, type Chwila } from './sygnaly';
import { dopisek, duchCyfr, FREESTYLE, stoper, type Faza } from './stoper';
import { migawka, zdarzenia, type Migawka } from './zdarzenia';
import { wyspa } from './wyspa';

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
let dziennik = dekodujDziennik(srodowisko.dziennik.wczytaj());
let akceptacja = dekodujAkceptacje(srodowisko.akceptacja.wczytaj());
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
const cofnij = $<HTMLButtonElement>(glowny, '[data-akcja="cofnij"]');
const przyciskMenu = $<HTMLButtonElement>(glowny, '#menu-przycisk');
const listaMenu = $<HTMLElement>(glowny, '#menu-lista');
const pozycjaPoprawy = $<HTMLButtonElement>(listaMenu, '[data-akcja="popraw"]');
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

const nazwaRodzaju: Record<Rodzaj, string> = { praca: 'Praca', przerwa: 'Przerwa' };
const tekstEksportu: Record<WynikEksportu, string> = { zapisano: 'Zapisano plik', anulowano: 'Anulowano', blad: 'Nie udało się' };
const dlugosciEtapow: Record<Rodzaj, readonly number[]> = { praca: [...PLAN.praca, FREESTYLE], przerwa: [...PLAN.przerwy, FREESTYLE] };
const opisFazy: Partial<Record<Faza, string>> = { przekroczony: ' · po czasie' };
const nazwaDlugosci = (minuty: number) => (minuty === FREESTYLE ? 'Freestyle' : `${minuty} min`);
const krotkaDlugosc = (minuty: number) => (minuty === FREESTYLE ? 'Free' : String(minuty));

type Rozwijane = Rodzaj | 'menu';

interface Rozwijany {
	przycisk: HTMLButtonElement;
	panel: HTMLElement;
	obszar: HTMLElement;
}

function rozwijany(selektor: string): Rozwijany {
	const obszar = $<HTMLElement>(glowny, selektor);
	const przycisk = $<HTMLButtonElement>(obszar, ':scope > button');
	return { obszar, przycisk, panel: $<HTMLElement>(obszar, `#${przycisk.getAttribute('aria-controls')}`) };
}

const rozwijane: Record<Rozwijane, Rozwijany> = {
	menu: rozwijany('.menu'),
	praca: rozwijany('.wybor[data-rodzaj="praca"]'),
	przerwa: rozwijany('.wybor[data-rodzaj="przerwa"]')
};
let rozwiniete: Rozwijane | undefined;
const dlugosciNaPrzyciskach: Record<Rodzaj, HTMLElement> = {
	praca: $<HTMLElement>(rozwijane.praca.przycisk, '.dlugosc'),
	przerwa: $<HTMLElement>(rozwijane.przerwa.przycisk, '.dlugosc')
};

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

const przyciskiEtapow = (['praca', 'przerwa'] as const).flatMap((rodzaj) => {
	const opcje = dlugosciEtapow[rodzaj].map((minuty) => {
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

const klasyZdarzen = ['zdarzenie-start', 'zdarzenie-koniec', 'zdarzenie-blok'];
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

const poleCeluDnia = $<HTMLElement>(glowny, '.cel-dnia');
const rodzajSumy = { praca: 'praca', przerwy: 'przerwa' } as const;

function pokazSume(suma: keyof typeof rodzajSumy, ms: number, etap: WidokDnia['etap']) {
	const wartosc = $<HTMLElement>(glowny, `[data-suma="${suma}"]`);
	wartosc.textContent = krotko(ms);
	wartosc.dataset.duch = duchCyfr(wartosc.textContent);
	wartosc.closest<HTMLElement>('.suma-dnia')!.dataset.trwa = String(etap?.rodzaj === rodzajSumy[suma] && !etap.pauza);
}

const poleCeluPrzerw = $<HTMLElement>(glowny, '.cel-przerw');
const znakPrzerw = $<HTMLElement>(glowny, '.znak-przerw');

function pokazLimitPrzerw(przerwyMs: number) {
	const limit = limitPrzerw(przerwyMs);
	poleCeluPrzerw.textContent = limit.zakres;
	znakPrzerw.textContent = limit.znak;
	poleCeluPrzerw.closest<HTMLElement>('.suma-dnia')!.dataset.limit = limit.stan;
}

let dzienTonuPrzerw = srodowisko.tonPrzerw.wczytaj();

function pilnujLimituPrzerw(teraz: number) {
	const etap = stan.etap;
	const decyzja = tonPrzerw(osDzisiaj(stan, teraz).przerwy, etap?.rodzaj === 'przerwa' && !wPauzie(etap), kluczDnia(teraz), dzienTonuPrzerw);
	if (!decyzja) return;
	if (decyzja === 'zagraj') srodowisko.dzwiek.zagraj('ostrzezenie');
	dzienTonuPrzerw = kluczDnia(teraz);
	srodowisko.tonPrzerw.zapisz(dzienTonuPrzerw);
}

const przyciskAkceptacji = $<HTMLButtonElement>(glowny, '.akceptuj');

function zaakceptuj() {
	if (przyciskAkceptacji.hidden || !stan.etap) return;
	akceptacja = stan.etap.start;
	srodowisko.akceptacja.zapisz(String(akceptacja));
	rysuj();
}

przyciskAkceptacji.addEventListener('click', zaakceptuj);
pierscien.addEventListener('click', zaakceptuj);

const doKonca = $<HTMLElement>(glowny, '.do-konca-bloku');
const czasDoKonca = $<HTMLElement>(doKonca, '.czas-do-konca');
const podpisDoKonca = $<HTMLElement>(doKonca, '.podpis-do-konca');
const odliczanie = (ms: number) => stoper(Math.ceil(ms / 1000) * 1000);

function pokazKoniecBloku(teraz: number) {
	const koniec = koniecBloku(stan, teraz);
	doKonca.hidden = !koniec;
	if (!koniec) return;
	doKonca.dataset.pelny = String(koniec.pelny);
	podpisDoKonca.textContent = koniec.pelny ? '' : 'do końca bloku';
	czasDoKonca.textContent = koniec.pelny ? 'blok pełny' : odliczanie(koniec.zostalo);
}

const polaSesji = {
	ramka: $<HTMLElement>(glowny, '.sesja'),
	numer: $<HTMLElement>(glowny, '.numer-sesji'),
	wartosc: $<HTMLElement>(glowny, '[data-sesja]'),
	cel: $<HTMLElement>(glowny, '.cel-sesji')
};

function pokazSesje(bloki: Blok[]) {
	const s = sesja(bloki);
	polaSesji.numer.textContent = s.podpis;
	polaSesji.wartosc.textContent = krotko(s.praca);
	polaSesji.wartosc.dataset.duch = duchCyfr(polaSesji.wartosc.textContent);
	polaSesji.cel.textContent = `/ ${krotko(s.cel)}`;
	polaSesji.ramka.dataset.trwa = String(s.trwa);
}

function rysujGlowny(teraz: number) {
	const w = widokDnia(stan, teraz);
	glowny.querySelector('.dzis')!.textContent = formatDnia.format(teraz);
	const os = rysujPaski(w.bloki, teraz);
	const etap = w.etap;
	pokazSesje(w.bloki);
	pokazKoniecBloku(teraz);
	pokazSume('praca', os.praca, etap);
	pokazSume('przerwy', os.przerwy, etap);
	pokazLimitPrzerw(os.przerwy);
	poleCeluDnia.textContent = celDnia(w.pojemnosc, w.nadwyzkaDnia);
	const poCzasie = etap?.faza === 'przekroczony';
	glowny.dataset.rodzaj = etap?.rodzaj ?? 'brak';
	glowny.dataset.poCzasie = String(poCzasie);
	glowny.dataset.zaakceptowany = String(poCzasie && zaakceptowany(stan.etap, akceptacja));
	przyciskAkceptacji.hidden = !moznaZaakceptowac(stan.etap, etap?.faza, !!etap?.pauza, akceptacja);
	glowny.dataset.przypomniany = String(etap?.faza === 'przypomniany');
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
		const dlugosc = etap.freestyle ? ' · Freestyle' : ` ${etap.minuty}`;
		nazwa.textContent = etap.pauza ? `Pauza · ${nazwaRodzaju[etap.rodzaj]} wznawia` : `${nazwaRodzaju[etap.rodzaj]}${dlugosc}${opisFazy[etap.faza] ?? ''}`;
		postep.setAttribute('stroke-dashoffset', String(1 - etap.pierscien));
	}
	for (const { przycisk, rodzaj, minuty } of przyciskiEtapow) przycisk.setAttribute('aria-pressed', String(etap?.rodzaj === rodzaj && etap.minuty === minuty));
	for (const rodzaj of ['praca', 'przerwa'] as const) {
		const { przycisk } = rozwijane[rodzaj];
		przycisk.dataset.trwa = String(etap?.rodzaj === rodzaj);
		przycisk.dataset.wybor = String(etap?.rodzaj === rodzaj && !etap.pauza);
		dlugosciNaPrzyciskach[rodzaj].textContent = krotkaDlugosc(wyborRodzaju(stan, rodzaj).minuty);
	}
	stop.disabled = !etap;
	cofnij.hidden = !w.moznaCofnacDolewke;
	pozycjaPoprawy.setAttribute('aria-disabled', String(!!stan.etap));
	podpowiedzPoprawy.hidden = !stan.etap;

	komunikat.textContent = w.komunikat ?? '';
	animujZdarzenia(stan.etap, !!etap && etap.zostalo === 0, w.bloki);
}

function rysujTydzien(teraz: number) {
	const dni = tydzien(stan, teraz, przesuniecieTygodni);
	const start = poniedzialek(teraz, przesuniecieTygodni);
	const koniec = new Date(start);
	koniec.setDate(koniec.getDate() + 6);
	$<HTMLElement>(ekranTygodnia, '.zakres').textContent = przesuniecieTygodni === 0 ? 'Ten tydzień' : `${formatZakresu.format(start)} – ${formatZakresu.format(koniec)}`;
	$<HTMLButtonElement>(ekranTygodnia, '[data-akcja="nastepny"]').disabled = przesuniecieTygodni >= 0;
	const skala = Math.max(dni[0].plan + PLAN.blokMin * MINUTA, ...dni.map((d) => Math.max(d.praca, d.przerwy)));
	const slupki = $<HTMLOListElement>(ekranTygodnia, '.slupki');
	slupki.style.setProperty('--plan', String(dni[0].plan / skala));
	const dzisiaj = kluczDnia(teraz);
	slupki.replaceChildren(
		...dni.map((d, i) => {
			const li = document.createElement('li');
			li.className = 'dzien';
			li.dataset.dzis = String(d.klucz === dzisiaj);
			li.setAttribute('aria-label', `${nazwyDni[i]}: ${czas(d.praca)}${d.ponadPlan > 0 ? `, ponad plan ${czas(d.ponadPlan)}` : ''}${d.przerwy >= MINUTA ? `, przerwy ${czas(d.przerwy)}` : ''}`);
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
			const slupekPrzerw = document.createElement('div');
			slupekPrzerw.className = 'slupek przerwy';
			const przerwy = document.createElement('div');
			przerwy.className = 'czesc przerwy';
			przerwy.style.height = `${(d.przerwy / skala) * 100}%`;
			slupekPrzerw.append(przerwy);
			os.append(slupek, slupekPrzerw);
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
	przyciskPrzenoszenia('wyslij').hidden = srodowisko.natywna();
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

const CZEKANIE_NA_APKE_MS = 3000;
const WYSLANO = 'Wysłano. W apce stuknij „Zastąp dane na tym urządzeniu”.';
let wysylanieTrwa = false;
let anulujCzekanie = () => {};
srodowisko.poZmianieWidocznosci(() => {
	if (srodowisko.widoczna() || !wysylanieTrwa) return;
	wysylanieTrwa = false;
	anulujCzekanie();
	pokazWynik('wynik-kopii', WYSLANO, 'ok');
});

function wyslijDoApki() {
	wysylanieTrwa = true;
	pokazWynik('wynik-kopii', 'Otwieram apkę Rytm pracy…');
	srodowisko.otworzAdres(linkDoApki(obecnaPaczka()));
	anulujCzekanie();
	anulujCzekanie = srodowisko.poCzasie(CZEKANIE_NA_APKE_MS, () =>
		pokazWynik('wynik-kopii', 'Apka Rytm pracy się nie otworzyła? Zainstaluj ją albo użyj „Kopiuj dane”.', 'blad')
	);
}

window.rytmPrzenies = (tekst) => {
	if (typeof tekst !== 'string') return false;
	if (!oknoPrzenoszenia.open) otworzPrzenoszenie();
	if (tekst.length > MAKS_ZNAKOW) {
		wklejone.value = '';
		sprawdzWklejone();
		pokazWynik('podglad', BLEDY.zaDlugi, 'blad');
		return false;
	}
	wklejone.value = tekst;
	sprawdzWklejone();
	return doWklejenia !== undefined;
};

const akcjePrzenoszenia: Record<string, () => void> = {
	wyslij: wyslijDoApki,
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
	pilnujLimituPrzerw(teraz);
	const doOstrzezenia = ostrzezenie(stan, teraz);
	if (doOstrzezenia === 'zagraj') srodowisko.dzwiek.zagraj('ostrzezenie');
	if (doOstrzezenia) return zmien(ostrzezony(stan, doOstrzezenia !== 'uzbroj'));
	if (doSygnalu(stan, teraz) && srodowisko.dzwiek.zagraj(sygnalKonca(stan.etap!))) return zmien(zasygnalizowany(stan));
	rysuj();
}

const akcje: Record<string, () => void> = {
	stop: () => zmien(zatrzymaj(stan, srodowisko.teraz())),
	dolej: () => zmien(dolej(stan, srodowisko.teraz())),
	cofnij: () => zmien(cofnijDolewke(stan, srodowisko.teraz())),
	wyzeruj: () => {
		if (srodowisko.potwierdz('Resetować dzień? Dzisiejsza praca, extra bloki i trwający etap znikną.')) zmien(wyzeruj(stan, srodowisko.teraz()));
	},
	popraw: () => otworzKorekte(),
	przenies: () => otworzPrzenoszenie(),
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
		void srodowisko.udostepnij(new File([JSON.stringify(stan, null, 2)], nazwaPliku, { type: 'application/json' })).then((wynik) => {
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
	akcje[cel.dataset.akcja!]?.();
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
srodowisko.co(250, tik);
pilnujEkranu();
tik();
rysuj();
