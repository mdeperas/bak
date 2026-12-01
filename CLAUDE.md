# Rytm pracy (repo `bak`)

PWA na iPhone'a (nazwa widoczna „Rytm pracy” od 30.11.2026; w kodzie, adresie `/bak/`, kluczach `bak.*` i cache SW zostaje „bak”): dzień 4,5 h czystej pracy (3 bloki × 90 min), który się NAPEŁNIA: w lewym górnym rogu „Praca 2 0:47 / 1:30” (praca w bieżącym bloku, czerwony,
przy extra bloku podpis „extra”), obok drugorzędna kolumna „Dziś”: praca dnia z celem „2:18 / 4:30” i „Przerwy” (zielony), pod nimi paski bloków jako oś czasu z szablonem [praca 30][przerwa 10][praca 30][przerwa 10][praca 30]
i „długa przerwa 20–30 min” między paskami. Praca jest wszędzie czerwona, przerwa zielona. Na dole tylko trzy duże przyciski w jednym rzędzie:
„Praca 25” (czerwony), „Przerwa 5” (zielony), „■ Stop” (jasny klawisz). Stuknięcie Praca/Przerwa od razu startuje ostatnio użytą długość
tego rodzaju (bez historii 20 / 5) albo przełącza z drugiego rodzaju; stuknięcie w trwający etap tego samego rodzaju (wtedy na przycisku ▴)
rozwija 20/25/30/Freestyle albo 5/10/Freestyle, a wybór startuje etap od nowa. Licznik etapu zawsze liczy od 0:00 w górę. W UI nie ma ▶ ani ⏸
(od 1.12.2026); pauza zostaje tylko w logice i w zapisie (stary stan). Menu ☰ w nagłówku: „Tydzień” (ekran z eksportem JSON), „+1,5 h extra blok” (kolejny zwykły pasek z podpisem „extra”),
„Cofnij extra blok” (dopóki ostatni nie zaczął się zużywać), „Popraw czas bloku”, „Przenieś dane”, „Resetuj dzień”. Wzór techniczny i wizualny: PWA minutnika
(`/Volumes/Main Drive Nowy/Repositories/minutnik/web`, tam nic nie zmieniamy).

## Środowisko

- Vite + czysty TypeScript, bez frameworka i bez zależności w runtime; dev: `vite`, `typescript`, `vitest`, `@playwright/test`.
  Raz po klonie: `npm ci && npx playwright install webkit chromium`.
- Bramka commitu (Vitest, limit 30 s): `npm test`. Bramka merge'a, razem z commitu (Playwright, WebKit + profil iPhone 15,
  strefa `Europe/Warsaw`, limit 5 min, sam buduje i stawia `vite preview` na porcie 4173, inny port: `E2E_PORT=4174`): `npm run e2e`.
  `e2e/uklad.spec.ts` (rozmiar pierścienia i cyfr) idzie też w Chromium: tam `cqh` w kontenerze bez stałej wysokości dawał 0 px.
- Build: `npm run build` → `dist/` (`base` `/bak/` pod Pages). Dev: `npm run dev`.
- Publikacja: publiczne repo `mdeperas/bak`, strona `https://mdeperas.github.io/bak/`. Workflow `.github/workflows/pages.yml`
  (push na `master`): `npm ci` → `npm test` → `npm run e2e` → build → deploy Pages; czerwony test = brak deployu.
  Przebieg: `gh run watch -R mdeperas/bak`. W repo nie ma sekretów i nie mogą się pojawić.
- Ikony: źródło `ikona.svg` (panel LCD w metalowej ramce, 7 segmentów: 3 czerwone | 1 zielony | 3 czerwone = praca 30 | przerwa | praca 30),
  PNG w `public/` (32 favicon, 180 apple-touch, 192/512, `ikona-maskable-512.png` ze znakiem w 80%) z `bin/generuj-ikony` (render WebKitem Playwrighta);
  `bin/generuj-ikony <ścieżka.png>` dokłada AppIcon 1024 bez przezroczystości (JPEG → `sips`) dla `bak-ios`. Tytuł, manifest i ikony pilnuje `e2e/nazwa.spec.ts`.
- Styl „zegarek LCD z lat 80”: fonty DSEG7/DSEG14 Classic Bold (OFL 1.1, `src/fonty/` z `DSEG-LICENSE.txt`, bez CDN; Vite dokłada je do `dist/assets`,
  więc trafiają do precache). Cyfry 7-segmentowe z bladymi „wyłączonymi” segmentami (`.cyfry::before` z `data-duch`, cyfry zamienione na 8),
  wyświetlacz w metalowej ramce (`--metal`, `--lcd`), złote nadruki (`--nadruk`). Bez nazw marek i kopii modeli.
  Pierścień etapu to segmentowy tor dookoła wyświetlacza (ścieżka SVG `pathLength="1"`, `preserveAspectRatio="none"`, przerwy rysuje `.segmenty`);
  klasy `.pierscien`/`.postep` zostały dla testów i animacji. `e2e/paski.spec.ts` pilnuje ≥ 200 px szerokości wyświetlacza i wczytanego DSEG7.

