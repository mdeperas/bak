# Bak

PWA na iPhone'a: dzienny „bak” 4,5 h czystej pracy (3 bloki × 90 min, każdy jako pasek w swoim kolorze), ręczne etapy:
„Praca” rozwija 20/25/30/Freestyle, „Przerwa” 5/10/Freestyle (wybór od razu startuje; stuknięcie drugiego rodzaju w trakcie etapu od razu
przełącza na jego ostatni wybór), licznik etapu zawsze liczy od 0:00 w górę, transport ▶ ⏸ ■ jak w magnetowidzie (▶ wznawia pauzę albo powtarza
ostatni etap). Menu ☰ w nagłówku: „Tydzień” (ekran z eksportem JSON), „+1,5 h extra blok” (rezerwa 90 min jako pomarańczowy pasek „extra”),
„Cofnij extra blok” (dopóki ostatni nie zaczął się zużywać), „Popraw czas bloku”, „Resetuj dzień”. Wzór techniczny i wizualny: PWA minutnika
(`/Volumes/Main Drive Nowy/Repositories/minutnik/web`, tam nic nie zmieniamy).

## Środowisko

- Vite + czysty TypeScript, bez frameworka i bez zależności w runtime; dev: `vite`, `typescript`, `vitest`, `@playwright/test`.
  Raz po klonie: `npm ci && npx playwright install webkit chromium`.
- Bramka commitu (Vitest, limit 30 s): `npm test`. Bramka merge'a, razem z commitu (Playwright, WebKit + profil iPhone 15,
  strefa `Europe/Warsaw`, limit 5 min, sam buduje i stawia `vite preview` na porcie 4173): `npm run e2e`.
  `e2e/uklad.spec.ts` (rozmiar pierścienia i cyfr) idzie też w Chromium: tam `cqh` w kontenerze bez stałej wysokości dawał 0 px.
- Build: `npm run build` → `dist/` (`base` `/bak/` pod Pages). Dev: `npm run dev`.
- Publikacja: publiczne repo `mdeperas/bak`, strona `https://mdeperas.github.io/bak/`. Workflow `.github/workflows/pages.yml`
  (push na `master`): `npm ci` → `npm test` → `npm run e2e` → build → deploy Pages; czerwony test = brak deployu.
  Przebieg: `gh run watch -R mdeperas/bak`. W repo nie ma sekretów i nie mogą się pojawić.
- Ikony: źródło `ikona.svg`, PNG w `public/` z `bin/generuj-ikony` (render WebKitem Playwrighta).
- Styl „zegarek LCD z lat 80”: fonty DSEG7/DSEG14 Classic Bold (OFL 1.1, `src/fonty/` z `DSEG-LICENSE.txt`, bez CDN; Vite dokłada je do `dist/assets`,
  więc trafiają do precache). Cyfry 7-segmentowe z bladymi „wyłączonymi” segmentami (`.cyfry::before` z `data-duch`, cyfry zamienione na 8),
  wyświetlacz w metalowej ramce (`--metal`, `--lcd`), złote nadruki (`--nadruk`, START/PAUZA/STOP z `data-nadruk`). Bez nazw marek i kopii modeli.
  Pierścień etapu to segmentowy tor dookoła wyświetlacza (ścieżka SVG `pathLength="1"`, `preserveAspectRatio="none"`, przerwy rysuje `.segmenty`);
  klasy `.pierscien`/`.postep` zostały dla testów i animacji. `e2e/paski.spec.ts` pilnuje ≥ 200 px szerokości wyświetlacza i wczytanego DSEG7.

## Model

