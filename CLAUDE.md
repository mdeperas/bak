# Rytm pracy (repo `bak`)

PWA na iPhone'a (nazwa widoczna „Rytm pracy” od 30.11.2026; w kodzie, adresie `/bak/`, kluczach `bak.*` i cache SW zostaje „bak”). Dwa rodzaje czasu — 🔴 **Głęboka** (`praca` w zapisie: praca w skupieniu bez minut, po 75 min jeden cichy ton) i
🟢 **Odpoczynek/ruch** (`przerwa`: długość dobrana do ostatniej głębokiej pracy, propozycja z menu przerw, ✓ z flagą ruch liczy „Ruch”).
Od 18.12.2026 bez 🟡 **Płytkiej** w UI (przycisk i opis w „?” usunięte). Rodzaj `plytka` zostaje w zapisie i logice: stary trwający etap Płytkiej liczy się dalej (żółty, cichy ton po 60 min, Głęboka/Odpoczynek/Stop go kończy), historia z płytką w podsumowaniu dnia i w Tygodniu (tam „płytka”, słupek i legenda tylko, gdy w tygodniu jej było), eksport JSON i `rytmWyspa()` bez zmian.
Od 18.12.2026 bez celu i kroków w UI (karta „Stuknij i wpisz, kiedy krok jest dowieziony”, arkusz celu, notatka, „Domknięte ✓”/„Przerwij”, „krok MM:SS” w rogu zegara, „✓ N” w podsumowaniu i Tygodniu, ocena i progi oraz „Start jutro” w Domknięciu dnia usunięte; `src/kroki.ts` też). Głęboka nie otwiera kroku; `krok`/`kroki`/`startJutro` ze starego zapisu wczytują się bez zmian (niżej).
Ekran główny ma dokładnie wysokość ekranu (`.glowny` `height: 100dvh` z paddingiem pod safe-area), strona się nie przewija: rozwinięte bloki (od 31.12.2026 każdy pasek to cel ≥ 44 px) przewijają się wewnątrz karty dnia (`.bak:has(.bloki-dnia[open])`), a przy 641–700 px wysokości zegar ma min. 7,5rem (`e2e/bak.spec.ts`, 393 × 852 i 375 × 667).
Pod nagłówkiem (od 31.12.2026) wiersz `.nawyki`: niebieski pasek czytania „📖 12/30 min · seria 3/7” (całe stuknięcie = start/stop stopera) i przycisk „🏃 25 min · siłowy 1/2”, który otwiera okno „Czytanie i ruch” (stopery Czytanie, Bieg, Rowerek, odhaczenie Siłowego, „Popraw dzisiejsze minuty”). Przy ≤ 700 px wysokości wiersz zastępuje w nagłówku logo i datę, bo inaczej Odpoczynek z kafelkami się nie mieści.
Na górze karta dnia: podsumowanie jedną linijką („głęboka 1:20 · płytka 0:30 · odpocz. 0:15 (mało) · ruch 1×”, zera ukryte, pusty dzień „Dziś jeszcze nic”; `src/podsumowanie.ts`),
pod nim **oś dnia = pasek obecności** (`src/os-dnia.ts`: 8 h od startu pierwszego zadania dnia, przed nim od 8:40 albo od teraz; odcinki w kolorach rodzaju, czas po ■ Stop do kolejnego startu jako kreskowana nieobecność, która przesuwa koniec; znacznik „teraz”, kotwice 🏃 13:00 w dniu treningu, gdy leży na osi, i „koniec 16:40” (po pełnych 8 h „✓ 16:40”); podpisy w jednym wierszu bez nakładania rozstawia `src/podpisy-osi.ts` (niżej); oś rozciąga tylko kreskowana nieobecność po Stop, nie praca, i nie dalej niż do 20:00; przypomnienie „Czas domknąć dzień” i ekran po Stop dalej idą za godziną domknięcia z Ustawień, nie za końcem obecności)
Stuknięcie w oś otwiera okno „Posiłki dziś” (niżej), złote kreski i podpisy „🍳 13:20” to posiłki.
Pod osią zwinięte „Bloki 90 min” (`<details>`, paski bloków jak dawniej; rozwinięcie pamięta `bak.bloki`, rozwinięte przewijają się w karcie dnia). Od 10.12.2026 nagłówek zwiniętych bloków pokazuje plan dnia z celem 13:00 (`src/plan-dnia.ts`, niżej) zamiast „Bloki 90 min”.
Na dole trzy przyciski w rzędzie: „Głęboka” (bez minut, podpis „≤ 75 min”), „Odpocz. 10” (szerszy, długość w tej samej linii co nazwa, strzałka rozwijania u góry przycisku), „■ Stop”, z podpisem (≥ 700 px wysokości; rozmiary napisów ograniczone `vw`, styki pilnuje `e2e/sterowanie.spec.ts`) i „?” w nagłówku (okno „Dwa rodzaje czasu”).
Głęboka i Odpoczynek startują od razu. W Głębokiej pod zegarem nic (karta kroku usunięta 18.12.2026).
Stuknięcie w trwający Odpoczynek rozwija długości (5/10/15/20/Free), w trwającą Głęboką nic nie robi.
Licznik etapu zawsze liczy od 0:00 w górę. W UI nie ma ▶ ani ⏸ (od 1.12.2026); pauza zostaje tylko w logice i w zapisie (stary stan).
Menu ☰: „Tydzień” (ekran z eksportem JSON), „Domknij dzień”, „Trening dziś: …” (zamiana rodzaju treningu na dziś; menu zostaje otwarte i pokazuje nową nazwę), „Ustawienia”, „Popraw czas bloku”, „Przenieś dane”, „Resetuj dzień”.
Wzór techniczny i wizualny: PWA minutnika (repo `minutnik`, katalog `web/`, tam nic nie zmieniamy).

## Środowisko

- Vite + czysty TypeScript, bez frameworka i bez zależności w runtime; dev: `vite`, `typescript`, `vitest`, `@playwright/test`.
  Raz po klonie: `npm ci && npx playwright install webkit chromium`.
- Bramka commitu (Vitest, limit 30 s): `npm test`. Bramka merge'a, razem z commitu (Playwright, WebKit + profil iPhone 15,
  strefa `Europe/Warsaw`, limit 5 min, sam buduje i stawia `vite preview` na porcie 4173, inny port: `E2E_PORT=4174`): `npm run e2e`.
  `e2e/uklad.spec.ts` (rozmiar pierścienia i cyfr) idzie też w Chromium: tam `cqh` w kontenerze bez stałej wysokości dawał 0 px.
- Build: `npm run build` → `dist/` (`base` `/bak/` pod Pages). Dev: `npm run dev`.
- Kopia źródeł: remote `origin` = prywatne `mdeperas/bak-zrodla` (`git push origin --all`), cała historia i gałęzie od 18.12.2026.
  Remote `publiczne` = publiczne `mdeperas/bak`: tam nie pushujemy, dostaje tylko kopię przez `bin/publikuj`. Historia publicznego repo
  zaczyna się od jednego commitu (18.12.2026, stara historia zastąpiona force-pushem).
