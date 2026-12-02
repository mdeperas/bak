# Rytm pracy (repo `bak`)

PWA na iPhone'a (nazwa widoczna „Rytm pracy” od 30.11.2026; w kodzie, adresie `/bak/`, kluczach `bak.*` i cache SW zostaje „bak”). Od 2.12.2026 cel dnia to **domknięte kroki**, nie minuty:
trzy rodzaje czasu — 🔴 **Głęboka** (`praca` w zapisie: jeden krok z jasnym końcem, pole „Dowiezione, gdy…”, max 75 min, „Domknięte ✓”/„Przerwij”),
🟡 **Płytka** (`plytka`: spotkania, daily, review, czat, dokumentacja; bez kroku i limitu, licznik w górę, cichy sygnał po 60 min) i
🟢 **Odpoczynek/ruch** (`przerwa`: długość dobrana do ostatniej głębokiej pracy, propozycja z menu przerw, ✓ z flagą ruch liczy „Ruch”).
Na górze karta dnia: podsumowanie jedną linijką („✓ 2 · głęboka 1:20 · płytka 0:30 · odpocz. 0:15 (mało) · ruch 1×”, zera ukryte, pusty dzień „Dziś jeszcze nic”; `src/podsumowanie.ts`),
pod nim **oś dnia** 8:40–16:30 (`src/os-dnia.ts`: odcinki w kolorach rodzaju, znacznik „teraz”, kotwice 🏃 13:00 w dniu treningu i ✓ 16:30; praca poza godzinami rozciąga oś)
i zwinięte „Bloki 90 min” (`<details>`, paski bloków jak dawniej; rozwinięcie pamięta `bak.bloki`, rozwinięte mogą przewijać ekran).
Na dole cztery przyciski w rzędzie: „Głęboka” (bez minut, podpis „krok ≤ 75 min”), „Płytka”, „Odpocz. 10”, „■ Stop”, z drobnym podpisem (≥ 700 px wysokości) i „?” w nagłówku (okno „Trzy rodzaje czasu”).
„Głęboka” otwiera arkusz od dołu „Kiedy krok jest dowieziony?” (jedno pole, podpowiedź ↻, „Start”/„Anuluj”; nad klawiaturą przez `--klawiatura` z `visualViewport`); w trakcie kroku cel stoi dużą czcionką pod zegarem (stuknięcie: ten sam arkusz z „Zapisz”), pod nim duży „Domknięte ✓” i mniejsze „Przerwij”.
Płytka i Odpoczynek startują od razu; stuknięcie w trwający Odpoczynek rozwija długości (5/10/15/20/Freestyle), w trwającą Głęboką i Płytką nic nie robi.
Licznik etapu zawsze liczy od 0:00 w górę. W UI nie ma ▶ ani ⏸ (od 1.12.2026); pauza zostaje tylko w logice i w zapisie (stary stan).
Menu ☰: „Tydzień” (ekran z eksportem JSON), „Domknij dzień”, „Trening dziś: …” (zamiana rodzaju treningu na dziś), „Ustawienia”, „Popraw czas bloku”, „Przenieś dane”, „Resetuj dzień”.
Wzór techniczny i wizualny: PWA minutnika (`/Volumes/Main Drive Nowy/Repositories/minutnik/web`, tam nic nie zmieniamy).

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
- Styl „zegarek LCD z lat 80”: font DSEG7 Classic Bold tylko dla cyfr (tekst, także nazwa etapu w zegarze, zwykłą czcionką systemową) (OFL 1.1, `src/fonty/` z `DSEG-LICENSE.txt`, bez CDN; Vite dokłada je do `dist/assets`,
  więc trafiają do precache). Cyfry 7-segmentowe z bladymi „wyłączonymi” segmentami (`.cyfry::before` z `data-duch`, cyfry zamienione na 8),
  wyświetlacz w metalowej ramce (`--metal`, `--lcd`), złote nadruki (`--nadruk`). Bez nazw marek i kopii modeli.
  Pierścień etapu to segmentowy tor dookoła wyświetlacza (ścieżka SVG `pathLength="1"`, `preserveAspectRatio="none"`, przerwy rysuje `.segmenty`);
  klasy `.pierscien`/`.postep` zostały dla testów i animacji. `e2e/paski.spec.ts` pilnuje ≥ 200 px szerokości wyświetlacza i wczytanego DSEG7.