## Model

- Plan (3 bloki, 90 min, duża przerwa 20, praca 20/25/30, przerwy 5/10, dolewka 90, najmniejszy blok 10 min) to stała `PLAN` w `src/bak.ts`; ekranu ustawień nie ma.
- `src/bak.ts`: czysta logika (stan, etapy, bak, bloki, komunikaty, tydzień, dekodowanie zapisu), czas w ms z zewnątrz. Test: `src/bak.test.ts`.
  - Praca dnia rośnie tylko w pracy (także w nadwyżce po czasie etapu). „W toku” tylko w trakcie pracy,
    po Stop i w przerwie niepełny blok jest „zaczęty”. Odcinki krótsze niż 1 s nie trafiają do historii.
  - Bloki i ich pojemności liczy jedna czysta funkcja `podzialDnia` (z samych odcinków i pauz dnia, test `src/podzial.test.ts`); korzystają z niej
    `widokDnia`, `koniecBloku`, oś, szczegóły i korekta. Etap pracy = odcinki rozdzielone tylko pauzą (albo przerwą < 1 s); cały etap trafia do jednego bloku. Wyjątek: odcinek z korekty (`minuty` spoza 0/20/25/30, także jeden długi odcinek ze starego zapisu)
    wypełnia kolejne bloki do ich pojemności bez nadwyżki (`czesci` dzielą go między bloki). Nowy etap rozpoczęty prosto z pauzy liczy się jak ciąg dalszy pauzowanego (zapis ich nie odróżnia).
    Blok zamyka się na końcu etapu, w którym jego praca osiągnęła albo przekroczyła pojemność (etap w toku nigdy go nie zamyka:
    „1:40 / 1:30”, „blok pełny”). Nadwyżka zostaje w tym bloku, a z dalszych niezamkniętych bloków planu odejmuje się ją po równo
    w pełnych minutach (zaokrąglenie nadwyżki do minuty, wcześniejszy blok oddaje minutę więcej), na bieżących pojemnościach, nie niżej
    niż 10 min. Reszta, której nie da się zabrać, i nadwyżka ostatniego bloku planu albo extra bloku to `nadwyzkaDnia`
    (w „Dziś” „/ 4:30 · +0:50”, `celDnia` w `src/paski.ts`; zaokrąglenie w górę nie zmniejsza nadwyżki dnia). Extra bloki zawsze 90, nie oddają i nie biorą. Praca po zamknięciu wszystkich bloków otwiera kolejny „extra”.
    Plan dnia zrobiony = wszystkie zaplanowane bloki zamknięte. `bak-ios` bierze blok z `window.rytmWyspa()` (niżej); po staremu (90 narastająco) liczy tylko przy starej wersji PWA z cache.
  - Duża przerwa: po etapie pracy, który zamknął blok, przerwa < 20 min do następnej pracy daje ostrzeżenie, nie blokuje.
  - Dzień = lokalna data startu etapu; etap trwający o północy kończy się o północy. „Resetuj dzień” (menu ☰, z potwierdzeniem) czyści tylko dzisiaj.
  - Pauza (`wstrzymaj`/`wznow`, w UI tylko wczytana ze starego zapisu: „Pauza · Praca wznawia”, Praca/Przerwa wznawia albo zaczyna nowy, Stop kończy;
    e2e stawia ją przez `wstrzymajZapisem` z `e2e/podrobki.ts`): zamyka bieżący odcinek, etap zostaje z `pauzaOd`; odliczanie i bak stoją, po wznowieniu nowy odcinek,
    czas pauzy w `wstrzymane`, przedział w `dni[…].pauzy`. Pauza nie jest przerwą: odcinki pracy rozdzielone tylko pauzą liczą się jak
    jeden, a czas pauzy nie wlicza się do dużej przerwy. Stop albo nowy etap w pauzie kończy pauzowany etap.
  - Korekta bloku (`poprawBlok(stan, blok, pracaMs, teraz)`; okno pyta „Praca w bloku (min)”, zakres 0–pojemność, a dla zamkniętego bloku z nadwyżką do jego pracy):
    wcześniejsze niezamknięte bloki dopełnia do ich pojemności, blok k ustawia na podaną pracę, dalsze stają się puste. Bez nowego pola w zapisie:
    brakującą pracę dopisuje osobnymi odcinkami (po jednym na blok, ostatni kończy się teraz), więc każdy wcześniejszy blok zamyka się dokładnie na pojemności,
    nadmiar przycina z najpóźniejszych odcinków pracy (przerwy i pauzy zostają); okruch < 1 s dolicza do ostatniej pracy. Tylko dzisiaj
    i tylko bez etapu (także bez pauzy). Dopisana praca, która zamyka blok, liczy się jak blok skończony w chwili korekty (duża przerwa od teraz).
    „Oznacz jako wykonany” jest szare na bloku już zrobionym, bo skasowałoby pracę z dalszych bloków.
