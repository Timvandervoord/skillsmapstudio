# Plan mijlpaal 7: klaar voor publiek

Hoort bij [bouwplan.md](../bouwplan.md) en hoofdstuk 10 en 11 van [ontwerp.md](../ontwerp.md). De mijlpaal is verdeeld over
vier sessies. De keuzes uit de eerdere plannen gelden hier ook.

| Deel | Status |
|---|---|
| A. Voorbeeldproject | klaar op 2026-12-30 |
| B. Documentatie | klaar op 2026-12-30 |
| C. Docker en release | klaar op 2026-12-30; de workflows draaien pas echt na de eerste push |
| D. Eindcontrole en uitrol | automatische controles, publicatie en uitrol klaar; handwerk, groene tests op GitHub en de release staan open |

## Deel A: voorbeeldproject

### Niveaus van de leeruitkomsten

Akkoord van Tim op 2026-12-30. De hoogste gewenste waarde in de mapping is 4, dus niveau 5 komt niet voor.

| Thema | 1 | 2 | 3 | 4 | Zonder niveau |
|---|---|---|---|---|---|
| 1 Werken in LLO-ecosysteem | 1.2 | 1.1, 1.3 | 1.4 | | |
| 2 Vraagarticulatie | | 2.1 | 2.2, 2.3 | 2.4 | |
| 3 Waardepropositie samenstellen | | 3.2, 3.3 | 3.1 | 3.4 | |
| 4 Skills Intelligence | | 4.2 | 4.1 | 4.3 | |
| 5 Leeruitkomsten opstellen | | 5.1 | 5.2 | | 5.3 |
| 6 Toetsing en validatie | | 6.3 | 6.1 | 6.2 | |
| 7 Digitaal erkennen | 7.1 | 7.2 | 7.3 | | 7.4 |
| 8 Arrangeren LLO-trajecten | | 8.1 | 8.3 | 8.2 | |
| 9 Uitvoeren LLO-trajecten | | 9.1 | 9.2 | 9.3 | |
| 10 Volwassenendidactiek | | 10.1 | 10.3 | 10.2 | |
| 11 Loopbaanperspectief | | 11.1 | 11.2 | | |
| 12 Financiering LLO | | 12.1 | | | |
| 13 Digitale ondersteuning LLO | | 13.1 | | | 13.2 |

Aantallen: 2, 15, 12 en 7 met een niveau, 3 zonder; samen 39.

### Verzonnen huidige niveaus

Op volgorde van de thema's; `–` is nog niet ingeschat. De gewenste niveaus komen uit de bron.

| Rol | Soort | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Projectleider LLO | huidig (verzonnen) | 2 | 1 | 1 | 0 | 2 | 1 | 0 | 2 | 4 | 2 | 1 | 3 | – |
| Projectleider LLO | gewenst | 3 | 2 | 2 | 2 | 2 | 2 | 2 | 3 | 3 | 2 | 2 | 2 | 2 |
| Docent / Trainer | huidig (verzonnen) | 1 | 1 | 0 | 1 | 2 | 3 | – | 1 | 4 | 3 | 2 | 0 | 2 |
| Docent / Trainer | gewenst | 1 | 2 | 1 | 1 | 3 | 4 | 2 | 2 | 4 | 4 | 2 | 1 | 3 |

Met de hand nagerekend: totale gap 10 voor de projectleider en 8 voor de docent, elk met 1 skill niet ingeschat. De
projectleider heeft twee keer een overschot, bij 9 en 12.

### Keuzes

- Twee gewone bestanden, `nl` en `en`, die pas bij het openen door `parseSkillsMap` gaan. Ze zitten als tekst in de build,
  zodat er geen netwerkverzoek nodig is. Alleen `ui` kiest de taal; `state` krijgt de tekst mee.
- Het voorbeeld opent in de taal van de interface, met nieuwe id's, en telt als nieuw document zonder wijzigingen. Bij werk dat
  niet in een bestand staat, vraagt de app eerst of de gebruiker wil opslaan.
- De nummers van thema's en leeruitkomsten gaan niet mee in de namen.
- Automatisch bewaren onthoudt de status `new`, `saved` of `unsaved` in plaats van `inFile`. Zo telt een ongewijzigd voorbeeld na
  herladen nog als nieuw. Oude opslag wordt niet omgezet, omdat de app nog niet was gepubliceerd.