- Plan (3 bloki, 90 min, duża przerwa 20, praca 20/25/30, przerwy 5/10, dolewka 90) to stała `PLAN` w `src/bak.ts`; ekranu ustawień nie ma.
- `src/bak.ts`: czysta logika (stan, etapy, bak, bloki, komunikaty, tydzień, dekodowanie zapisu), czas w ms z zewnątrz. Test: `src/bak.test.ts`.
  - Bak schodzi tylko w pracy (także w nadwyżce po czasie etapu). Blok = 90 min pracy łącznie; „w toku” tylko w trakcie pracy,
    po Stop i w przerwie niepełny blok jest „zaczęty”. Odcinki krótsze niż 1 s nie trafiają do historii.
  - Duża przerwa: po odcinku pracy, który przekroczył granicę bloku, przerwa < 20 min do następnej pracy daje ostrzeżenie, nie blokuje.
  - Dzień = lokalna data startu etapu; etap trwający o północy kończy się o północy. „Resetuj dzień” (menu ☰, z potwierdzeniem) czyści tylko dzisiaj.
  - Pauza (`wstrzymaj`/`wznow`): zamyka bieżący odcinek, etap zostaje z `pauzaOd`; odliczanie i bak stoją, po wznowieniu nowy odcinek,
    czas pauzy w `wstrzymane`, przedział w `dni[…].pauzy`. Pauza nie jest przerwą: odcinki pracy rozdzielone tylko pauzą liczą się jak
    jeden, a czas pauzy nie wlicza się do dużej przerwy. Stop albo nowy etap w pauzie kończy pauzowany etap.
  - Korekta bloku (`poprawBlok`): „blok k, zostało X min” = praca dnia równa k−1 pełnym blokom + (90 − X) min (bloki są narastające, więc
    wcześniejsze stają się pełne, dalsze puste). Bez nowego pola w zapisie: brakującą pracę dopisuje jako odcinek pracy kończący się teraz,
    nadmiar przycina z najpóźniejszych odcinków pracy (przerwy i pauzy zostają); okruch < 1 s dolicza do ostatniej pracy. Tylko dzisiaj
    i tylko bez etapu (także bez pauzy). Dopisana praca, która przekracza granicę bloku, liczy się jak blok skończony teraz (duża przerwa od teraz).
    „Oznacz jako wykonany” jest szare na bloku już zrobionym, bo skasowałoby pracę z dalszych bloków.
- `src/stoper.ts`: czysty odczyt licznika etapu (`odczyt`): upływ od 0:00 w górę, próg = cel albo przypomnienie Freestyle (25 min pracy,
  10 min przerwy), nadwyżka po celu („+M:SS”), ułamek pierścienia i faza (`trwa`, `ostatniaMinuta`, `przekroczony`, `przypomniany`). Test: `src/stoper.test.ts`.
  - Freestyle w zapisie to `minuty: 0` (w `etap`, `ostatni` i odcinkach) — bez nowego pola, stara wersja apki czyta to jak etap 0 min.
  - Po celu licznik nie staje: pierścień pełny, cyfry, „+M:SS” i pierścień czerwone i migają (bez migania przy `prefers-reduced-motion`);
    praca dalej zużywa bak. Freestyle: pierścień zapełnia się względem 25/10 min, potem stoi pełny na bursztynowo, bez czerwieni i bez 3-2-1.
- `src/sygnaly.ts`: ostrzeżenie 5 min przed końcem bloku 90 min, tylko w pracy (raz na blok: flaga `ostrzezony` wraca na `false`, gdy do końca bloku znów jest > 5 min — `'uzbroj'`; spóźnione o > 2 s = bez dźwięku,
  sam komunikat „Zostało 5 min” z `widokDnia`), tyknięcia 3-2-1 przed celem (między dwoma tikami, jak w minutniku), ostatnia minuta przed celem
  (bursztyn, puls), sygnał celu (`praca`/`przerwa`) albo jeden cichy ton `przypomnienie` w Freestyle (`sygnalKonca`).
- `src/zdarzenia.ts`: zdarzenia do mikroanimacji z porównania dwóch kolejnych rysowań (start etapu, koniec etapu = wejście w „po czasie”,
  bloki, które właśnie się zapełniły); pierwsze rysowanie niczego nie animuje. Widok dokłada klasy `zdarzenie-*`, CSS animuje tylko przy
  `prefers-reduced-motion: no-preference`. Test: `src/zdarzenia.test.ts`, `e2e/animacje.spec.ts`.