- Prywatne wartości żyją tylko w `lokalne/` (w `.gitignore`, poza kopią; wzór w `lokalne.example/`, raz po klonie `cp -R lokalne.example lokalne`):
  `srodowisko.sh` (`PUBLICZNY_AUTOR`: adres noreply GitHuba, `gh api user` → `<id>+<login>@users.noreply.github.com`),
  `zakazane.txt` (frazy, które nie mogą wyjść publicznie; linia `!fraza` = wyjątek wycinany przed sprawdzeniem).
- Publiczna kopia: `bin/przygotuj-publiczne [katalog]` (domyślnie `bak-publiczne` obok repo) robi z HEAD nowe repo
  z jednym commitem i sprawdza je `bin/sprawdz-publiczne.ts` (frazy z `lokalne/zakazane.txt`, e-maile z gita poza `PUBLICZNY_AUTOR`, `$HOME`;
  pliki i git log). Wymaga czystego drzewa. Historia tego repo zostaje prywatna; publikujemy tylko tę kopię.
- Publikacja: publiczne repo `mdeperas/bak`, strona `https://mdeperas.github.io/bak/` (z niej ładuje się `bak-ios`, adres i Pages muszą działać).
  Workflow `.github/workflows/pages.yml` (push na `master` publicznego repo): `npm ci` → `npm test` → `npm run e2e` → build → deploy Pages;
  czerwony test = brak deployu. Aktualizacja: commit tutaj, potem `bin/publikuj` (bramki `npm test` i `npm run e2e` lokalnie, świeża kopia
  z `bin/przygotuj-publiczne`, jej drzewo jako nowy commit na klonie publicznego repo, ponowne `sprawdz-publiczne.ts`, zwykły push bez force;
  historia prywatna nie wychodzi). Przebieg: `gh run watch -R mdeperas/bak`. W repo nie ma sekretów i nie mogą się pojawić.
- Ikony: źródło `ikona.svg` (panel LCD w metalowej ramce, 7 segmentów: 3 czerwone | 1 zielony | 3 czerwone = praca 30 | przerwa | praca 30),
  PNG w `public/` (32 favicon, 180 apple-touch, 192/512, `ikona-maskable-512.png` ze znakiem w 80%) z `bin/generuj-ikony` (render WebKitem Playwrighta);
  `bin/generuj-ikony <ścieżka.png>` dokłada AppIcon 1024 bez przezroczystości (JPEG → `sips`) dla `bak-ios`. Tytuł, manifest i ikony pilnuje `e2e/nazwa.spec.ts`.
- Styl „zegarek LCD z lat 80”: font DSEG7 Classic Bold tylko dla cyfr (tekst, także nazwa etapu w zegarze, zwykłą czcionką systemową) (OFL 1.1, `src/fonty/` z `DSEG-LICENSE.txt`, bez CDN; Vite dokłada je do `dist/assets`,
  więc trafiają do precache). Cyfry 7-segmentowe z bladymi „wyłączonymi” segmentami (`.cyfry::before` z `data-duch`, cyfry zamienione na 8),
  wyświetlacz w metalowej ramce (`--metal`, `--lcd`), złote nadruki (`--nadruk`). Bez nazw marek i kopii modeli.
  `.pierscien` ma `isolation: isolate`: bez niego blade segmenty (`z-index: -1`) chowają się pod tłem zegara po końcu animacji startu; bez etapu są ukryte, bo „8:88” nie pokrywa się z „—”.
  Od 31.12.2026 okna, arkusze i menu ☰ mają tę samą metalową ramkę i tło LCD co karta dnia, przyciski `.maly` promień kafelków (nie pigułki), a wiersze okna „Czytanie i ruch” dzielą kreski, nie osobne karty.
  „Głęboka” i „Odpocz.” mają nazwę ~16 px i podpis ~12 px (na 393 px), każda wersja treningu ma swój czas albo liczbę serii na przycisku (`podpis` w `WERSJE_RUCHU_OPIS`), a pola wyboru w Ustawieniach i korekcie mają własną strzałkę (`appearance: none`), żeby miały ≥ 44 px także w WebKicie.
  Od 31.12.2026 (unslop krok 6) „jeden zegarek, wszystkie ekrany”: Tydzień, Domknięcie dnia i Ustawienia mają to samo tło obudowy (`body::before`) i ramki LCD (`--ramka-lcd`). Rozmiary napisów ekranu głównego to pięć stopni:
  `--napis-drobny` (≥ 12 px), `--napis-maly`, `--napis-zwykly`, `--napis-duzy` i logo, do tego cyfry i nazwa w zegarze, które rosną z jego wysokością. Nowy napis bierze jeden z nich.
  Kolorowo świeci tylko to, co trwa albo wymaga reakcji: bez etapu przyciski i „—” nie mają poświaty.
  Pierścień etapu to segmentowy tor dookoła wyświetlacza (ścieżka SVG `pathLength="1"`, `preserveAspectRatio="none"`, przerwy rysuje `.segmenty`);
  klasy `.pierscien`/`.postep` zostały dla testów i animacji. `e2e/paski.spec.ts` pilnuje ≥ 200 px szerokości wyświetlacza i wczytanego DSEG7.

## Model

- Plan (oś 3 bloków po 90 min, głęboka 20/25/30, odpoczynek 5/10/15/20) to stała `PLAN` w `src/bak.ts`. Ustawienia dnia (okno ruchu, treningi, rytuał, godziny przypomnień) i menu przerw są w ekranie „Ustawienia”.
- Stan `bak.stan` ma `wersja: 2` (od 2.12.2026). `dekoduj` przyjmuje też wersję 1 i zwraca ją jako 2 bez zmian w danych (stare `praca` = Głęboka); pierwszy zapis podnosi wersję. Starsza apka nie przyjmie wersji 2 (Przenieś dane pokaże błąd, nic nie nadpisze); parser `bak-ios` nie patrzy na wersję.
  Nowe pola: `krok?` (otwarty krok `{ start, cel?, notatka?, zasygnalizowany? }`, od 18.12.2026 tylko ze starego zapisu), w dniu `kroki?` (zamknięte: `koniec`, `domkniety`), `zrobione?` (odhaczone propozycje przerw `{ start, nazwa, ruch }`), `zmeczenie?` (1–5), `oknoRuchu?` (`pelna`/`pol`/`awaria`), `startJutro?` (tylko stary zapis), `trening?` (zamiana na dziś). Rodzaj odcinka: `praca` | `plytka` | `przerwa`.
- Kroki ze starego zapisu (`src/bak.ts`, test `src/bak.test.ts` „kroki ze starego zapisu”): Głęboka (`zacznij`, `wznow`) nie otwiera kroku, a otwarty stary krok zamyka jako niedomknięty (koniec = koniec jego ostatniej Głębokiej); przerwa go nie rusza. Krok z poprzedniego dnia zamyka się w swoim dniu, także w `normalizuj` (po Stop następnego dnia, na granicy 20:00/8 h). `kroki`, `startJutro` i `domkniety` zostają w zapisie i eksporcie (`tydzien[].kroki`), UI ich nie pokazuje.
  Podpowiedź przy pustym celu: ostatni niedomknięty krok z celem albo notatką („↻ cel · notatka”, stuknięcie kopiuje oba), dopóki nikt nie podjął tego celu; bez niego „start jutro” z poprzedniego dnia.