## Model

- Plan (oś 3 bloków po 90 min, głęboka 20/25/30, odpoczynek 5/10/15/20, krok 75 min, domknięcie 5 min) to stała `PLAN` w `src/bak.ts`. Ustawienia dnia (okno ruchu, treningi, rytuał, godziny przypomnień) i menu przerw są w ekranie „Ustawienia”.
- Stan `bak.stan` ma `wersja: 2` (od 2.12.2026). `dekoduj` przyjmuje też wersję 1 i zwraca ją jako 2 bez zmian w danych (stare `praca` = Głęboka); pierwszy zapis podnosi wersję. Starsza apka nie przyjmie wersji 2 (Przenieś dane pokaże błąd, nic nie nadpisze); parser `bak-ios` nie patrzy na wersję.
  Nowe pola: `krok?` (otwarty krok `{ start, cel?, notatka?, zasygnalizowany? }`), w dniu `kroki?` (zamknięte: `koniec`, `domkniety`), `zrobione?` (odhaczone propozycje przerw `{ start, nazwa, ruch }`), `zmeczenie?` (1–5), `oknoRuchu?` (`pelna`/`pol`/`awaria`), `startJutro?`, `trening?` (zamiana na dziś). Rodzaj odcinka: `praca` | `plytka` | `przerwa`.
- `src/kroki.ts` (test `src/kroki.test.ts`): krok otwiera start Głębokiej bez otwartego kroku (`zacznij`, też `wznow`); przerwa, Płytka i Stop go nie zamykają, kolejna Głęboka go kontynuuje.
  „Domknięte ✓” (`zamknijKrok(…, true)`) zapisuje krok w dniu końca i w trwającej pracy od razu otwiera następny; „Przerwij” najpierw odsłania notatkę „Gdzie jestem / co dalej” (drugie stuknięcie „Zapisz i przerwij”). Krok z poprzedniego dnia zamyka się jako niedomknięty przy pierwszej Głębokiej nowego dnia.
  `pracaKroku` liczy tylko Głęboką od startu kroku; fazy `trwa` < 75 min ≤ `domykanie` < 80 min ≤ `zwolnij`. W 75. minucie jeden ton `przypomnienie` (spóźniony > 2 s: cicho), komunikat „5 min na domknięcie · zapisz, gdzie jesteś”, pole notatki zamiast pola celu; od 80 min „Zwolnij · domknij albo przerwij krok”, w zegarze „zwolnij +M:SS” (wcześniej „krok MM:SS”).
  Podpowiedź przy pustym celu: ostatni niedomknięty krok z celem albo notatką („↻ cel · notatka”, stuknięcie kopiuje oba), dopóki nikt nie podjął tego celu; bez niego „start jutro” z poprzedniego dnia.
- `src/przerwy.ts`: długość odpoczynku z głębokiej pracy od poprzedniego odpoczynku (Płytka nie zeruje i nie dolicza): ≤ 30 min → 5, ≤ 60 → 10, dłużej → 15. „mało przerw” w „Odpocz.”, gdy od godziny pracy przerw jest mniej niż 1 min na 6 min głębokiej. Limitu przerw i tonu „za dużo przerw” już nie ma (klucz `bak.przerwy.ton` zostaje martwy).
- `src/menu-przerw.ts`: menu przerw (domyślne 6 × 5 min z „przekąską siłową”, 3 × 10–15, 3 × 20–30, każda z flagą „ruch”), zapis `bak.przerwy.menu`; propozycja losowa z zakresu długości odpoczynku, „Inna” omija bieżącą, wybór trzymany w `bak.przerwy.propozycja` (ten sam przy przeładowaniu). Zasada „Przerwa bez ekranu” nad propozycją.
- `src/dzien.ts` (test `src/dzien.test.ts`): ustawienia `bak.ustawienia` (okno ruchu 13:00–14:00, treningi Pn–Nd: wt i pt siłowe, śr i czw bieg, reszta brak; rytuał 12:40/12:50/13:00/13:25/13:50/14:00; przygotowanie 20:30; domknięcie 16:30).
  Przypomnienia dnia (rytuał w dniu z treningiem, „Czas domknąć dzień”, wieczorem przygotowanie przed dniem treningowym): każde raz dziennie (`bak.przypomnienia`), ton `przypomnienie` tylko w ciągu minuty od godziny, komunikat 10 min (przygotowanie 30 min). Rytuał jako jedna linia z ✓ (`bak.rytual`) od 5 min przed pierwszym krokiem do 15 min po oknie.
  W oknie ruchu w Odpoczynku zamiast propozycji trzy wersje treningu (🟢 pełna, 🟡 pół gwizdka, 🔴 awaria); wybrana liczy się jako ruch dnia. Ocena dnia: 0 kroków „Cel był przestrzelony — jutro mniejszy krok”, 1 minimum, 2–3 dobry, 4+ ekstra.