- `src/sterowanie.ts`: aktywność ▶ ⏸ ■ i akcja ▶ (wznów albo ostatni wybór `stan.ostatni`, zapisywany przez `zacznij`, także Freestyle);
  `przelaczRodzaj`: drugi rodzaj w trakcie etapu (także w pauzie) startuje ostatnią długość tego rodzaju z historii, bez historii pierwszą z planu (20 / 5). Test: `src/sterowanie.test.ts`.
- `src/paski.ts`: paski bloków (podpis „1”/„2”/„3”/„extra”, ile zostało, stan, etykieta dostępności, czas bloku „1:05 zostało” / „0:25 zużyte”,
  zostało w górę do minuty, zużyte w dół; zakończony blok jest zielony (`--zakonczony`) i w obu licznikach pokazuje godziny „9:05–10:50”, „✓” tylko gdy start znany wyłącznie z korekty; `aktywny` = pierwszy niezużyty blok, jego pasek jest wyższy).
  Czas leży wewnątrz paska (biały, z ciemną obwódką `text-shadow`, czytelny na wypełnieniu i na pustym torze); zmiana wysokości łagodna, bez animacji przy `prefers-reduced-motion`. Stuknięcie zakończonego paska otwiera „Blok N” ze szczegółami (start, koniec, praca, przerwy i pauzy, lista etapów i pauz z godzinami, „Popraw czas…”, „Zamknij”);
  niezakończonego — arkusz bloku (z „Szczegóły”, gdy blok ma już pracę): „Oznacz jako wykonany” (korekta do 0 min), „Popraw czas…”
  (okno korekty z tym blokiem), „Pokaż zużyte”/„Pokaż zostało” (licznik wszystkich pasków, tylko w pamięci, nie w `bak.stan`), „Anuluj”;
  w trakcie etapu dwie pierwsze wyszarzone z podpowiedzią „Najpierw zatrzymaj etap ■”. Na niskim ekranie też czas ze słowem w pasku, podpis nad nim.
- `src/szczegoly.ts`: szczegóły bloków z samego `bak.stan` (odcinki i pauzy mają godziny): praca narasta w kolejności zapisu, odcinek na granicy
  90 min dzieli się między bloki; przerwa albo pauza należy do bloku od jego pierwszej pracy do pierwszej pracy następnego (duża przerwa — do bloku, który się skończył). Start = pierwsza praca nie z korekty, koniec = moment
  wypełnienia 90 min (dla pracy dopisanej korektą — chwila korekty). Test: `src/szczegoly.test.ts`.
- `src/dziennik.ts`: `localStorage` `bak.dziennik` (`{ wersja: 1, dni: { [dzień]: { dopisane, skrocone } } }`, starty odcinków pracy zmienionych korektą),
  zapisywany tylko przy korekcie, osobno od `bak.stan`; brak albo uszkodzenie = szczegóły bez znaczków „korekta”. Korekty sprzed jego wdrożenia (30.11.2026) wyglądają jak zwykła praca.
- Stan: `localStorage` `bak.stan` (`{ wersja: 1, dni, etap?, ostatni? }`, etap jako znacznik startu, opcjonalnie `pauzaOd`, `wstrzymane`, `ostrzezony`). Nieczytelny zapis jest odkładany pod
  `bak.stan.nieczytelny.<ms>`, nie kasowany. Klucz i ścieżka `/bak/` bez zmian, bo inaczej iPhone zgubi historię.