- Een ander onderdeel en een andere mapping beginnen bovenaan; zie hoofdstuk 6 van het ontwerp.
- Kleine herstellingen in de bron: dubbele spaties, "ontwikkel vragen", "Volwassenen Didactiek", en een losse titel die bij 7.3 is
  blijven staan. "Past toe" wordt werkwoord "Past" met vervoeging "toe". Verder blijft de tekst zoals hij is.

### Bewijs per criterium

| Criterium | Bewijs |
|---|---|
| Voorbeeld komt door `parseSkillsMap`, in nl en en | Unittest: beide zonder waarschuwing, met gelijke structuur en niveaus |
| Aantallen en gaps | Unittest: 13 skills, 7 rollen, 39 leeruitkomsten, 3 zonder niveau, gaps 10 en 8 |
| Openen via Start en menu | E2e in beide talen, ook met niet-opgeslagen werk en met alleen het toetsenbord |
| Geen LLO-termen elders | Controle met zoeken in `src/` |

### Voor de volgende delen

- **B:** de knoppen Handleiding (menu) en Hulp (eiland) zijn nog uitgeschakeld en horen bij de gebruikershandleiding.
- **B:** `src/i18n` noemt het voorbeeld niet; de teksten ervan staan alleen in `src/examples/`.
- **D:** `code-review` op `core`, `platform` en `state` staat nog open; die hoort bij het einde van de mijlpaal.
- **D:** het voorbeeld is alleen in Chromium bekeken. Neem het mee in Firefox, WebKit, Safari en met VoiceOver.
- **Voor Tim, geen fout:** rapporten en afbeeldingen melden niet dat de huidige niveaus verzonnen zijn; dat staat alleen in de
  omschrijving. De titel begint wel met "Voorbeeld:".

## Deel B: documentatie

### Keuzes

- De gebruikershandleiding zit in de app als twee gewone pagina's, `manual.nl.html` en `manual.en.html`, die Vite meebouwt. Zo
  werkt zij zonder netwerkverzoek, ook op een eigen server, hoort zij altijd bij de gebruikte versie en krijgt zij dezelfde CSP.
  Er is geen tweede versie in `docs/`; de README verwijst ernaar. Geen Markdown-bibliotheek en geen bouwstap erbij.
- **Handleiding** (menu) opent de pagina bovenaan, **Hulp** (eiland) bij het hoofdstuk van het geopende onderdeel. Beide zijn een
  link naar een nieuw tabblad, zodat het werk blijft staan. Ze volgen de taal van de interface en werken ook zonder mapping.
- De hoofdstukken hebben in beide talen dezelfde id's: `start`, `skills`, `mapping`, `profile`, `gaps`, `levels`, `saving`,
  `export` en `problems`. Vijf daarvan zijn de namen van de onderdelen in `src/state/section.ts`.
- De handleiding gebruikt verzonnen voorbeelden, geen LLO-termen, en precies de woorden van het scherm.

### Taken

1. `builder`: pagina's, opmaak, knoppen Handleiding en Hulp, en een unittest dat elk onderdeel in beide talen een hoofdstuk heeft.
2. `docs-writer`: inhoud van de handleiding, README en `README.nl.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md` en
   `docs/bestandsformaat.md`, met een voorbeeld dat een unittest door `parseSkillsMap` haalt.
3. `reviewer` en `tester`: inhoud tegen het scherm, axe, 360 px, toetsenbord en afdrukken van de handleiding.

## Deel C: Docker en release

- Dockerfile in twee stappen: bouwen met Node 24, leveren met Caddy als gewone gebruiker op poort 8080, met alleen-lezen
  bestandssysteem. Basisimages vast op versie en digest. `compose.yaml` als voorbeeld, met een verzonnen poort.
- De CSP staat op één plek. Een test bewaakt dat de header in de Caddyfile gelijk is aan de meta-tag, plus `frame-ancestors 'none'`.
- Bestanden in `assets/` mogen lang in de cache, de HTML niet; anders ziet een gebruiker na een uitrol een oude pagina.
- Releaseworkflow op een tag `v*`: verify, daarna een zip van de build met een checksum bij een release op GitHub.
- `docs/installatie.md` beschrijft Docker, een gewone webserver en teruggaan naar de vorige versie.