- `src/wyspa.ts`: `window.rytmWyspa()` (wystawia `main.ts`) dla Live Activity w `bak-ios`, read-only, bez zapisu: `{ wersja: 1, teraz, etap: null | { rodzaj, start, startLicznika (start + wstrzymane),
  celMin (null = Freestyle), pauzaOd (null albo prawdziwy początek pauzy, także przez północ), przekroczony, zaakceptowany }, blok: { numer (1… albo 'extra'), pojemnoscMs, pracaMs, trwa },
  dzien: { pracaMs, celMs } }`, czasy w ms epoki; blok to ten z rogu (`podzialDnia`, w toku praca może przekroczyć pojemność). Zmiana kształtu = nowa `wersja` (apka przy nieznanej wraca do parsera `bak.stan`). Test: `src/wyspa.test.ts`, `e2e/wyspa.spec.ts`.
- `src/os.ts`: oś dnia z samego `bak.stan` (`osDnia`, `osDzisiaj`): odcinki pracy i przerwy po kolei, każdy proporcjonalnie do czasu,
  na osi bloku długości max(szablon bloku, rzeczywistość); pauzy i bezczynność nie zajmują miejsca. Praca idzie do bloku z `podzialDnia`
  (bez dzielenia odcinków), przerwy po etapie, który zamknął blok (aż do następnej pracy), idą do „długiej
  przerwy” po tym bloku (oś max(30 min, czas)). Szablon bloku (`szablonBloku`) to 30|10|30|10|30 przeskalowane proporcjonalnie do pojemności
  (85 min → 105,9 min), a tor paska ma szerokość min(1, długość osi / 110 min) — blok z mniejszą pojemnością jest krótszy, podziałki w tych samych proporcjach. Sumy dnia: praca i przerwy. `trwa` ma tylko ostatni kawałek bieżącego etapu. Test: `src/os.test.ts`.
- `src/stoper.ts`: czysty odczyt licznika etapu (`odczyt`): upływ od 0:00 w górę, próg = cel albo przypomnienie Freestyle (25 min pracy,
  10 min przerwy), nadwyżka po celu („+M:SS”), ułamek pierścienia i faza (`trwa`, `ostatniaMinuta`, `przekroczony`, `przypomniany`). Test: `src/stoper.test.ts`.
  - Freestyle w zapisie to `minuty: 0` (w `etap`, `ostatni` i odcinkach) — bez nowego pola, stara wersja apki czyta to jak etap 0 min.
  - Kolor etapu: praca czerwona (`--praca`), przerwa zielona (`--przerwa`) — pierścień, cyfry, sumatory, odcinki, przyciski. Po celu licznik nie staje: pierścień i „+M:SS” jasne (`--jasny`) i migają (bez migania przy `prefers-reduced-motion`),
    cyfry zostają w kolorze etapu; praca dalej się dolicza. Freestyle: pierścień zapełnia się względem 25/10 min, potem stoi pełny na bursztynowo, bez jasnej obwódki i bez 3-2-1.
- `src/sygnaly.ts`: ostrzeżenie 5 min przed końcem bieżącego bloku (wg jego pojemności), tylko w pracy (raz na blok: flaga `ostrzezony` wraca na `false`, gdy do końca bloku znów jest > 5 min — `'uzbroj'`; spóźnione o > 2 s = bez dźwięku,
  sam komunikat „Zostało 5 min” z `widokDnia`), tyknięcia 3-2-1 przed celem (między dwoma tikami, jak w minutniku), ostatnia minuta przed celem
  (bursztyn, puls), sygnał celu (`praca`/`przerwa`) albo jeden cichy ton `przypomnienie` w Freestyle (`sygnalKonca`).
- `src/zdarzenia.ts`: zdarzenia do mikroanimacji z porównania dwóch kolejnych rysowań (start etapu, koniec etapu = wejście w „po czasie”,
  bloki, które właśnie się zapełniły); pierwsze rysowanie niczego nie animuje. Widok dokłada klasy `zdarzenie-*`, CSS animuje tylko przy
  `prefers-reduced-motion: no-preference`. Test: `src/zdarzenia.test.ts`, `e2e/animacje.spec.ts`.