- `src/przerwy.ts`: długość odpoczynku z głębokiej pracy od poprzedniego odpoczynku (Płytka nie zeruje i nie dolicza): ≤ 30 min → 5, ≤ 60 → 10, dłużej → 15. „mało przerw” w „Odpocz.”, gdy od godziny pracy przerw jest mniej niż 1 min na 6 min głębokiej. Limitu przerw i tonu „za dużo przerw” już nie ma (klucz `bak.przerwy.ton` zostaje martwy).
- `src/menu-przerw.ts`: menu przerw (domyślne 6 × 5 min z „przekąską siłową”, 3 × 10–15, 3 × 20–30, każda z flagą „ruch”), zapis `bak.przerwy.menu`; propozycja losowa z zakresu długości odpoczynku, „Inna” omija bieżącą, wybór trzymany w `bak.przerwy.propozycja` (ten sam przy przeładowaniu). Zasada „Przerwa bez ekranu” nad propozycją.
- `src/aktywnosci.ts` (test `src/aktywnosci.test.ts`, `e2e/aktywnosci.spec.ts`): kafelki „Co robię w przerwie” w trwającym Odpoczynku (nie w Głębokiej, Płytkiej ani po Stop; w oknie ruchu dopiero po wyborze wersji treningu, niżej przy `src/dzien.ts`): 🚽 Toaleta, 🍽️ Zmywarka, 🧺 Pralka, 🦔 Igły (mata z kolcami), 🚿 Prysznic, 🏋️ Siłowy, 🏃 Bieg, 🐕 Spacer (z psem, od 11.12.2026), 🍳 Posiłek; rzędy 5 i 4 (w drugim ruch i posiłek, kafelki szersze) z ikoną i podpisem na każdej wysokości, każdy ≥ 44 px (e2e na 393 px, także przy większej czcionce, i 375 × 480); przy ≤ 700 px wysokości propozycja przerwy ma najwyżej 2 linie (…), żeby najdłuższa nie przewijała ekranu.
  Jeden wybór na przerwę (`wybierzAktywnosc`): stuknięcie innego zmienia, tego samego odznacza, bez wyboru przerwa jak dawniej. Zmiana długości (5/10/15/20/Free) w trakcie przenosi wybór na nowy etap (`zmienDlugoscPrzerwy`); od 31.12.2026 stykające się przerwy z tym samym kafelkiem to jeden „ruch” (`przedluzaAktywnosc` w `bak.ts`), wcześniej po zmianie długości liczył się 2×. Zapis w dniu `aktywnosci?: { start, id }[]` (start etapu przerwy, jak `zrobione`); stary zapis bez pola czyta się bez zmian, nieznany `id` (nowsza apka) nie psuje zapisu, tylko się nie pokazuje; „Przenieś dane” niesie pole w `stan`.
  Siłowy, Bieg i Spacer z psem liczą „Ruch” (raz na przerwę, także razem z odhaczoną propozycją z ruchem i z wersją treningu w oknie ruchu: wybór wersji zapisuje w dniu `przerwaOknaRuchu` = start przerwy; stary zapis bez tego pola liczy wersję osobno). Szczegóły bloku: „Przerwa 10 min · 🍽️ Zmywarka”.
- Czytanie i ruch (od 31.12.2026): osobny klucz `bak.nawyki` `{ wersja: 1, dni: { [dzień]: { sesje: { rodzaj, start, koniec }[], korekty?: { [rodzaj]: ms }, silowy?: true } }, stoper?: { rodzaj, start } }`, rodzaj `czytanie` | `bieg` | `rower`. Poza `bak.stan`, żeby praca, bloki, obecność, `rytmWyspa()` i parser `bak-ios` ich nie widziały, a import starej paczki ich nie kasował. Nieczytelny zapis idzie do `bak.nawyki.nieczytelny.<ms>`.
  - `src/nawyki.ts` (test `src/nawyki.test.ts`): jeden stoper naraz, bez granic 5:00/20:00/8 h; sesja należy do dnia startu (także przez północ, pasek pokazuje wtedy „wcz. M:SS”) i kończy się sama po 3 h (`NAJDLUZSZA_SESJA_MS`). Ręczna poprawka to różnica w `korekty`, sesje zostają. Stoper i Głęboka/Płytka wykluczają się: pilnuje tego `zmien` w `main.ts` (start Głębokiej, który się nie udał, stopera nie rusza), a w Odpoczynku stoper biegnie dalej.
  - `src/czytanie.ts` (test `src/czytanie.test.ts`): `stanCzytania(historia, dzień)` liczy cel i serię zawsze od nowa z minut dni, nic z tego nie jest zapisane. Cel 30 min; 7 kolejnych dni z celem obowiązującym danego dnia → od następnego dnia +5 min i seria od zera; opuszczony dzień zeruje serię, cel nie spada; niedokończone dziś serii nie przerywa.
  - `src/ruch.ts` (test `src/tydzien.test.ts`): „ruch N×” = ruch z przerw + bieg, rower i siłowy po najwyżej raz dziennie (od 1 min). Sesja nachodząca na przerwę policzoną jako ruch nie liczy się drugi raz, tak samo rodzaj, który tego dnia jest już na kafelku albo w wersji okna ruchu (dwa osobne biegi, kafelek i stoper, dają więc 1×, bo zapis nie odróżnia ich od jednego). Kafelek „Siłowy” nie odhacza treningu siłowego (bywa 5-minutową przekąską).
  - Ekran Tydzień: wykres w ramce LCD, słupki z segmentów po 8 px (wysokość w górę do pełnego segmentu), dni po dzisiejszym mają „—”.
  - `src/tydzien.ts`: `tydzienRazem` = `tydzien` z `bak.ts` + nawyki (ekran Tydzień, Domknięcie dnia, `tydzien` w eksporcie; surowe dane w eksporcie pod `nawyki`). Siłowy N/2 w tygodniu pn–nd. Widok: `src/widok-nawykow.ts`; e2e: `e2e/czytanie-i-ruch.spec.ts`.
  - „Resetuj dzień” czyści dzisiejsze czytanie, ruch, siłowy, posiłki i stoper z dziś (stoper z wczoraj zostaje).