- Ekran „Domknięcie dnia” (☰, przycisk „Domknij dzień” bez etapu, sam po Stop po godzinie domknięcia, dopóki dzień bez zmęczenia): ocena z progami, podsumowanie, „Start jutro”, zmęczenie 1–5.
- `src/bak.ts`: czysta logika (stan, etapy, bak, bloki, komunikaty, tydzień, dekodowanie zapisu), czas w ms z zewnątrz. Test: `src/bak.test.ts`.
  - Praca dnia rośnie tylko w pracy (także w nadwyżce po czasie etapu). „W toku” tylko w trakcie pracy,
    po Stop i w przerwie niepełny blok jest „zaczęty”. Odcinki krótsze niż 1 s nie trafiają do historii.
  - Bloki i ich pojemności liczy jedna czysta funkcja `podzialDnia` (z samych odcinków i pauz dnia, test `src/podzial.test.ts`); korzystają z niej
    `widokDnia`, oś, szczegóły i korekta. Etap pracy = odcinki rozdzielone tylko pauzą (albo przerwą < 1 s); cały etap trafia do jednego bloku. Wyjątek: odcinek z korekty (`minuty` spoza 0/20/25/30, także jeden długi odcinek ze starego zapisu)
    wypełnia kolejne bloki do ich pojemności bez nadwyżki (`czesci` dzielą go między bloki). Nowy etap rozpoczęty prosto z pauzy liczy się jak ciąg dalszy pauzowanego (zapis ich nie odróżnia).
    Blok zamyka się na końcu etapu, w którym jego praca osiągnęła albo przekroczyła 90 min (etap w toku nigdy go nie zamyka); nadwyżka zostaje w tym bloku, dalsze bloki mają dalej po 90 min (od 2.12.2026 bez obcinania i bez `nadwyzkaDnia`).
    Extra bloki: praca po zamknięciu wszystkich bloków otwiera kolejny „extra”; dolewki ze starego zapisu (`dolewki`) dalej dają extra paski, ale menu ich już nie dodaje.
    `bak-ios` bierze blok z `window.rytmWyspa()` (niżej); po staremu (90 narastająco) liczy tylko przy starej wersji PWA z cache.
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
- `src/wyspa.ts`: `window.rytmWyspa()` (wystawia `main.ts`) dla Live Activity w `bak-ios`, read-only, bez zapisu: `{ wersja: 1, teraz, etap: null | { rodzaj (Płytka jako `praca`, żeby stara wyspa działała), odmiana (`praca`|`plytka`|`przerwa`), start, startLicznika (start + wstrzymane),
  celMin (null = Freestyle), pauzaOd (null albo prawdziwy początek pauzy, także przez północ), przekroczony, zaakceptowany }, blok: { numer (1… albo 'extra'), pojemnoscMs, pracaMs, trwa },
  dzien: { pracaMs, celMs (długość osi bloków), domknieteKroki }, krok: null | { cel (null bez celu), pracaMs, faza } }`, czasy w ms epoki; pola dopisane 2.12.2026 są addytywne (wersja bez zmian, `bak-ios` ich jeszcze nie pokazuje); blok to ten z rogu (`podzialDnia`, w toku praca może przekroczyć pojemność). Zmiana kształtu = nowa `wersja` (apka przy nieznanej wraca do parsera `bak.stan`). Test: `src/wyspa.test.ts`, `e2e/wyspa.spec.ts`.