- `src/sterowanie.ts`: `stuknijRodzaj` — bez etapu albo w etapie drugiego rodzaju (także w pauzie) startuje `wyborRodzaju` (`stan.ostatni` tego rodzaju,
  inaczej najpóźniejszy odcinek tego rodzaju, bez historii 20 / 5; etap < 1 s nie trafia do historii, więc jego długość pamięta tylko `ostatni`);
  w pauzie tego samego rodzaju wznawia (`wznow`); w trwającym etapie tego samego rodzaju zwraca `WYBIERZ_DLUGOSC` (widok rozwija długości). Test: `src/sterowanie.test.ts`.
- `src/przerwy.ts`: limit przerw dnia 1:30–2:10 (`ZAKRES_PRZERW`, stały, extra bloki go nie zmieniają, choć cel pracy „/ 4:30” rośnie z nimi): `limitPrzerw` → `ponizej`
  (sam zakres, szary), `wZakresie` (zielony, ✓), `powyzej` (bursztyn, „+M:SS”). W kolumnie „Dziś” zakres stoi pod napisem „Przerwy”, znak obok sumy.
  `tonPrzerw`: przy przekroczeniu 2:10 w trakcie przerwy jeden ton `ostrzezenie`, raz dziennie; dzień zapisany w osobnym kluczu `localStorage` `bak.przerwy.ton`
  (brak = jeszcze nie grał; przekroczenie poza przerwą tylko zapamiętuje). Test: `src/przerwy.test.ts`, `e2e/przerwy.spec.ts`.
- `src/paski.ts`: opis pasków (podpis „1”/„2”/„3”/„extra”, stan, etykieta dostępności „Blok 2: w toku, praca 0:45 z 1:25” (cel = pojemność bloku), obok paska praca
  zrobiona w bloku „0:45” w dół do minuty, zakończony blok „✓ 9:05–10:50” — sama „✓ 1:30”, gdy start znany tylko z korekty; `aktywny` = pierwszy
  niezrobiony blok, jego pasek jest wyższy; `sesja` = blok do rogu: aktywny, a po całym dniu ostatni, z pracą w bloku, jego pojemnością i podpisem) i długiej przerwy (`dlugaPrzerwa`: czas albo „20–30 min”, od 20 min `wystarczy`; pusta i nie najbliższa
  jest zwinięta do cienkiej kreski; po ostatnim bloku widać ją tylko, gdy trwała). Pusty pasek pokazuje sloty szablonu (praca: ciągły czerwony kontur,
  przerwa: przerywany zielony), a ciemne podziałki na 30/40/70/80 min leżą nad wypełnieniem, więc granice widać też wtedy, gdy praca trwała dłużej niż slot.
  Kolumny podpisu, toru i opisu są wspólne dla wszystkich pasków (`subgrid`, szerokość wg najdłuższego napisu), podpis „extra” mniejszy — „✓ 11:00–12:30” i „extra” nie wchodzą na tor.
  Stuknięcie zakończonego paska otwiera „Blok N” ze szczegółami (start, koniec, praca, przerwy i pauzy, lista etapów i pauz z godzinami, „Popraw czas…”, „Zamknij”);
  niezakończonego — arkusz bloku (z „Szczegóły”, gdy blok ma już pracę): „Oznacz jako wykonany” (korekta do pojemności bloku), „Popraw czas…”
  (okno korekty z tym blokiem), „Anuluj”; w trakcie etapu dwie pierwsze wyszarzone z podpowiedzią „Najpierw zatrzymaj etap ■”.
- `src/szczegoly.ts`: szczegóły bloków z samego `bak.stan` (odcinki i pauzy mają godziny): praca narasta w kolejności zapisu, odcinki pracy w blokach z `podzialDnia`; przerwa albo pauza należy do bloku od jego pierwszej pracy do pierwszej pracy następnego (duża przerwa — do bloku, który się skończył). Start = pierwsza praca nie z korekty, koniec = koniec
  etapu, który zamknął blok (dla pracy dopisanej korektą — koniec dopisanego odcinka). Test: `src/szczegoly.test.ts`.
- `src/dziennik.ts`: `localStorage` `bak.dziennik` (`{ wersja: 1, dni: { [dzień]: { dopisane, skrocone } } }`, starty odcinków pracy zmienionych korektą),
  zapisywany tylko przy korekcie, osobno od `bak.stan`; brak albo uszkodzenie = szczegóły bez znaczków „korekta”. Korekty sprzed jego wdrożenia (30.11.2026) wyglądają jak zwykła praca.