- Posiłki (od 31.12.2026): w dniu `bak.nawyki` pole `posilki?: { o, kafelek?: true, stuknietyO? }[]`, posortowane, `o` w ms obcięte do minuty, wersja zapisu bez zmian. Praca, obecność, „ruch”, seria czytania, Tydzień i `rytmWyspa()` ich nie widzą.
  - `src/posilki.ts` (test `src/posilki.test.ts`): jedna minuta = jeden wpis, tylko dzisiejsze da się poprawić i usunąć, godzina z przyszłości zwraca `{ blad }`. Ręczna poprawka zdejmuje `kafelek`, tak samo „Zjadłem teraz” w tej samej minucie.
  - Kafelek „🍳 Posiłek” zapisuje posiłek raz na ciąg przerw (`poczatekCiaguPrzerw` w `bak.ts`: przerwy z luką < 1 min i bez pracy między nimi); jakikolwiek wpis w ciągu wystarcza, odznaczenie usuwa tylko wpis z `kafelek`, inny kafelek go zostawia. Wpis z kafelka po ręcznej poprawce pamięta minutę stuknięcia (`stuknietyO`), więc dalej liczy się w swoim ciągu, także przesunięty przed przerwę.
  - Oś (`osDnia` → `posilki` z miejscem `przed`/`na`/`po`, granice co do minuty): na osi kreska i podpis, poza nią sam podpis przed startem albo po końcu; oś się nie wydłuża. `src/podpisy-osi.ts`: `napisyOsi` układa napisy w kolejności czasu, `ulozPodpisy` od najnowszego dobiera podpisy, które się mieszczą; „+ 🍳” stoi obok startu, dopóki nie ma posiłku i nikogo nie przesuwa. Oś zostaje `role="img"`, otwiera ją osobny przycisk `.otworz-posilki` nad nią (≥ 44 px, kończy się przed „Bloki”).
  - Okno: `src/widok-posilkow.ts`. Przy otwarciu fokus ma tytuł (`tabindex="-1"`), nie „Zjadłem teraz”. Pole godziny zapisuje się po wyjściu z niego i przy zamknięciu okna, nigdy na `change` (iOS zgłasza go przy każdym ruchu kółka). Wiersze układają się na nowo dopiero przy następnym tiku, żeby ✕ stuknięte zaraz po zmianie trafiło w swój wiersz, i nie w trakcie edycji innego pola. ✕ na wierszu właśnie scalonym z zajętą minutą nie rusza wpisu, który już tam był. E2E: `e2e/posilki.spec.ts`.
- `src/dzien.ts` (test `src/dzien.test.ts`): ustawienia `bak.ustawienia` (okno ruchu 13:00–14:00, treningi Pn–Nd: wt i pt siłowe, śr i czw bieg, reszta brak; rytuał 12:40/12:50/13:00/13:25/13:50/14:00; przygotowanie 20:30; domknięcie 16:30).
  Przypomnienia dnia (rytuał w dniu z treningiem, „Czas domknąć dzień”, wieczorem przygotowanie przed dniem treningowym): każde raz dziennie (`bak.przypomnienia`), ton `przypomnienie` tylko w ciągu minuty od godziny, komunikat 10 min (przygotowanie 30 min). Rytuał jako karta z pierwszym nieodhaczonym krokiem i „Dalej ✓” (`bak.rytual`), od godziny kroku.
  Od 31.12.2026 każdy krok znika 15 min po końcu okna ruchu (domyślnie 14:15), także nieodhaczony; krok ustawiony po końcu okna (także 14:10) żyje 15 min od swojej godziny i nie przywraca wcześniejszych (`biezacyKrokRytualu`). Odhaczenia w zapisie zostają. Limit był od 2.12.2026, ale zginął przy zamianie listy na kartę (commit 4683635). Po karcie na jej miejscu bez etapu: „Trening i obiad” do końca przerwy z planu (tylko w fazie `przerwa`), potem „Domknij dzień”.
  W oknie ruchu w Odpoczynku zamiast propozycji trzy wersje treningu (🟢 pełna, 🟡 pół gwizdka, 🔴 awaria); wybrana liczy się jako ruch dnia.
  Od 31.12.2026 po wyborze przyciski zwijają się do linii „siłowe · pół gwizdka” ze „Zmień” (`zmieniaWersje` w `main.ts`, bez zapisu); „Zmień” pokazuje je z powrotem i na ten czas chowa kafelki, stuknięcie wybranej wersji dalej ją odznacza.
  Od 31.12.2026 kafelki „Co robię w przerwie” czekają tam na wybór wersji (`kafelkiWidoczne`): są od razu, gdy wersja jest wybrana dziś albo gdy ta przerwa ma już kafelek, a odznaczenie wersji albo jedynego kafelka bez wersji chowa je z powrotem. Poza oknem i w dniu bez treningu (także „Trening dziś → bez treningu”) bez zmian.
- Ekran „Domknięcie dnia” (☰, przycisk „Domknij dzień” bez etapu, sam po Stop po godzinie domknięcia, dopóki dzień bez zmęczenia): panel LCD z głęboką pracą dużymi cyframi i resztą dnia pod nią, zmęczenie 1–5 (1 małe, 5 duże). Pytanie „Koniec pracy na dziś?” z przyciskiem chowa się, gdy widać kartę rytuału.
- `src/bak.ts`: czysta logika (stan, etapy, bak, bloki, komunikaty, tydzień, dekodowanie zapisu), czas w ms z zewnątrz. Test: `src/bak.test.ts`.
  - Praca dnia rośnie tylko w pracy (także w nadwyżce po czasie etapu). „W toku” tylko w trakcie pracy,
    po Stop i w przerwie niepełny blok jest „zaczęty”. Odcinki krótsze niż 1 s nie trafiają do historii.
  - Bloki i ich pojemności liczy jedna czysta funkcja `podzialDnia` (z samych odcinków i pauz dnia, test `src/podzial.test.ts`); korzystają z niej
    `widokDnia`, oś, szczegóły i korekta. Etap pracy = odcinki rozdzielone tylko pauzą (albo przerwą < 1 s); cały etap trafia do jednego bloku. Wyjątek: odcinek z korekty (`minuty` spoza 0/20/25/30, także jeden długi odcinek ze starego zapisu)
    wypełnia kolejne bloki do ich pojemności bez nadwyżki (`czesci` dzielą go między bloki). Nowy etap rozpoczęty prosto z pauzy liczy się jak ciąg dalszy pauzowanego (zapis ich nie odróżnia).
    Blok zamyka się na końcu etapu, w którym jego praca osiągnęła albo przekroczyła 90 min (etap w toku nigdy go nie zamyka); nadwyżka zostaje w tym bloku, dalsze bloki mają dalej po 90 min (od 2.12.2026 bez obcinania i bez `nadwyzkaDnia`).
    Extra bloki: praca po zamknięciu wszystkich bloków otwiera kolejny „extra”; dolewki ze starego zapisu (`dolewki`) dalej dają extra paski, ale menu ich już nie dodaje.
    `bak-ios` bierze blok z `window.rytmWyspa()` (niżej); po staremu (90 narastająco) liczy tylko przy starej wersji PWA z cache.
  - Dzień = lokalna data startu etapu. Limit dnia (od 14.12.2026, `normalizuj`, `granicaOd`): czas liczy się tylko od 5:00 (`POCZATEK_LICZENIA_GODZINA`) do 20:00 (`KONIEC_LICZENIA_GODZINA`) i najwyżej do 8 h obecności (`chwilaPelnejObecnosci`). Trwający etap (także pauza) kończy się sam na granicy, z końcem dokładnie na niej, także liczony dopiero po otwarciu apki następnego dnia. Poza granicą `zacznij` nic nie startuje, a komunikat (`komunikatLimitu`) mówi „Przed 5:00…”, „Po 20:00 czas się nie liczy” albo „8 h obecności · koniec dnia”. Gdy etap kończy się sam na granicy, otwarty krok zamyka się jako niedomknięty (na końcu swojej Głębokiej); po ręcznym Stop zostaje do końca dnia, a następnego dnia zamyka się tak samo.
    Etap rozbiegany przez północ w starszej wersji naprawia `dekoduj` (`bezRozbieganychEtapow`): łańcuch kawałków tego samego rodzaju stykających się o północy, w którym kawałek od północy trwa po 5:00 (albo etap dalej liczy od północy), traci kawałki od północy, a pierwszy kawałek przycina granica jego dnia (zapomniany w piątek → piątek ≤ 20:00/8 h, weekend i poniedziałek puste). Dawna praca przez północ skończona przed 5:00 zostaje. „Resetuj dzień” (menu ☰, z potwierdzeniem) czyści tylko dzisiaj.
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
    Granice dnia (od 14.12.2026): dopisana praca kończy się teraz, a po 20:00 o 20:00; gdy zaczęłaby się przed 5:00, po 20:00 weszłaby na czas już zajęty albo podniosła obecność ponad 8 h (`korekta` zwraca `{ blad }`), nic się nie zapisuje, okno korekty zostaje otwarte z czerwonym „Przed 5:00 praca się nie liczy · wpisz mniej”, „Do 20:00 nie ma już miejsca · wpisz mniej” albo „Ponad 8 h obecności · wpisz mniej” (także po „Oznacz jako wykonany”). Skracanie działa zawsze.
