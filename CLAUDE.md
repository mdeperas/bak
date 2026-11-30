# Bak

PWA na iPhone'a: dzienny „bak” 4,5 h czystej pracy (3 bloki × 90 min, każdy jako pasek w swoim kolorze), ręczne etapy „Praca 20/25/30”,
„Przerwa 5/10”, „Stop”, „Pauza”/„Wznów”, „+1,5 h (extra blok)” (rezerwa 90 min jako pomarańczowy pasek „extra”, „Cofnij extra blok”,
dopóki ostatni nie zaczął się zużywać), „Resetuj dzień” w nagłówku, ekran „Tydzień” z eksportem JSON. Wzór techniczny i wizualny: PWA minutnika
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

## Model

- Plan (3 bloki, 90 min, duża przerwa 20, praca 20/25/30, przerwy 5/10, dolewka 90) to stała `PLAN` w `src/bak.ts`; ekranu ustawień nie ma.
- `src/bak.ts`: czysta logika (stan, etapy, bak, bloki, komunikaty, tydzień, dekodowanie zapisu), czas w ms z zewnątrz. Test: `src/bak.test.ts`.
  - Bak schodzi tylko w pracy (także w nadwyżce po czasie etapu). Blok = 90 min pracy łącznie; „w toku” tylko w trakcie pracy,
    po Stop i w przerwie niepełny blok jest „zaczęty”. Odcinki krótsze niż 1 s nie trafiają do historii.
  - Duża przerwa: po odcinku pracy, który przekroczył granicę bloku, przerwa < 20 min do następnej pracy daje ostrzeżenie, nie blokuje.
  - Dzień = lokalna data startu etapu; etap trwający o północy kończy się o północy. „Resetuj dzień” (nagłówek ekranu głównego, z potwierdzeniem) czyści tylko dzisiaj.
  - Pauza (`wstrzymaj`/`wznow`): zamyka bieżący odcinek, etap zostaje z `pauzaOd`; odliczanie i bak stoją, po wznowieniu nowy odcinek,
    czas pauzy w `wstrzymane`, przedział w `dni[…].pauzy`. Pauza nie jest przerwą: odcinki pracy rozdzielone tylko pauzą liczą się jak
    jeden, a czas pauzy nie wlicza się do dużej przerwy. Stop albo nowy etap w pauzie kończy pauzowany etap.
- `src/sygnaly.ts`: ostrzeżenie 5 min przed końcem pracy (raz na etap, flaga `ostrzezony`; spóźnione o > 2 s = bez dźwięku, sam komunikat
  „Zostało 5 min” z `widokDnia`), tyknięcia 3-2-1 (między dwoma tikami, jak w minutniku), ostatnia minuta (bursztyn, puls).
- `src/paski.ts`: paski bloków (podpis „1”/„2”/„3”/„extra”, ile zostało, stan, etykieta dostępności); `src/wskaznik.ts`: ułamek pierścienia.
- Stan: `localStorage` `bak.stan` (`{ wersja: 1, dni, etap? }`, etap jako znacznik startu, opcjonalnie `pauzaOd`, `wstrzymane`, `ostrzezony`). Nieczytelny zapis jest odkładany pod
  `bak.stan.nieczytelny.<ms>`, nie kasowany. Klucz i ścieżka `/bak/` bez zmian, bo inaczej iPhone zgubi historię.
- Widok (`src/main.ts`) cienki: tik co 250 ms i przy powrocie do apki; sygnał raz na koniec etapu (flaga `zasygnalizowany` w stanie).
  Niski ekran (≤ 640 px): paski w trzech kolumnach, napisy mniejsze, bez podpowiedzi instalacji — mieści się 480 px bez przewijania.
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
- W2 Start z ikony: pełny ekran, ciemne tło pod paskiem stanu.
- W3 „Praca 20” → telefon odłożony → ekran nie gaśnie; po 20 min sygnał, licznik „+N min” na czerwono.
- W4 Blokada ekranu w trakcie etapu, powrót po czasie → licznik i bak zgodne z zegarem, jeden sygnał.
- W5 Tryb samolotowy, zamknięcie i start z ikony → apka działa, stan zostaje.
- W6 „Praca 20” → po 15 min krótki potrójny pisk (inny niż koniec etapu) i „Zostało 5 min”; w ostatnich 3 s trzy tyknięcia, potem sygnał końca.
- W7 „Pauza” → zamknięcie apki (przesunięcie w górę) → po kilku minutach start z ikony → wciąż „Pauza”, cyfry i bak bez zmian; „Wznów” liczy dalej.