- `src/przenoszenie.ts`: „Przenieś dane” (menu ☰) między skrótem PWA, Safari i `bak-ios`, które mają osobne `localStorage`. Tekst `RYTM1:` + base64(UTF-8 JSON
  `{ stan, dziennik? }`), gdzie `stan`/`dziennik` to stan i dziennik apki w formacie `bak.stan`/`bak.dziennik` (`JSON.stringify` tego, co apka wczytała) — wklejenie zapisuje je bajt w bajt. `odczytaj` (limit 3 mln znaków,
  znosi białe znaki, prefiks, base64, UTF-8, JSON, `stan` przez `dekoduj`, dziennik z `wersja: 1`) i `opisDanych` (podgląd „dzień 30.11, praca 3:10, N dni historii”). Test: `src/przenoszenie.test.ts`.
  Przed zastąpieniem obecne dane idą do `bak.stan.zapas` (też tekst `RYTM1:`); „Przywróć poprzednie” zamienia je miejscami. Schowek przez `Srodowisko.schowek`
  (podróbka `podrobSchowek`), bez schowka tekst do ręcznego zaznaczenia. E2E: `e2e/przenoszenie.spec.ts` (kontekst A → czysty B).
  „Wyślij do apki Rytm pracy” (ukryte, gdy `window.rytmNatywna === true`, które ustawia `bak-ios`) otwiera `linkDoApki`: `rytmpracy://przenies#RYTM1:…` (dane w fragmencie, bez kompresji)
  przez `Srodowisko.otworzAdres` (podróbka `podrobOtwieranie`); zejście strony w tło → „Wysłano…”, bez niego po 3 s (`Srodowisko.poCzasie`) „Apka Rytm pracy się nie otworzyła?…” (iOS najpierw pyta „Otworzyć w…?”). `bak-ios` przekazuje fragment do
  `window.rytmPrzenies(tekst)`: otwiera „Przenieś dane” z tekstem w polu, ta sama walidacja i podgląd, zapis dopiero po „Zastąp dane na tym urządzeniu”. E2E: `e2e/wyslij.spec.ts`.
- Stan: `localStorage` `bak.stan` (`{ wersja: 1, dni, etap?, ostatni? }`, etap jako znacznik startu, opcjonalnie `pauzaOd`, `wstrzymane`, `ostrzezony`). Nieczytelny zapis jest odkładany pod
  `bak.stan.nieczytelny.<ms>`, nie kasowany. Klucz i ścieżka `/bak/` bez zmian, bo inaczej iPhone zgubi historię.
- Widok (`src/main.ts`) cienki: tik co 250 ms i przy powrocie do apki; sygnał raz na koniec etapu (flaga `zasygnalizowany` w stanie).
  Odstęp od góry: `--pod-paskiem-stanu` = inset paska stanu + `--odstep-pod-paskiem-stanu` (połowa insetu, max 1,5rem), bo iOS 26 rozmywa treść tuż pod paskiem stanu
  w apce z ekranu początkowego (`black-translucent`); e2e udaje inset przez `--inset-gory`/`--inset-dolu` (`udajPaskiTelefonu`).
  Zegar etapu ma `max-height: 13rem` (iPhone 15: 353×215 px zamiast 353×291, cyfry dalej ~53 px), luz rozkłada się nad nim i pod nim;
  `e2e/uklad.spec.ts` pilnuje 150–230 px wysokości i cyfr ≥ 44 px, większych o 30% od każdego innego napisu.
  Napisy rogu i „Dziś” mają ≥ 4,5:1 na tle karty (`e2e/kontrast.spec.ts`).
  W pracy prawy górny róg zegara (na niskim ekranie prawy dolny) ma mały napis „do końca bloku 43:10” z `koniecBloku` (`src/bak.ts`):
  do pojemności bieżącego bloku, w pauzie stoi przygaszony, w przerwie i bez etapu go nie ma; etap, który doszedł do pojemności bloku,
  pokazuje bursztynowe „blok pełny” do swojego końca (nowy etap pracy liczy już następny, pomniejszony blok).
- `src/akceptacja.ts`: „Akceptuję” po celu (przycisk pod „+M:SS” zamiast nazwy etapu, cel dotyku ≥ 44 pt przez `::after`, albo stuknięcie w zegar): miganie staje, licznik i „+M:SS” lecą dalej statycznie,
  obwódka zostaje jasna, ale bez migania i z mniejszą poświatą. Dotyczy tylko etapu o tym samym `start`; zapis w osobnym kluczu `localStorage` `bak.akceptacja`
  (sam start etapu jako liczba, brak albo śmieci = brak akceptacji), `bak.stan` bez zmian. Test: `src/akceptacja.test.ts`, `e2e/akceptacja.spec.ts`.
  Niski ekran (≤ 640 px): paski niższe, puste długie przerwy jako kreska, sumatory w jednej linii, bez nagłówka „Dziś”, zegar min. 6rem, pusty komunikat znika, bez podpowiedzi
  instalacji — 6 pasków mieści się w 480 px bez przewijania.
  Podpowiedź instalacji tylko w Safari: chowa ją `zainstalowana()` i `@media (display-mode: standalone)`.
  `e2e/zapis.spec.ts` wczytuje stan zapisany przez `236d253` — format `bak.stan` ma przechodzić aktualizacje bez zmian.