- `src/wyspa.ts`: `window.rytmWyspa()` (wystawia `main.ts`) dla Live Activity w `bak-ios`, read-only, bez zapisu: `{ wersja: 1, teraz, etap: null | { rodzaj (Płytka jako `praca`, żeby stara wyspa działała), odmiana (`praca`|`plytka`|`przerwa`), start, startLicznika (start + wstrzymane),
  celMin (null = Freestyle), pauzaOd (null albo prawdziwy początek pauzy, także przez północ), przekroczony, zaakceptowany, aktywnosc (null albo `{ id, znak, nazwa }` wybranego kafelka przerwy, od 10.12.2026) }, blok: { numer (1… albo 'extra'), pojemnoscMs, pracaMs, trwa },
  dzien: { pracaMs, celMs (długość osi bloków), domknieteKroki (od 18.12.2026 zawsze 0) }, krok (od 18.12.2026 zawsze null; `bak-ios` przy 0/null nic nie pokazuje) }`; Głęboka bez minut ma `przekroczony: true` od 75 min (wcześniej wyspa liczyła to z `krok`), czasy w ms epoki; pola dopisane 2.12.2026 są addytywne (wersja bez zmian, `bak-ios` ich jeszcze nie pokazuje); blok to ten z rogu (`podzialDnia`, w toku praca może przekroczyć pojemność). Zmiana kształtu = nowa `wersja` (apka przy nieznanej wraca do parsera `bak.stan`). Test: `src/wyspa.test.ts`, `e2e/wyspa.spec.ts`.
- `src/plan-dnia.ts` (test `src/plan-dnia.test.ts`, `e2e/plan-dnia.spec.ts`): pierwsza połowa dnia = bloki 1 i 2 (po 90 min) domknięte do `celBlokow` (Ustawienia → „Plan dnia”, domyślnie 13:00), potem przerwa na trening i obiad do `koniecPrzerwy` (domyślnie 14:30), potem druga połowa bez celu bloków. Uzupełnia cel dnia w krokach, nie zastępuje go.
  Fazy: `pierwsza` (przed celem i przed domknięciem bloku 2): „Do 13:00 · blok 1/2 · zdążysz · ~12:40” albo bursztynowe „spóźnienie ~N min”, od godziny „~1 h 35 min” (prognoza = teraz + brakująca praca bloków 1–2 / tempo + 20 min długiej przerwy, gdy blok 1 otwarty; tempo = głęboka / czas od pierwszego odcinka po 30 min dnia, 0,25–1, wcześniej 90/110 z szablonu; spóźnienie zaokrąglone do 5 min). `przerwa` (od domknięcia bloku 2 albo od celu): „Bloki 1–2 ✓ · czas na przerwę do 14:30” (albo „Już 13:00 · bloki 1/2 · …”), w Odpoczynku „Przerwa do 14:30 · zostało 1:20”; bez etapu karta „Trening i obiad · do 14:30” z „Odpocznij” (Odpoczynek Freestyle), w Odpoczynku kafelki Siłowy/Bieg/Posiłek z zieloną ramką (`data-polecany`), „Domknij dzień” schowane. Karta ustępuje karcie rytuału w dniu treningu. `druga`: od `koniecPrzerwy` albo po powrocie do pracy (Głęboka/Płytka) po ≥ 45 min bez pracy od początku przerwy (krótsza kawa nie kończy przerwy na trening): „Druga połowa · dokończ robotę”. Dzień bez pracy przed celem albo przed godziną początku dnia (8:40) bez żadnego odcinka: brak planu, nagłówek „Bloki 90 min”.
  Bez nowych pól w `bak.stan` (plan liczy się z odcinków i `podzialDnia`); przerwa to odpoczynek, więc liczy się do obecności. `bak.ustawienia` bez nowych pól dostaje domyślne godziny. `window.rytmWyspa()` bez zmian.
- `src/obecnosc.ts` (test `src/obecnosc.test.ts`): obecność dnia z przedziałów odcinków i pauz (pauza i odpoczynek to obecność, luki < 1 min też); start = pierwszy odcinek, luki między przedziałami i (bez etapu) czas od ostatniego końca do teraz to nieobecność, koniec = start + 8 h + nieobecności, a po pełnych 8 h chwila, w której się dopełniły (dalszy Stop jej nie rusza). `chwilaPelnejObecnosci` daje tę chwilę dla etapu trwającego od danej chwili (granica etapu w `bak.ts`).
- `src/podpisy-osi.ts` (test `src/podpisy-osi.test.ts`, `e2e/os-dnia.spec.ts`): `rozmiescPodpisy` z pozycji i zmierzonych szerokości podpisów liczy ich miejsca pod osią: każdy na środku pod swoją godziną, a przy braku miejsca odsunięty (bez drugiego wiersza, więc wysokość karty się nie zmienia).
  Prawdziwą godzinę ruchu i „✓” pokazuje kreska na osi (`.znacznik-osi`), a gdy podpis stoi obok niej, pozioma linia od kreski do podpisu (`--lacznik`). Czcionka podpisów (`--napis-maly`) ograniczona do 3,6vw, żeby start, ruch, koniec i jeden posiłek zawsze się mieściły. Szerokości mierzy każde rysowanie, też po `load` (`poWczytaniu`), bo WebKit czasem uruchamia skrypt przed wczytaniem CSS.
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
  Głęboka bez minut dzwoni raz po 75 min (`doSygnalu`, ton `przypomnienie` jak Freestyle; po powrocie z tła jak inne etapy), pierścień pokazuje czas etapu / 75 min (po 75 min bursztyn). Stary zapis z pracą 20/25/30 dalej sygnalizuje cel.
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
  `{ stan, dziennik?, nawyki?, posilki? }`; paczka bez `nawyki` (stara albo z pustej apki) zostawia czytanie, ruch i posiłki na urządzeniu, podgląd mówi „czytanie, ruch i posiłki bez zmian”; `posilki: true` znaczy, że `nawyki` zapisała apka znająca posiłki, bez tego posiłki z urządzenia zostają („posiłki bez zmian”); zapas ma je zawsze), gdzie `stan`/`dziennik` to stan i dziennik apki w formacie `bak.stan`/`bak.dziennik` (`JSON.stringify` tego, co apka wczytała) — wklejenie zapisuje je bajt w bajt. `odczytaj` (limit 3 mln znaków,
  znosi białe znaki, prefiks, base64, UTF-8, JSON, `stan` przez `dekoduj`, dziennik z `wersja: 1`) i `opisDanych` (podgląd „dzień 30.11, praca 3:10, N dni historii”). Test: `src/przenoszenie.test.ts`.
  Przed zastąpieniem obecne dane idą do `bak.stan.zapas` (też tekst `RYTM1:`); „Przywróć poprzednie” zamienia je miejscami. Schowek przez `Srodowisko.schowek`
  (podróbka `podrobSchowek`), bez schowka tekst do ręcznego zaznaczenia. E2E: `e2e/przenoszenie.spec.ts` (kontekst A → czysty B).