- `src/os.ts`: oś dnia z samego `bak.stan` (`osDnia`, `osDzisiaj`): odcinki pracy i przerwy po kolei, każdy proporcjonalnie do czasu,
  na osi bloku długości max(szablon bloku, rzeczywistość); pauzy i bezczynność nie zajmują miejsca. Praca idzie do bloku z `podzialDnia`
  (bez dzielenia odcinków), przerwy po etapie, który zamknął blok (aż do następnej pracy), idą do „długiej
  przerwy” po tym bloku (oś max(30 min, czas)). Szablon bloku (`szablonBloku`) to 30|10|30|10|30 przeskalowane proporcjonalnie do pojemności
  (85 min → 105,9 min), a tor paska ma szerokość min(1, długość osi / 110 min) — blok z mniejszą pojemnością jest krótszy, podziałki w tych samych proporcjach. Sumy dnia: praca i przerwy. `trwa` ma tylko ostatni kawałek bieżącego etapu. Test: `src/os.test.ts`.
- `src/stoper.ts`: czysty odczyt licznika etapu (`odczyt`): upływ od 0:00 w górę, próg = cel albo przypomnienie Freestyle (75 min Głębokiej, 60 min Płytkiej,
  10 min przerwy), nadwyżka po celu („+M:SS”), ułamek pierścienia i faza (`trwa`, `ostatniaMinuta`, `przekroczony`, `przypomniany`). Test: `src/stoper.test.ts`.
  - Freestyle w zapisie to `minuty: 0` (w `etap`, `ostatni` i odcinkach) — bez nowego pola, stara wersja apki czyta to jak etap 0 min.
  - Kolor etapu: praca czerwona (`--praca`), przerwa zielona (`--przerwa`) — pierścień, cyfry, sumatory, odcinki, przyciski. Po celu licznik nie staje: pierścień i „+M:SS” jasne (`--jasny`) i migają (bez migania przy `prefers-reduced-motion`),
    cyfry zostają w kolorze etapu; praca dalej się dolicza. Freestyle: pierścień zapełnia się względem 25/10 min, potem stoi pełny na bursztynowo, bez jasnej obwódki i bez 3-2-1.
- `src/sygnaly.ts`: tyknięcia 3-2-1 przed celem (między dwoma tikami, jak w minutniku), ostatnia minuta przed celem
  (bursztyn, puls), sygnał celu (`praca`/`przerwa`) albo jeden cichy ton `przypomnienie` w Freestyle i Płytkiej (`sygnalKonca`). Ostrzeżenia „5 min przed końcem bloku” już nie ma (od 2.12.2026); flaga `ostrzezony` w starym zapisie jest ignorowana.
- `src/zdarzenia.ts`: zdarzenia do mikroanimacji z porównania dwóch kolejnych rysowań (start etapu, koniec etapu = wejście w „po czasie”,
  bloki, które właśnie się zapełniły); pierwsze rysowanie niczego nie animuje. Widok dokłada klasy `zdarzenie-*`, CSS animuje tylko przy
  `prefers-reduced-motion: no-preference`. Test: `src/zdarzenia.test.ts`, `e2e/animacje.spec.ts`.
- `src/sterowanie.ts`: `stuknijRodzaj` — bez etapu albo w etapie drugiego rodzaju (także w pauzie) startuje `wyborRodzaju` (Głęboka i Płytka zawsze `minuty: 0`,
  Odpoczynek z długości ostatniej pracy); w pauzie tego samego rodzaju wznawia (`wznow`); w trwającym Odpoczynku zwraca `WYBIERZ_DLUGOSC`, w Głębokiej i Płytkiej nic. Test: `src/sterowanie.test.ts`.
  Głęboka nie dzwoni sama (`doSygnalu` pomija pracę Freestyle): 75 min pilnuje krok, a pierścień w Głębokiej pokazuje pracę kroku / 75 min (po 75 min bursztyn). Stary zapis z pracą 20/25/30 dalej sygnalizuje cel.