- `src/dzwiek.ts`: sygnały Web Audio współgrające z innymi apkami — `navigator.audioSession.type = 'ambient'` od startu, przy dotknięciu
  i w spoczynku (`playback` przerywał YouTube w tle); tuż przed sygnałem tryb ze stałej `trybSygnalu` (`'transient'` | `'ambient'` | `'playback'`,
  teraz `playback`), uśpienie kontekstu 2 s po ostatnim tonie, dopiero potem powrót na `ambient` — tyknięcia 3-2-1 i koniec to jedna seria, jedno przełączenie.
  `AudioContext` dopiero przy dotknięciu (iOS wymaga gestu). WebKit mapuje `transient` na tę samą kategorię co `ambient` (`AmbientSound`),
  a przełącznik wyciszenia omija tylko `playback` — za cenę możliwego zatrzymania YouTube przy sygnale. Test: `src/dzwiek.test.ts`.
- Granice: `src/srodowisko.ts` (zegar, interwał, widoczność, Web Audio, Wake Lock, `localStorage` (także `bak.akceptacja` i `bak.przerwy.ton`), `confirm`, udostępnianie pliku, rejestracja SW).
  Podróbki e2e: `window.__bakPodrobki` tylko przez `page.addInitScript` (`e2e/podrobki.ts`: dźwięk i Wake Lock nagrywane, `podrobUdostepnianie`);
  czas przez `page.clock` Playwrighta. W widoku bez `if e2e`.
- PWA offline: `vite.config.ts` po buildzie dopisuje `dist/sw.js` (`src/precache.ts`, cache `bak-<wersja>-<skrót>`, wersja = `git rev-parse --short HEAD`
  albo `BAK_WERSJA`). Nowy SW przejmuje stronę od razu, `Aktualizacja` przeładowuje ją tylko poza etapem (po przeładowaniu Web Audio wymaga stuknięcia).
- Bez wibracji i powiadomień (iOS ich w PWA nie daje).

## Standardy

- Bez komentarzy w kodzie; nazwy mają mówić same. Teksty UI po polsku, krótkie.
- Logika bez DOM w czystych modułach z testem Vitest (`src/*.test.ts`); zachowanie ekranu w Playwright (`e2e/*.spec.ts`). Każdy nowy test raz celowo psujemy.
- Commit po polsku, tytuł ≤ 72 znaki, w treści „dlaczego”. Pliki dodajemy po ścieżkach, merge `--no-ff`.

## Ręcznie na iPhonie (czego Playwright nie sprawdzi)

- W1 Instalacja: Safari → `https://mdeperas.github.io/bak/` → Udostępnij → „Do ekranu początkowego” → ikona: panel LCD z segmentami czerwony-zielony-czerwony, podpis „Rytm pracy”.
- W2 Start z ikony: pełny ekran, ciemne tło pod paskiem stanu; cyfry 7-segmentowe od razu (bez mignięcia zwykłym fontem także offline).
- W3 „Praca” → 20 → telefon odłożony → ekran nie gaśnie; licznik od 0:00 w górę na czerwono, pierścień się zapełnia, „Praca 1” w rogu i praca w „Dziś” rosną co minutę;
  po 20 min sygnał, licznik leci dalej („21:30”) czerwony, a pierścień i „+1:30” jasne i migają (przy „Ogranicz ruch” jasne bez migania).
- W4 Blokada ekranu w trakcie etapu, powrót po czasie → licznik, sumy i paski zgodne z zegarem, jeden sygnał.
- W5 Tryb samolotowy, zamknięcie i start z ikony → apka działa, stan zostaje.
- W6 „Praca” → 20 → w ostatnich 3 s przed 20:00 trzy tyknięcia, potem sygnał końca. Krótki potrójny pisk (inny niż koniec etapu) i „Zostało 5 min”
  dopiero 5 min przed końcem bloku 90 min (np. przy 85 min pracy dnia), nie przed końcem etapu.
- W7 Stara pauza: Safari ze starym stanem w pauzie (albo „Przenieś dane” z takim stanem) → „Pauza · Praca wznawia”, cyfry stoją; „Praca” liczy dalej
  od tego samego czasu; drugi raz z pauzą: „Przerwa” zaczyna przerwę od 0:00; „■” kończy etap.