- Stan: `localStorage` `bak.stan` (`{ wersja: 1, dni, etap?, ostatni? }`, etap jako znacznik startu, opcjonalnie `pauzaOd`, `wstrzymane`, `ostrzezony`). Nieczytelny zapis jest odkładany pod
  `bak.stan.nieczytelny.<ms>`, nie kasowany. Klucz i ścieżka `/bak/` bez zmian, bo inaczej iPhone zgubi historię.
- Widok (`src/main.ts`) cienki: tik co 250 ms i przy powrocie do apki; sygnał raz na koniec etapu (flaga `zasygnalizowany` w stanie).
  Napis, który tik odświeża wewnątrz czegoś klikalnego (przycisk, pasek bloku, `summary`, `.pierscien`), ustawia się przez `ustawNapis` (`src/napis.ts`), nie `textContent`: podmiana węzła tekstu między wciśnięciem a puszczeniem myszy gubi w WebKicie `click`. Pilnuje `e2e/klikniecia.spec.ts` (nowy taki napis dopisz do `maByc`).
  Odstęp od góry: `--pod-paskiem-stanu` = inset paska stanu + `--odstep-pod-paskiem-stanu` (połowa insetu, max 1,5rem), bo iOS 26 rozmywa treść tuż pod paskiem stanu
  w apce z ekranu początkowego (`black-translucent`); e2e udaje inset przez `--inset-gory`/`--inset-dolu` (`udajPaskiTelefonu`).
  Zegar etapu ma `max-height: 13rem` (iPhone 15: 353×215 px zamiast 353×291, cyfry dalej ~53 px), luz rozkłada się nad nim i pod nim;
  `e2e/uklad.spec.ts` pilnuje 150–230 px wysokości i cyfr ≥ 44 px, większych o 30% od każdego innego napisu.
  Napisy rogu i „Dziś” mają ≥ 4,5:1 na tle karty (`e2e/kontrast.spec.ts`).
  Nad przyciskami jedna sekcja `.podpowiedzi`: w Odpoczynku propozycja albo wersje treningu, karta rytuału, „Domknij dzień”. Pusta pigułka komunikatu nie zajmuje miejsca.
- `src/akceptacja.ts`: „Wyłącz miganie” (do 31.12.2026 „Akceptuję”) po celu (przycisk pod „+M:SS”, a w zegarze niższym niż 190 px obok niego, zamiast nazwy etapu, cel dotyku ≥ 44 pt przez `::after`, albo stuknięcie w zegar): miganie staje, licznik i „+M:SS” lecą dalej statycznie,
  obwódka zostaje jasna, ale bez migania i z mniejszą poświatą. Dotyczy tylko etapu o tym samym `start`; zapis w osobnym kluczu `localStorage` `bak.akceptacja`
  (sam start etapu jako liczba, brak albo śmieci = brak akceptacji), `bak.stan` bez zmian. Test: `src/akceptacja.test.ts`, `e2e/akceptacja.spec.ts`.
  Niski ekran (≤ 640 px): puste długie przerwy jako kreska, sumatory w jednej linii, bez nagłówka „Dziś”, zegar min. 6rem, pusty komunikat znika, bez podpowiedzi
  instalacji; paski bloków przewijają się w karcie.
  Podpowiedź instalacji tylko w Safari: chowa ją `zainstalowana()` i `@media (display-mode: standalone)`.
  `e2e/zapis.spec.ts` wczytuje stan zapisany przez `236d253` — format `bak.stan` ma przechodzić aktualizacje bez zmian.
- `src/dzwiek.ts`: sygnały Web Audio współgrające z innymi apkami — `navigator.audioSession.type = 'ambient'` od startu, przy dotknięciu
  i w spoczynku (`playback` przerywał YouTube w tle); tuż przed sygnałem tryb ze stałej `trybSygnalu` (`'transient'` | `'ambient'` | `'playback'`,
  teraz `playback`), uśpienie kontekstu 2 s po ostatnim tonie, dopiero potem powrót na `ambient` — tyknięcia 3-2-1 i koniec to jedna seria, jedno przełączenie.
  `AudioContext` dopiero przy dotknięciu (iOS wymaga gestu). WebKit mapuje `transient` na tę samą kategorię co `ambient` (`AmbientSound`),
  a przełącznik wyciszenia omija tylko `playback` — za cenę możliwego zatrzymania YouTube przy sygnale. Test: `src/dzwiek.test.ts`.
- Granice: `src/srodowisko.ts` (zegar, interwał, widoczność, Web Audio, Wake Lock, `localStorage` (także `bak.nawyki`, `bak.akceptacja`, `bak.przerwy.menu`, `bak.przerwy.propozycja`, `bak.ustawienia`, `bak.rytual`, `bak.przypomnienia`), `confirm`, udostępnianie pliku, rejestracja SW).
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
- W3 „Głęboka” → start od razu, bez arkusza i bez karty pod zegarem → telefon odłożony → ekran nie gaśnie; licznik od 0:00 w górę na czerwono, pierścień zapełnia się do 75 min, „głęboka” w podsumowaniu rośnie co minutę;
  „Odpocz.” → 20 → po 20 min sygnał, licznik leci dalej („21:30”) zielony, a pierścień i „+1:30” jasne i migają (przy „Ogranicz ruch” jasne bez migania).
- W4 Blokada ekranu w trakcie etapu, powrót po czasie → licznik, sumy i paski zgodne z zegarem, jeden sygnał.
- W5 Tryb samolotowy, zamknięcie i start z ikony → apka działa, stan zostaje.
- W6 „Odpocz.” → 5 → w ostatnich 3 s przed 5:00 trzy tyknięcia, potem sygnał końca. W 75. minucie Głębokiej jeden cichy ton (słychać mimo wyciszenia), bez komunikatu.
- W7 Stara pauza: Safari ze starym stanem w pauzie (albo „Przenieś dane” z takim stanem) → „Pauza · Praca wznawia”, cyfry stoją; „Praca” liczy dalej
  od tego samego czasu; drugi raz z pauzą: „Przerwa” zaczyna przerwę od 0:00; „■” kończy etap.