- `src/paski.ts`: opis pasków (podpis „1”/„2”/„3”/„extra”, stan, etykieta dostępności „Blok 2: w toku, praca 0:45 z 1:25” (cel = pojemność bloku), obok paska praca
  zrobiona w bloku „0:45” w dół do minuty, zakończony blok „✓ 9:05–10:50” — sama „✓ 1:30”, gdy start znany tylko z korekty; `aktywny` = pierwszy
  niezrobiony blok, jego pasek jest wyższy; `blokSesji` = blok dla wyspy: aktywny, a po całym dniu ostatni) i długiej przerwy (`dlugaPrzerwa`: czas albo „20–30 min”, od 20 min `wystarczy`; pusta i nie najbliższa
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
- Stan: `localStorage` `bak.stan` (`{ wersja: 1, dni, etap?, ostatni? }`, etap jako znacznik startu, opcjonalnie `pauzaOd`, `wstrzymane`, `ostrzezony`). Nieczytelny zapis jest odkładany pod
  `bak.stan.nieczytelny.<ms>`, nie kasowany. Klucz i ścieżka `/bak/` bez zmian, bo inaczej iPhone zgubi historię.
- Widok (`src/main.ts`) cienki: tik co 250 ms i przy powrocie do apki; sygnał raz na koniec etapu (flaga `zasygnalizowany` w stanie).
  Odstęp od góry: `--pod-paskiem-stanu` = inset paska stanu + `--odstep-pod-paskiem-stanu` (połowa insetu, max 1,5rem), bo iOS 26 rozmywa treść tuż pod paskiem stanu
  w apce z ekranu początkowego (`black-translucent`); e2e udaje inset przez `--inset-gory`/`--inset-dolu` (`udajPaskiTelefonu`).
  Zegar etapu ma `max-height: 13rem` (iPhone 15: 353×215 px zamiast 353×291, cyfry dalej ~53 px), luz rozkłada się nad nim i pod nim;
  `e2e/uklad.spec.ts` pilnuje 150–230 px wysokości i cyfr ≥ 44 px, większych o 30% od każdego innego napisu.
  Napisy rogu i „Dziś” mają ≥ 4,5:1 na tle karty (`e2e/kontrast.spec.ts`).
  W Głębokiej prawy górny róg zegara (na niskim ekranie prawy dolny) ma mały napis „krok 43:10” (praca w kroku), od 75 min bursztynowe „zwolnij +M:SS” (`.czas-kroku`).
  Nad przyciskami jedna sekcja `.krok`: karta kroku (cel dużą czcionką, pole notatki od 75 min albo po „Przerwij”, duży „Domknięte ✓”, mniejsze „Przerwij”; po Stop widoczna tylko, gdy krok ma cel albo notatkę), w Odpoczynku propozycja albo wersje treningu, karta rytuału, „Domknij dzień”. Pusta pigułka komunikatu nie zajmuje miejsca.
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
- Granice: `src/srodowisko.ts` (zegar, interwał, widoczność, Web Audio, Wake Lock, `localStorage` (także `bak.akceptacja`, `bak.przerwy.menu`, `bak.przerwy.propozycja`, `bak.ustawienia`, `bak.rytual`, `bak.przypomnienia`), `confirm`, udostępnianie pliku, rejestracja SW).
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
- W3 „Głęboka” → arkusz od dołu nad klawiaturą (pole widoczne, nic nie zasłania) → wpisz cel → „Start” → telefon odłożony → ekran nie gaśnie; licznik od 0:00 w górę na czerwono, cel dużą czcionką pod zegarem, pierścień zapełnia się do 75 min, „głęboka” w podsumowaniu rośnie co minutę;
  „Odpocz.” → 20 → po 20 min sygnał, licznik leci dalej („21:30”) zielony, a pierścień i „+1:30” jasne i migają (przy „Ogranicz ruch” jasne bez migania).
- W4 Blokada ekranu w trakcie etapu, powrót po czasie → licznik, sumy i paski zgodne z zegarem, jeden sygnał.
- W5 Tryb samolotowy, zamknięcie i start z ikony → apka działa, stan zostaje.
- W6 „Głęboka” → 20 → w ostatnich 3 s przed 20:00 trzy tyknięcia, potem sygnał końca. W 75. minucie kroku jeden cichy ton i „5 min na domknięcie · zapisz, gdzie jesteś” (słychać mimo wyciszenia).
- W7 Stara pauza: Safari ze starym stanem w pauzie (albo „Przenieś dane” z takim stanem) → „Pauza · Praca wznawia”, cyfry stoją; „Praca” liczy dalej
  od tego samego czasu; drugi raz z pauzą: „Przerwa” zaczyna przerwę od 0:00; „■” kończy etap.
- W8 Start z ikony: „Rytm pracy”, data i ☰ ostre (bez rozmycia), wyraźny odstęp od paska stanu; tak samo po powrocie z tła.
- W9 ☰ → „Tydzień”, „Domknij dzień”, „Trening dziś: …”, „Ustawienia”, „Popraw czas bloku”, „Resetuj dzień” (pytanie przed resetem); stuknięcie obok zamyka menu.
- W10 Na dole „Głęboka”, „Płytka”, „Odpocz. 5” i „■ Stop” w jednym rzędzie, trafialne kciukiem jedną ręką, z drobnymi podpisami w apce z ekranu początkowego. „Głęboka” bez minut → arkusz → „Start”;
  drugie stuknięcie „Głęboka” nic nie robi. „Odpocz.” w trakcie pracy → od razu odpoczynek, drugie stuknięcie → 5/10/15/20/Freestyle nad przyciskami.
  ■ → koniec. „Głęboka” czerwona, „Odpocz.” zielona, Stop jak jasny klawisz magnetowidu; nieaktywny Stop „wciśnięty”
  z przerywanym konturem i szarą ikoną, wyraźnie widoczny także w słońcu (`e2e/kontrast.spec.ts`: ≥ 3:1).
- W11 Telefon wyciszony przełącznikiem, YouTube gra w tle → wejście do Rytmu pracy, stukanie, start etapu → YouTube gra dalej.
  „Odpocz.” → 5 bez dotykania telefonu: sygnał końca etapu słychać mimo wyciszenia; YouTube może się wtedy zatrzymać — tak ma być.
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
- W15 Mikroanimacje: start „Głębokiej” → pierścień lekko „wskakuje”; koniec etapu → pierścień podskakuje razem z sygnałem; blok się zapełnia →
  jego pasek błyska jasno. Ustawienia → Dostępność → Ruch → „Ogranicz ruch” → żadnej z nich (i bez pulsu ostatniej minuty).
  Sumatory i paski w jednej karcie, komunikat (np. „5 min na domknięcie”) w bursztynowej pigułce nad przyciskami.
- W16 Głęboka bez minut: pierścień zapełnia się przez 75 min kroku; w 75. minucie jeden cichy ton (słychać mimo wyciszenia),
  licznik leci dalej na bursztynowo, bez jasnej obwódki. „Odpocz.” → „Freestyle” → ton po 10 min, suma „głęboka” stoi.
- W17 Wygląd LCD w słońcu i w ciemności: cyfry etapu czytelne z odległości ręki, blade „ósemki” w tle widoczne, ale nie mylą się z czasem;
  praca czerwona i przerwa zielona rozróżnialne także w słońcu, przekroczenie celu (jasna migająca obwódka) nie myli się z pracą; segmentowy tor dookoła wyświetlacza rośnie od góry środka zgodnie z ruchem wskazówek.
- W18 Przenieś dane: Safari → ☰ → „Przenieś dane” → „Kopiuj dane” → „Skopiowano…” (albo tekst do zaznaczenia). Skrót z ekranu początkowego (i `bak-ios`) → ☰ →
  „Przenieś dane” → „Wklej ze schowka” (iOS pokazuje dymek „Wklej”; bez niego: przytrzymaj pole → Wklej) → „Po wklejeniu: dzień 30.11, praca …, N dni historii”
  zgodne z Safari → „Zastąp dane na tym urządzeniu” → sumy, paski, etap w toku i Tydzień (także poprzedni) jak w Safari; po zamknięciu i starcie z ikony to samo.
  Wklejenie „abc” → czerwony błąd, dane bez zmian. „Przywróć poprzednie” wraca do stanu sprzed wklejenia.
- W19 Karta dnia: po pracy, odpoczynku i płytkiej jedna linijka „✓ 1 · głęboka 0:48 · płytka 0:25 · odpocz. 0:10”, bez zer; pod nią oś 8:40–16:30 z kolorowymi odcinkami,
  białą kreską „teraz”, „🏃 13:00” (dzień treningu) i „✓ 16:30”; „Bloki 90 min ▾” rozwija paski i zostaje rozwinięte po starcie z ikony. Wszystko czytelne jednym spojrzeniem.
- W20 Czas kroku: „Głęboka” → w prawym górnym rogu zegara mały szary „krok 0:00”, liczy w górę; „Odpocz.” → napis znika; po 75 min kroku bursztynowe „zwolnij +0:01”.
- W21 Akceptacja: „Odpocz.” → 5 → po celu miga obwódka i „+M:SS”, pod nimi „Akceptuję” → stuknięcie → miganie staje, licznik i „+M:SS” lecą dalej,
  obwódka jasna i spokojna; zamknięcie i start z ikony → dalej bez migania. Nowy etap po celu znowu miga;
  stuknięcie w sam zegar też akceptuje; kciuk trafia „Akceptuję” także tuż nad i pod napisem.
- W22 Krok: „Głęboka” → w arkuszu wpisz „PR gotowy” (klawiatura z „Idź”, arkusz nad klawiaturą) → „Start” → cel dużą czcionką → „Domknięte ✓” → „✓ 1”, w karcie „Stuknij i wpisz…”.
  Stuknięcie karty → arkusz z „Zapisz” → drugi cel → „Przerwij” → pole notatki → „zostały testy” → „Zapisz i przerwij”;
  ■ → „Głęboka” → w arkuszu „↻ cel · zostały testy” → stuknięcie wpisuje cel → „Start” → notatka wraca. Po zamknięciu i starcie z ikony to samo.
- W23 Odpoczynek: po 40 min głębokiej „Odpocz.” pokazuje 10, po 70 min 15; w Odpoczynku „Przerwa bez ekranu” i jedna propozycja z menu, „Inna” zmienia, ✓ przy pozycji z ruchem → „Ruch 1×” i minuty.
  Przy ponad godzinie głębokiej i mało przerw szare „mało przerw” obok „Odpocz.”, bez tonu.
- W24 Płytka: „Płytka” → żółty licznik bez karty kroku; po 60 min jeden cichy ton; „Płytka H:MM” rośnie; Live Activity pokazuje ją jak pracę (bez zmian w `bak-ios`).
- W25 „?” w nagłówku → okno „Trzy rodzaje czasu” z trzema krótkimi opisami → „Rozumiem”.
- W26 Dzień treningowy (wt/pt siłowe, śr/czw bieg): od 12:35 linia rytuału nad przyciskami, o 12:40, 12:50, 13:00, 13:25, 13:50 jeden cichy ton i ten krok w linii, ✓ odhacza; 13:00 „Odpocz.” → zamiast propozycji „Trening: …” i trzy wersje → wybór → „Ruch 1×”.
  ☰ → „Trening dziś: …” przełącza bieg → siłowe → bez treningu. Wieczorem (20:30) przed dniem treningowym komunikat „Jutro trening: przygotuj…”.
- W27 Domknięcie dnia: o 16:30 ton i „Czas domknąć dzień”; ■ po 16:30 otwiera „Domknięcie dnia”: ocena (0 kroków: „Cel był przestrzelony — jutro mniejszy krok”, 1: „Dzień zaliczony · minimum”), progi, „Start jutro”, zmęczenie 1–5 → „Gotowe”;
  następnego dnia „Głęboka” podpowiada „↻ <start jutro>”. Tydzień pokazuje per dzień kroki, minuty głębokiej i płytkiej, ruch i zmęczenie; eksport JSON ma `tydzien` z tym podziałem.
- W28 Ustawienia: okno ruchu, treningi na dni, kroki rytuału (godzina, tekst, ✕, „+ Dodaj krok”), godziny przypomnień i menu przerw (nazwa, „ruch”, ✕, „+ Dodaj”) zapisują się po zamknięciu i starcie z ikony.
- W29 Stare dane: telefon ze stanem sprzed 2.12.2026 → po aktualizacji sumy, paski i Tydzień jak przed; stara praca liczy się jako Głęboka.