- W8 Start z ikony: „Rytm pracy”, data i ☰ ostre (bez rozmycia), wyraźny odstęp od paska stanu; tak samo po powrocie z tła.
- W9 ☰ → „Tydzień”, „+1,5 h extra blok”, „Popraw czas bloku”, „Resetuj dzień” (pytanie przed resetem); stuknięcie obok zamyka menu; po extra bloku jest „Cofnij extra blok”.
- W10 Na dole tylko „Praca 20”, „Przerwa 5” i „■ Stop” w jednym rzędzie, trafialne kciukiem jedną ręką. „Praca” → od razu Praca 20, na przycisku „20 ▴”;
  drugie stuknięcie „Praca” → 20/25/30/Freestyle nad przyciskami → 30 → licznik od 0:00, przycisk „Praca 30”. „Przerwa” w trakcie pracy → od razu przerwa
  (ostatnia długość). ■ → koniec; „Praca” → znowu 30. „Praca” czerwona, „Przerwa” zielona, Stop jak jasny klawisz magnetowidu; nieaktywny Stop „wciśnięty”
  z przerywanym konturem i szarą ikoną, wyraźnie widoczny także w słońcu (`e2e/kontrast.spec.ts`: ≥ 3:1).
- W11 Telefon wyciszony przełącznikiem, YouTube gra w tle → wejście do Rytmu pracy, stukanie, start etapu → YouTube gra dalej.
  „Praca” → 20 bez dotykania telefonu: alarm 5 min i sygnał końca etapu słychać mimo wyciszenia; YouTube może się wtedy zatrzymać — tak ma być.
- W12 Paski: pusty pasek ma widoczne pięć slotów (praca 30, przerwa 10, praca 30, przerwa 10, praca 30); praca wypełnia go od lewej na czerwono,
  przerwa na zielono, w kolejności; praca dłuższa niż 30 min wchodzi czerwienią na zielony slot, a ciemna podziałka zostaje widoczna. Obok paska
  „0:45” (praca w bloku), zrobiony blok „✓ 9:05–10:50”, wszystko czytelne bez przybliżania. Pasek bloku w toku wyraźnie wyższy, z jasną krawędzią
  bieżącego etapu; z 3 extra blokami (podpis „extra”, wygląd zwykły) pierścień wciąż duży i nic się nie przewija; „✓ 11:00–12:30” obok paska
  w całości, a „extra” (także przy aktywnym, wyższym pasku) nie wchodzi na pasek. VoiceOver czyta np. „Blok 2: w toku, praca 1:05 z 1:30, przycisk”.
- W13 Korekta: po pracy ■, ☰ → „Popraw czas bloku” → blok 1, praca w bloku 80 → „Zapisz” → obok paska 1 „1:20”, suma „Praca” i Tydzień liczą to samo; „Anuluj”
  nic nie zmienia. Stuknięcie paska → „Oznacz jako wykonany” → „✓”; po zamknięciu i starcie z ikony stan zostaje. W trakcie etapu pozycja
  w menu i dwa pierwsze przyciski arkusza szare z „Najpierw zatrzymaj etap ■”. Klawiatura numeryczna przy polu minut, arkusz nad paskiem home.
- W14 Godziny bloków: praca → przerwa → praca, aż blok się zapełni → pasek z czerwono-zielonym przebiegiem i jasnym konturem, obok „✓ HH:MM–HH:MM”.
  Przerwa zaraz po bloku napełnia „długą przerwę” pod paskiem na zielono i pokazuje „0:12”; od 20 min napis jaśnieje; suma „Przerwy” rośnie razem z nią. Stuknięcie → „Blok 1”: start, koniec, praca 1 h 30 min, przerwy i pauzy, lista etapów z godzinami (i „⏸ Pauza” przy starym zapisie z pauzą); „Zamknij” wraca do paska.
  Pasek w toku → arkusz z „Szczegóły”. Po „Oznacz jako wykonany” dopisana praca w szczegółach jako „korekta” bez godzin. Po zamknięciu i starcie z ikony to samo.
- W15 Mikroanimacje: wybór „Praca 20” → pierścień lekko „wskakuje”; koniec etapu → pierścień podskakuje razem z sygnałem; blok się zapełnia →
  jego pasek błyska jasno. Ustawienia → Dostępność → Ruch → „Ogranicz ruch” → żadnej z nich (i bez pulsu ostatniej minuty).
  Sumatory i paski w jednej karcie, komunikat (np. „Zostało 5 min”) w bursztynowej pigułce nad przyciskami.