- W8 Start z ikony: „Rytm pracy”, data i ☰ ostre (bez rozmycia), wyraźny odstęp od paska stanu; tak samo po powrocie z tła.
- W9 ☰ → „Tydzień”, „Domknij dzień”, „Trening dziś: …”, „Ustawienia”, „Popraw czas bloku”, „Resetuj dzień” (pytanie przed resetem); stuknięcie obok zamyka menu.
- W10 Na dole „Głęboka”, „Odpocz. 5” (cyfra obok nazwy, nie pod nią; tak samo 10, 15 i „Free”) i „■ Stop” w jednym rzędzie, trafialne kciukiem jedną ręką, z podpisami w apce z ekranu początkowego. „Głęboka” bez minut → start od razu;
  drugie stuknięcie „Głęboka” nic nie robi. „Odpocz.” w trakcie pracy → od razu odpoczynek, drugie stuknięcie → 5/10/15/20/Free (VoiceOver: „Freestyle”) nad przyciskami.
  ■ → koniec. „Głęboka” czerwona, „Odpocz.” zielona, Stop jak jasny klawisz magnetowidu; nieaktywny Stop „wciśnięty”
  z przerywanym konturem i szarą ikoną, wyraźnie widoczny także w słońcu (`e2e/kontrast.spec.ts`: ≥ 3:1).
- W11 Telefon wyciszony przełącznikiem, YouTube gra w tle → wejście do Rytmu pracy, stukanie, start etapu → YouTube gra dalej.
  „Odpocz.” → 5 bez dotykania telefonu: sygnał końca etapu słychać mimo wyciszenia; YouTube może się wtedy zatrzymać — tak ma być.
- W12 Paski: pusty pasek ma widoczne pięć slotów (praca 30, przerwa 10, praca 30, przerwa 10, praca 30); praca wypełnia go od lewej na czerwono,
  przerwa na zielono, w kolejności; praca dłuższa niż 30 min wchodzi czerwienią na zielony slot, a ciemna podziałka zostaje widoczna. Obok paska
  „0:45” (praca w bloku), zrobiony blok „✓ 9:05–10:50”, wszystko czytelne bez przybliżania. Pasek bloku w toku wyraźnie wyższy, z jasną krawędzią
  bieżącego etapu; z 3 extra blokami (podpis „extra”, wygląd zwykły) zegar wciąż czytelny, paski przewijają się w karcie, a strona stoi; „✓ 11:00–12:30” obok paska
  w całości, a „extra” (także przy aktywnym, wyższym pasku) nie wchodzi na pasek. VoiceOver czyta np. „Blok 2: w toku, praca 1:05 z 1:30, przycisk”.
- W13 Korekta: po pracy ■, ☰ → „Popraw czas bloku” → blok 1, praca w bloku 80 → „Zapisz” → obok paska 1 „1:20”, suma „Praca” i Tydzień liczą to samo; „Anuluj”
  nic nie zmienia. Stuknięcie paska → „Oznacz jako wykonany” → „✓”; po zamknięciu i starcie z ikony stan zostaje. W trakcie etapu pozycja
  w menu i dwa pierwsze przyciski arkusza szare z „Najpierw zatrzymaj etap ■”. Klawiatura numeryczna przy polu minut, arkusz nad paskiem home.
- W14 Godziny bloków: praca → przerwa → praca, aż blok się zapełni → pasek z czerwono-zielonym przebiegiem i jasnym konturem, obok „✓ HH:MM–HH:MM”.
  Przerwa zaraz po bloku napełnia „długą przerwę” pod paskiem na zielono i pokazuje „0:12”; od 20 min napis jaśnieje; suma „Przerwy” rośnie razem z nią. Stuknięcie → „Blok 1”: start, koniec, praca 1 h 30 min, przerwy i pauzy, lista etapów z godzinami (i „⏸ Pauza” przy starym zapisie z pauzą); „Zamknij” wraca do paska.
  Pasek w toku → arkusz z „Szczegóły”. Po „Oznacz jako wykonany” dopisana praca w szczegółach jako „korekta” bez godzin. Po zamknięciu i starcie z ikony to samo.
- W15 Mikroanimacje: start „Głębokiej” → pierścień płynnie rośnie, bez odbicia; koniec etapu → pierścień podskakuje razem z sygnałem; blok się zapełnia →
  jego pasek błyska jasno. Ustawienia → Dostępność → Ruch → „Ogranicz ruch” → żadnej z nich (i bez pulsu ostatniej minuty).
  Sumatory i paski w jednej karcie, komunikat (np. „Po 20:00 czas się nie liczy”) w bursztynowej pigułce nad przyciskami.
- W16 Głęboka bez minut: pierścień zapełnia się przez 75 min; w 75. minucie jeden cichy ton (słychać mimo wyciszenia),
  licznik leci dalej na bursztynowo, bez jasnej obwódki. „Odpocz.” → „Free” → ton po 10 min, suma „głęboka” stoi.
- W17 Wygląd LCD w słońcu i w ciemności: cyfry etapu czytelne z odległości ręki, blade „ósemki” w tle widoczne, ale nie mylą się z czasem;
  praca czerwona i przerwa zielona rozróżnialne także w słońcu, przekroczenie celu (jasna migająca obwódka) nie myli się z pracą; segmentowy tor dookoła wyświetlacza rośnie od góry środka zgodnie z ruchem wskazówek.
- W18 Przenieś dane: Safari → ☰ → „Przenieś dane” → „Kopiuj dane” → „Skopiowano…” (albo tekst do zaznaczenia). Skrót z ekranu początkowego (i `bak-ios`) → ☰ →
  „Przenieś dane” → „Wklej ze schowka” (iOS pokazuje dymek „Wklej”; bez niego: przytrzymaj pole → Wklej) → „Po wklejeniu: dzień 30.11, praca …, N dni historii”
  zgodne z Safari → „Zastąp dane na tym urządzeniu” → sumy, paski, etap w toku i Tydzień (także poprzedni) jak w Safari; po zamknięciu i starcie z ikony to samo.
  Wklejenie „abc” → czerwony błąd, dane bez zmian. „Przywróć poprzednie” wraca do stanu sprzed wklejenia.
- W19 Karta dnia: po pracy, odpoczynku i płytkiej jedna linijka „głęboka 0:48 · płytka 0:25 · odpocz. 0:10”, bez zer; pod nią pasek obecności od startu pierwszego zadania z kolorowymi odcinkami,
  białą kreską „teraz”, „🏃 13:00” (dzień treningu, zielona kreska na osi o 13:00) i „koniec HH:MM” = start + 8 h; przy starcie ok. 6:00 „🏃 13:00” stoi na lewo od „koniec 14:06”, zielona linia prowadzi do kreski; ■ Stop, godzina przerwy (dentysta), nowy start → kreskowana luka, koniec o godzinę później; „Bloki 90 min ▾” rozwija paski i zostaje rozwinięte po starcie z ikony. Wszystko czytelne jednym spojrzeniem.
- W21 Akceptacja: „Odpocz.” → 5 → po celu miga obwódka i „+M:SS”, przy nich „Wyłącz miganie” → stuknięcie → miganie staje, licznik i „+M:SS” lecą dalej,
  obwódka jasna i spokojna; zamknięcie i start z ikony → dalej bez migania. Nowy etap po celu znowu miga;
  stuknięcie w sam zegar też wyłącza miganie; kciuk trafia przycisk także tuż nad i pod napisem.