## Deel D: eindcontrole

- E2e in Chromium (root en submap), Firefox en WebKit (root), volledig parallel.
- `code-review` op `core`, `platform` en `state`, en een beveiligingscontrole van de code en alle commits.
- Beveiligingscontrole van de hele geschiedenis tot en met `03d4eba`: akkoord, en ook tot en met `02b85ae`. Tim heeft op 2026-12-30 bevestigd dat de naam
  Interactive Map Studio openbaar mag zijn.
- Push alleen `main`, niet `--all`. `.github/hooks/` hoort bij een hulpmiddel op Tims computer en komt niet in git.
- Alleen Tim kan: VoiceOver, echte Safari, echte apparaten, publiceren op GitHub en de uitrol.

### Bewijs per criterium

| Criterium | Stand |
|---|---|
| E2e in Chromium, Firefox en WebKit | Geslaagd op macOS en in een Linux-container. macOS: 514 + 514, 486 (28 overgeslagen) en 479 (35 overgeslagen) |
| axe zonder fouten, elk onderdeel, nl en en | Geslaagd, onderdeel van de e2e-tests, ook voor de handleiding |
| Geen verzoeken naar andere adressen | Geslaagd, e2e-test "full tour" |
| Headers precies één keer | Geslaagd op de container en achter Nginx en Apache als proef, en op 2026-12-30 op het echte webadres |
| Starten en uitrollen met alleen de README | Stappen uitgevoerd, behalve `git clone` van GitHub; niet door een buitenstaander geprobeerd |
| Publiceren na akkoord van Tim | Gedaan op 2026-12-31 |

Overgeslagen tests gebruiken iets wat daar niet kan: de File System Access API, PDF-pagina's en de tekstgrootte van WebKit. De grens van
100 ms geldt niet in WebKit op Linux, dat ook zonder app zo lang nodig heeft om te tekenen.

### Nog te doen, in deze volgorde

Stand op 2026-12-30: stap 0 en 5 zijn gedaan. Stap 3 ook, behalve de controle van Verify: die wachtte door een storing bij GitHub.
Tim vroeg om publicatie vóór stap 1. Maak de tag pas als Verify groen is.

Stand op 2026-12-31: Tim heeft de controles met de hand van stap 1 gedaan en besloten dat de scan van stap 2 niet nodig is.
Verify is groen en release `v1.0.0` staat op GitHub, met een zip die gelijk is aan de versie op het webadres. Alle stappen zijn gedaan.
Geen buitenstaander heeft geprobeerd om met alleen de README te starten en uit te rollen. Tim heeft de mijlpaal op 2026-12-31 zonder die proef afgerond.

Uitgerold met `scripts/deploy.sh`, zie [installatie.md](../installatie.md#truenas-met-een-testversie). Op het echte adres kloppen het
certificaat, het doorsturen naar HTTPS en de headers, en werken het voorbeeld, de gapanalyse en het spinnenweb. Lokaal slaagden op
dezelfde dag de projectcontroles en e2e in Chromium en WebKit; Firefox van Playwright startte toen niet op de Mac.

0. De huisstijl is op 2026-12-30 overgezet, zie [huisstijl.md](huisstijl.md). Voeg `feat/brand-style` samen met `main` als Tim akkoord is.
1. Tim: de controles met de hand uit `docs/bouwplan.md`, met VoiceOver, echte Safari en Firefox, en een iPad of iPhone. Neem ook mee:
   200% tekst in Safari, en de keuzelijsten op een aanraakscherm, want die zijn voor Safari aangepast.
2. Tim beslist of `claude-security` uit `docs/werkwijze-agents.md` nog nodig is. Die scan is niet gedraaid; `security-reviewer` heeft
   openen, bewaren en exporteren wel met kwaadaardige bestanden geprobeerd.
3. Na akkoord: repository aanmaken, alleen `main` pushen, en private vulnerability reporting, secret scanning, push protection en
   meldingen over kwetsbare pakketten aanzetten. Daarna kijken of Verify op GitHub groen is.
4. Datum van 1.0.0 in `CHANGELOG.md` zetten en de tag `v1.0.0` maken. Controleer de zip en het sha256-bestand van de release.
5. Uitrol met `engineering:deploy-checklist` en `CLAUDE.local.md`, en daarna de headers op het echte adres controleren.