- W16 Freestyle: „Praca” → „Freestyle” → licznik od 0:00, pierścień zapełnia się przez 25 min; po 25 min jeden cichy ton (słychać mimo wyciszenia),
  licznik leci dalej na bursztynowo, bez jasnej obwódki; ■ → „Praca” zaczyna znów Freestyle („Praca Free”). „Przerwa” → „Freestyle” → ton po 10 min, suma „Praca” stoi.
- W17 Wygląd LCD w słońcu i w ciemności: cyfry etapu czytelne z odległości ręki, blade „ósemki” w tle widoczne, ale nie mylą się z czasem;
  praca czerwona i przerwa zielona rozróżnialne także w słońcu, przekroczenie celu (jasna migająca obwódka) nie myli się z pracą; segmentowy tor dookoła wyświetlacza rośnie od góry środka zgodnie z ruchem wskazówek.
- W18 Przenieś dane: Safari → ☰ → „Przenieś dane” → „Kopiuj dane” → „Skopiowano…” (albo tekst do zaznaczenia). Skrót z ekranu początkowego (i `bak-ios`) → ☰ →
  „Przenieś dane” → „Wklej ze schowka” (iOS pokazuje dymek „Wklej”; bez niego: przytrzymaj pole → Wklej) → „Po wklejeniu: dzień 30.11, praca …, N dni historii”
  zgodne z Safari → „Zastąp dane na tym urządzeniu” → sumy, paski, etap w toku i Tydzień (także poprzedni) jak w Safari; po zamknięciu i starcie z ikony to samo.
  Wklejenie „abc” → czerwony błąd, dane bez zmian. „Przywróć poprzednie” wraca do stanu sprzed wklejenia.
  Skrót z ekranu początkowego → ☰ → „Przenieś dane” → „Wyślij do apki Rytm pracy” → otwiera się apka `bak-ios` z „Po wklejeniu: …” → „Zastąp dane na tym urządzeniu”.
  W `bak-ios` tej pozycji nie ma; bez zainstalowanej apki po 3 s „Apka Rytm pracy się nie otworzyła…”.
- W19 Róg i „Dziś”: „Praca” → 30 → po 47 min w lewym górnym rogu „Praca 1 0:47 / 1:30”, w kolumnie „Dziś” praca „0:47 / 4:30” i „Przerwy”;
  po 90 min róg zostaje na bloku 1 aż do końca etapu, a „Dziś” liczy dalej. Z extra blokiem w toku róg ma podpis „extra”.
  Zegar etapu mniejszy niż połowa ekranu, ale jego cyfry wciąż największe i czytelne z odległości ręki; róg czytelny jednym spojrzeniem.
- W20 Do końca bloku: „Praca” → 30 → w prawym górnym rogu okna zegara mały szary napis „do końca bloku 89:59”, odlicza co sekundę, nie myli się
  z dużymi cyframi; „Przerwa” → napis znika; praca aż do przekroczenia 90 min bloku → bursztynowe „blok pełny” do końca etapu.
- W21 Akceptacja: „Praca” → 20 → po celu miga obwódka i „+M:SS”, pod nimi „Akceptuję” → stuknięcie → miganie staje, licznik i „+M:SS” lecą dalej,
  obwódka jasna i spokojna (inna niż czerwona przed celem); zamknięcie i start z ikony → dalej bez migania. Nowy etap po celu znowu miga;
  stuknięcie w sam zegar też akceptuje; kciuk trafia „Akceptuję” także tuż nad i pod napisem.
- W22 Nadwyżka bloku: „Praca” → 30 → praca do 1:40 → róg „Praca 1 1:40 / 1:30”, w zegarze „blok pełny”, pasek 2 pusty → ■ → obok paska 1
  „✓ …”, róg „Praca 2 0:00 / 1:25”, paski 2 i 3 nieco krótsze (VoiceOver: „Blok 2: czeka, praca 0:00 z 1:25”), „Dziś” dalej „/ 4:30”;
  „Praca” → „do końca bloku 84:59”, „Zostało 5 min” przy 80 min w bloku 2; ☰ → „Popraw czas bloku” → blok 2 → pole minut najwyżej 85.
  Jedna długa praca 5 h → bloki 2 i 3 po 0:10, w „Dziś” „/ 4:30 · +0:50”.
- W23 Limit przerw: w „Dziś” pod „Przerwy” szare „1:30–2:10”; przerwy razem 1:30 → zielone z ✓; ponad 2:10 w trakcie przerwy → jeden ton ostrzeżenia
  (słychać mimo wyciszenia), suma i „+M:SS” na bursztynowo; zamknięcie i start z ikony → tego dnia bez drugiego tonu. Wszystko czytelne bez przybliżania.