- W22 Bez celu: „Głęboka” → pod zegarem nic, brak pola tekstowego i „Domknięte ✓”; w podsumowaniu, Tygodniu i Domknięciu dnia brak „✓ N” i progów kroków. Ekran główny (także w Odpoczynku i z rozwiniętymi blokami) nie przewija się: przyciski na dole w całości, bloki przewijają się w karcie dnia.
- W23 Odpoczynek: po 40 min głębokiej „Odpocz.” pokazuje 10, po 70 min 15; w Odpoczynku „Przerwa bez ekranu” i jedna propozycja z menu, „Inna” zmienia, ✓ przy pozycji z ruchem → „Ruch 1×” i minuty.
  Przy ponad godzinie głębokiej i mało przerw szare „mało przerw” obok „Odpocz.”, bez tonu.
- W24 Płytka (od 18.12.2026 tylko ze starego zapisu): przycisku „Płytka” nie ma; trwająca Płytka z „Przenieś dane” → żółty licznik, „Głęboka” ją kończy.
- W25 „?” w nagłówku → okno „Dwa rodzaje czasu” z dwoma krótkimi opisami (bez Płytkiej) → „Rozumiem”.
- W26 Dzień treningowy (wt/pt siłowe, śr/czw bieg): o 12:40, 12:50, 13:00, 13:25, 13:50 jeden cichy ton i karta rytuału nad przyciskami z pierwszym nieodhaczonym krokiem, „Dalej ✓” odhacza; o 14:15 karta znika, także nieodhaczona, i bez etapu jest „Trening i obiad · do 14:30” (gdy praca zaczęła się przed 13:00 i nie wróciła po przerwie).
  13:00 „Odpocz.” → zamiast propozycji „Trening: … · wybierz wersję” i trzy wersje z czasem albo liczbą serii, bez kafelków → wybór → „Ruch 1×” i kafelki; zamknięcie i start z ikony → kafelki od razu. Bez trenowania: ☰ → „Trening dziś” aż do „bez treningu” → kafelki od razu.
  ☰ → „Trening dziś: …” przełącza bieg → siłowe → bez treningu. Wieczorem (20:30) przed dniem treningowym komunikat „Jutro trening: przygotuj…”.
- W27 Domknięcie dnia: o 16:30 ton i „Czas domknąć dzień”; ■ po 16:30 otwiera „Domknięcie dnia”: podsumowanie, zmęczenie 1–5 → „Gotowe”;
  Tydzień pokazuje per dzień minuty głębokiej i płytkiej, ruch i zmęczenie; eksport JSON ma `tydzien` z tym podziałem (`kroki` dalej w eksporcie).
- W28 Ustawienia: okno ruchu, treningi na dni, kroki rytuału (godzina, tekst, ✕, „+ Dodaj krok”), godziny przypomnień i menu przerw (nazwa, „ruch”, ✕, „+ Dodaj”) zapisują się po zamknięciu i starcie z ikony.
- W30 Kafelki przerwy (poza oknem ruchu albo w dniu bez treningu; w oknie W26): „Odpocz.” → pod propozycją 9 kafelków (ikona + podpis), każdy trafialny kciukiem; „Toaleta” → zielony, „Zmywarka” → przełącza się na nią, drugie stuknięcie odznacza; zamknięcie i start z ikony → wybór zostaje.
  „Bieg” albo „Spacer” (🐕) → „ruch 1×”. „Głęboka” → kafelki znikają. Bloki 90 min → pasek → „Szczegóły” → „Przerwa 10 min · 🍽️ Zmywarka”. VoiceOver czyta „Zmywarka, przycisk, zaznaczony”, „Igły (mata z kolcami)”, „Spacer z psem”.
- W31 Plan dnia (dzień bez treningu): rano nagłówek pod osią „Do 13:00 · blok 1/2 · zdążysz · ~HH:MM”; po pierwszym bloku 90 min „blok 2/2”; start po 11:00 → bursztynowe „spóźnienie ~N min” (od godziny „~1 h 35 min”). Po domknięciu bloku 2 „Bloki 1–2 ✓ · czas na przerwę do 14:30”, nad przyciskami „Trening i obiad · do 14:30” i „Odpocznij” (trafialne kciukiem) → Odpoczynek Free, nagłówek „Przerwa do 14:30 · zostało H:MM”, kafelki Siłowy, Bieg, Posiłek z zieloną ramką. Powrót do Głębokiej po przerwie → „Druga połowa · dokończ robotę”, oś bez kreskowanej luki w przerwie. Ustawienia → „Plan dnia” → 12:30 / 15:00 zostaje po starcie z ikony. Największa czcionka: nagłówek i karta nie nachodzą na przyciski.
- W32 Limit dnia: etap zostawiony na noc → rano oś i sumy wczoraj kończą się o 20:00 (albo po 8 h obecności), dziś pusto, bez karty kroku z wczoraj; „Głęboka” po 20:00 → nic nie startuje, w pigułce „Po 20:00 czas się nie liczy”. Po 8 h obecności (z przerwami i płytką) etap staje sam, „✓ HH:MM” na końcu osi, nowy start → „8 h obecności · koniec dnia”.
- W33 Czytanie: pasek pod nagłówkiem → stuknięcie → ■, minuty rosną, telefon może zgasnąć; po powrocie czas zgodny z zegarem; drugie stuknięcie kończy. Działa też po 20:00 i w weekend, „głęboka” i oś dnia bez zmian. „Głęboka” kończy czytanie, start czytania kończy Głęboką, w Odpoczynku biegną razem. Po celu „✓” i seria +1; w siódmym dniu „jutro 35”, nazajutrz „0/35 min”.
- W34 Ruch: „🏃” → okno → Bieg → Start → zielony przycisk z licznikiem także na ekranie głównym; Rowerek przełącza. „Odhacz” przy Siłowym → „siłowy 1/2”, drugie stuknięcie cofa. „Popraw dzisiejsze minuty” → klawiatura numeryczna nie zasłania „Zapisz” → pasek pokazuje nową liczbę; po starcie z ikony to samo. Tydzień: sumy czytania, biegu, roweru i siłowego.
- W35 Przenieś dane z czytaniem: podgląd „czytanie, ruch i posiłki: N dni”, po zastąpieniu pasek i seria jak na starym urządzeniu; stara kopia → „czytanie, ruch i posiłki bez zmian”.
- W36 Posiłki: stuknięcie w oś → „🍳 Zjadłem teraz” → wiersz z godziną, okno zostaje, na osi złota kreska i „🍳 HH:MM”. Stuknięcie w godzinę → kółko iOS → kręcenie nic nie przestawia, po zamknięciu kółka wpis przeskakuje na swoje miejsce; godzina z przyszłości → „Ta godzina jeszcze nie minęła”; „Wyzeruj” w kółku → wraca stara godzina. ✕ usuwa bez pytania, także zaraz po zmianie godziny.
  Kciuk trafia w oś, a „Bloki” pod nią dalej się rozwijają; kreska widoczna w słońcu na czerwonym, zielonym i kreskowanym. „Odpocz.” → „Posiłek” → 🍳 na osi; zmiana długości nic nie dodaje, drugie stuknięcie usuwa. VoiceOver: „Oś dnia …, posiłki 13:20”, potem „Posiłki dziś, przycisk”. Po starcie z ikony to samo.
- W29 Stare dane: telefon ze stanem sprzed 2.12.2026 → po aktualizacji sumy, paski i Tydzień jak przed; stara praca liczy się jako Głęboka.