- Widok (`src/main.ts`) cienki: tik co 250 ms i przy powrocie do apki; sygnał raz na koniec etapu (flaga `zasygnalizowany` w stanie).
  Odstęp od góry: `--pod-paskiem-stanu` = inset paska stanu + `--odstep-pod-paskiem-stanu` (połowa insetu, max 1,5rem), bo iOS 26 rozmywa treść tuż pod paskiem stanu
  w apce z ekranu początkowego (`black-translucent`); e2e udaje inset przez `--inset-gory`/`--inset-dolu` (`udajPaskiTelefonu`).
  Niski ekran (≤ 640 px): paski w trzech kolumnach, napisy mniejsze, bez podpowiedzi instalacji — mieści się 480 px bez przewijania.
  Podpowiedź instalacji tylko w Safari: chowa ją `zainstalowana()` i `@media (display-mode: standalone)`.
  `e2e/zapis.spec.ts` wczytuje stan zapisany przez `236d253` — format `bak.stan` ma przechodzić aktualizacje bez zmian.
- `src/dzwiek.ts`: sygnały Web Audio współgrające z innymi apkami — `navigator.audioSession.type = 'ambient'` od startu, przy dotknięciu
  i w spoczynku (`playback` przerywał YouTube w tle); tuż przed sygnałem tryb ze stałej `trybSygnalu` (`'transient'` | `'ambient'` | `'playback'`,
  teraz `playback`), uśpienie kontekstu 2 s po ostatnim tonie, dopiero potem powrót na `ambient` — tyknięcia 3-2-1 i koniec to jedna seria, jedno przełączenie.
  `AudioContext` dopiero przy dotknięciu (iOS wymaga gestu). WebKit mapuje `transient` na tę samą kategorię co `ambient` (`AmbientSound`),
  a przełącznik wyciszenia omija tylko `playback` — za cenę możliwego zatrzymania YouTube przy sygnale. Test: `src/dzwiek.test.ts`.
- Granice: `src/srodowisko.ts` (zegar, interwał, widoczność, Web Audio, Wake Lock, `localStorage`, `confirm`, udostępnianie pliku, rejestracja SW).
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

- W1 Instalacja: Safari → `https://mdeperas.github.io/bak/` → Udostępnij → „Do ekranu początkowego” → ikona z łukiem paliwa.
- W2 Start z ikony: pełny ekran, ciemne tło pod paskiem stanu; cyfry 7-segmentowe od razu (bez mignięcia zwykłym fontem także offline).
- W3 „Praca” → 20 → telefon odłożony → ekran nie gaśnie; licznik od 0:00 w górę, pierścień się zapełnia; po 20 min sygnał, licznik leci dalej
  („21:30”) z „+1:30”, cyfry i pierścień czerwone i migają (przy „Ogranicz ruch” czerwone bez migania).
- W4 Blokada ekranu w trakcie etapu, powrót po czasie → licznik i bak zgodne z zegarem, jeden sygnał.
- W5 Tryb samolotowy, zamknięcie i start z ikony → apka działa, stan zostaje.
- W6 „Praca” → 20 → w ostatnich 3 s przed 20:00 trzy tyknięcia, potem sygnał końca. Krótki potrójny pisk (inny niż koniec etapu) i „Zostało 5 min”
  dopiero 5 min przed końcem bloku 90 min (np. przy 85 min pracy dnia), nie przed końcem etapu.
- W7 ⏸ → zamknięcie apki (przesunięcie w górę) → po kilku minutach start z ikony → wciąż „Pauza”, cyfry i bak bez zmian; ▶ liczy dalej.
- W8 Start z ikony: „Bak”, data i ☰ ostre (bez rozmycia), wyraźny odstęp od paska stanu; tak samo po powrocie z tła.
- W9 ☰ → „Tydzień”, „+1,5 h extra blok”, „Popraw czas bloku”, „Resetuj dzień” (pytanie przed resetem); stuknięcie obok zamyka menu; po extra bloku jest „Cofnij extra blok”.
- W10 „Praca” → 20/25/30/Freestyle nad przyciskiem, trafialne kciukiem; wybór startuje; „Przerwa” → 5/10/Freestyle. W trakcie pracy jedno
  stuknięcie „Przerwa” od razu zaczyna przerwę (ostatnią długość), drugie rozwija długości. ▶ ⏸ ■: aktywne jak jasne klawisze magnetowidu
  (▶ turkusowy), nieaktywne „wciśnięte” z przerywanym konturem i szarą ikoną, wyraźnie widoczne także w słońcu (`e2e/kontrast.spec.ts`: ≥ 3:1);
  po ■ ▶ zaczyna ten sam etap od nowa.
- W11 Telefon wyciszony przełącznikiem, YouTube gra w tle → wejście do Bak, stukanie, start etapu → YouTube gra dalej.
  „Praca” → 20 bez dotykania telefonu: alarm 5 min i sygnał końca etapu słychać mimo wyciszenia; YouTube może się wtedy zatrzymać — tak ma być.
- W12 Paski: w każdym, na kolorze i na pustym torze, czas „1:30 zostało” (zużyty blok „✓”), czytelny bez przybliżania;
  pasek bloku w toku (albo następnego do zrobienia) wyraźnie wyższy, po przejściu do kolejnego bloku wysokość zmienia się płynnie, po zużyciu wszystkich żaden nie jest wyższy; z 3 extra blokami pierścień wciąż duży; stuknięcie w dowolny pasek → arkusz → „Pokaż zużyte” → wszystkie „0:25 zużyte”,
  pasek → „Pokaż zostało” wraca; po zamknięciu i starcie z ikony znów „zostało”. VoiceOver czyta np. „Blok 2: w toku, 1:05 zostało, przycisk”.
- W13 Korekta: po pracy ■, ☰ → „Popraw czas bloku” → blok 1, zostało 10 → „Zapisz” → pasek 1 „0:10 zostało”, Tydzień liczy to samo; „Anuluj”
  nic nie zmienia. Stuknięcie paska → „Oznacz jako wykonany” → „✓”; po zamknięciu i starcie z ikony stan zostaje. W trakcie etapu pozycja
  w menu i dwa pierwsze przyciski arkusza szare z „Najpierw zatrzymaj etap ■”. Klawiatura numeryczna przy polu minut, arkusz nad paskiem home.
- W14 Godziny bloków: praca → ⏸ → ▶ → przerwa → praca, aż blok się zapełni → pasek zielony z „HH:MM–HH:MM”, biały napis czytelny, zieleń inna niż szałwiowa
  „Przerwa”. Stuknięcie → „Blok 1”: start, koniec, praca 1 h 30 min, przerwy i pauzy, lista etapów z godzinami i „⏸ Pauza”; „Zamknij” wraca do paska.
  Pasek w toku → arkusz z „Szczegóły”. Po „Oznacz jako wykonany” dopisana praca w szczegółach jako „korekta” bez godzin. Po zamknięciu i starcie z ikony to samo.
- W15 Mikroanimacje: wybór „Praca 20” → pierścień lekko „wskakuje”; koniec etapu → pierścień podskakuje razem z sygnałem; blok się zapełnia →
  jego pasek błyska na zielono. Ustawienia → Dostępność → Ruch → „Ogranicz ruch” → żadnej z nich (i bez pulsu ostatniej minuty).
  Paski i „zostało” w jednej karcie, komunikat (np. „Zostało 5 min”) w bursztynowej pigułce nad przyciskami.
- W16 Freestyle: „Praca” → „Freestyle” → licznik od 0:00, pierścień zapełnia się przez 25 min; po 25 min jeden cichy ton (słychać mimo wyciszenia),
  licznik leci dalej na bursztynowo, bez czerwieni; ■ → ▶ zaczyna znów Freestyle. „Przerwa” → „Freestyle” → ton po 10 min, bak stoi.
- W17 Wygląd LCD w słońcu i w ciemności: cyfry etapu czytelne z odległości ręki, blade „ósemki” w tle widoczne, ale nie mylą się z czasem;
  kolory bloków (cyjan/fiolet/róż, extra pomarańczowe, zakończone zielone) i przekroczenie czerwone migające rozpoznawalne; nadruki START/PAUZA/STOP
  nad klawiszami; segmentowy tor dookoła wyświetlacza rośnie od góry środka zgodnie z ruchem wskazówek.
