# Bouwplan SkillsMap Studio

Hoort bij [ontwerp.md](ontwerp.md) en [vormgeving.md](vormgeving.md). Werk de mijlpalen op volgorde af. Elke mijlpaal levert iets werkends op.

## Werkwijze per mijlpaal

1. Lees de genoemde hoofdstukken van het ontwerp.
2. Schrijf een korte takenlijst in `docs/plannen/mijlpaal-N.md`: bestanden, interfaces, tests.
3. Laat bouwen, beoordelen, testen en documenteren volgens [werkwijze-agents.md](werkwijze-agents.md).
   Alles in `core`, `platform` en `state` ontstaat test-eerst.
4. Draai zelf `npm run verify` en controleer elk criterium op bewijs uit de testronde.
5. Werk CLAUDE.md bij (status, commando's, indeling) en vink de mijlpaal hier af.
6. Laat het resultaat aan Tim zien voordat je aan de volgende mijlpaal begint.

Een mijlpaal is pas klaar als alle criteria aantoonbaar kloppen. Lukt er een niet, meld dat dan.

## [x] Mijlpaal 0: fundament

Ontwerp: 10. Vormgeving: Basis en Opbouw.

- `git init`, `.gitignore` met in elk geval `context/`, `node_modules/`, `dist/`, `.env*`, `.DS_Store`, `~$*`,
  `.claude/settings.local.json`, `CLAUDE.local.md` en testresultaten.
- Stel alleen in deze repository `user.email` in op `5305979+Timvandervoord@users.noreply.github.com`, vóór de eerste commit.
  Dit adres staat op de lijst toegestane adressen van `check:public`.
- Script `check:public`, onderdeel van `verify`: faalt als git iets volgt uit `context/`, `CLAUDE.local.md`, een Office-, pdf-, database-,
  sleutel- of `.env`-bestand, of een e-mailadres dat niet in een korte lijst toegestane adressen staat.
- Vóór de eerste commit: `git status` nalopen.
- Vite, Svelte 5, TypeScript strict, ESLint, Prettier, Vitest, Playwright met axe.
- Mappen uit het ontwerp, met ESLint-regels voor de richting van afhankelijkheden.
- Lege app met eilanden, werkblad, dock, taalkeuze nl/en en de CSP in de build, met de variabelen uit vormgeving.md.
- GitHub Actions: `npm ci`, `npm run verify`, `npm audit --omit=dev`. Acties vastgezet op commit-hash, minimale rechten.
- `LICENSE` (op naam van Tim van der Voord; eerst MIT, sinds 2026-12-30 AGPL-3.0-or-later), basis-README.

**Klaar als:**
- `npm run verify` slaagt op een schone checkout.
- Een import van Svelte in `core` laat de lint falen.
- `check:public` faalt aantoonbaar op een proefbestand in `context/` dat met `git add -f` is toegevoegd. Haal het daarna uit de index.
- Naast een schermafbeelding van MetroMap Studio is de verwantschap duidelijk. Tim geeft akkoord op uiterlijk en logo.
- De gebouwde app draait zonder CSP-fouten in de console, ook vanuit een submap.

## [x] Mijlpaal 1: kern

Ontwerp: 3, 4, 5, 8 (Openen).

- Model, Zod-schema, grenzen, controle van verwijzingen, standaardniveaus.
- Bewerkingen voor skills, leeruitkomsten, regels, rollen, inschattingen en niveaus.
- `buildProfile`, `analyseGap`, `formatRow`.
- `parseSkillsMap` en `serialiseSkillsMap`, met een raamwerk voor migraties.

**Klaar als:**
- Elke rij uit de tabellen van hoofdstuk 5 is een test.
- Opslaan en weer openen geeft exact hetzelfde document.
- Tests dekken: kapotte JSON, te groot, verkeerd formaat, dubbele id's, ontbrekende verwijzing, `__proto__` als
  sleutel, nieuwere minor, nieuwere major.
- Een niveau verwijderen met vervanging raakt alle inschattingen (huidig en gewenst) en leeruitkomsten.
- Testdekking van `core` is minimaal 95% van de regels en takken.

## [x] Mijlpaal 2: bewaren en openen

Ontwerp: 6 (Opbouw, Start), 8.

- Bestanden, automatisch bewaren, tabbladslot, ongedaan maken, bewaarstatus.
- Startscherm, Nieuw, Openen, Opslaan, Kopie maken (nieuwe id's, titel met "kopie").

**Klaar als:**
- E2e: titel wijzigen, opslaan, nieuwe mapping, bestand openen, titel is terug.
- E2e: wijzigen, pagina verversen, werk staat er nog.
- E2e: een kapot bestand openen laat het huidige werk staan en toont een begrijpelijke melding.
- Beide opslagroutes zijn getest: met en zonder File System Access API.
- Een tweede tabblad overschrijft niets.
- Met geblokkeerde IndexedDB blijft de app bruikbaar en waarschuwt hij.
- Nadert een mapping 5 MB, dan waarschuwt de app. Een wijziging die eroverheen gaat, wordt geweigerd met uitleg, zodat elk
  opgeslagen bestand weer te openen is.

## [x] Mijlpaal 3: skills en leeruitkomsten

Ontwerp: 5 (Zin uit een regel), 6 (Skills).

- Skillslijst en specificatie met lezen en bewerken in ULO-format.
- In `core`: tellen wat er meegaat bij het verwijderen van een skill, en of een niveau het laagste is (voor keuzelijst en waarschuwing).
- Een verplichte naam van alleen onzichtbare tekens is ongeldig, ook in een bestand.
- Toon per foutcode een eigen uitleg.

**Klaar als:**
- E2e: skill maken, leeruitkomst met een R-, V- en K-regel invullen, sluiten, heropenen, alles staat er.
- Alles werkt met alleen het toetsenbord.
- Tekst als `<img src=x onerror=alert(1)>` verschijnt overal letterlijk.
- Ongedaan maken herstelt een verwijderde skill met leeruitkomsten en inschattingen.

## [x] Mijlpaal 4: niveaus, rollen en mapping

Ontwerp: 4 (Niveaus wijzigen), 6 (Mapping, Niveaus).

- In `core`: tellen hoeveel inschattingen er meegaan bij het verwijderen van een rol.
- Tussen 640 en 1280 px bedekt het specificatiepaneel een deel van een blijvende melding, zoals over automatisch bewaren.
  Zorg dat die leesbaar blijft.
- Uitleg bij het toevoegen van een niveau onder bestaande niveaus, omdat alle rangen dan opschuiven, en vooraf melden hoeveel
  leeruitkomsten door verplaatsen of verwijderen op het laagste niveau komen. Akkoord van Tim op 2026-12-29.

**Klaar als:**
- E2e: niveau hernoemen, toevoegen, verplaatsen en een gebruikt niveau verwijderen met vervanging.
- Een schaal met 2 en een schaal met 11 niveaus werken allebei.
- "Nog niet ingeschat" is zichtbaar anders dan niveau 0.
- 50 skills en 30 rollen: een wijziging is binnen 100 ms zichtbaar.

## [x] Mijlpaal 5: spinnenweb en gapanalyse

Ontwerp: 5 (Gapanalyse), 6 (Gapanalyse), 7. Vormgeving: Spinnenweb.

- In `core`: sorteren van de gaptabel. Niet-ingeschatte skills staan bij sorteren op gap onderaan, niet tussen de skills met gap 0.
- Een skill opent vanuit de gapanalyse meteen om te bewerken. Besluit van Tim op 2026-12-29.
- Tests met een grote matrix wachten eerst tot die er staat, zoals `openMapping` in `tests/e2e/mapping.spec.ts`. Anders loopt
  Playwright seconden vast op de namen van duizenden keuzelijsten. De app zelf heeft dat niet.

**Klaar als:**
- De meetkunde is getest: hoeken, stralen, onderbroken lijnen, 3 en 24 assen, 2 en 11 niveaus.
- E2e voor beide situaties: zelfde rol nu en straks, en huidige rol naar nieuwe rol.
- Tabel, spinnenweb en ontbrekende leeruitkomsten kloppen onderling voor een vast voorbeeld dat je met de hand narekent.
- In zwart-wit zijn beide lijnen nog te onderscheiden.
- PNG en SVG openen los van de app en zien er gelijk uit. Bekijk ze zelf.

## [x] Mijlpaal 6: skillsprofiel en rapporten

Ontwerp: 5 (Skillsprofiel), 6 (Skillsprofiel), 9.

- Besluiten van Tim op 2026-12-29: het uiterlijk van mijlpaal 5 is akkoord, Exporteren wordt een menu met alle uitvoer, en de
  ontbrekende leeruitkomsten zijn per skill in te klappen en beginnen uitgeklapt.
- De tabel van de gapanalyse heeft geen kop die blijft staan. In de afdruk moeten tabelkoppen wel per pagina herhalen.

**Klaar als:**
- Profiel en gaprapport bevatten alles uit hoofdstuk 9, in nl en en.
- Playwright maakt PDF's in Chromium van een kleine en een grote mapping. Bekijk elke pagina: niets afgekapt, tabelkoppen herhalen.
- Leeruitkomsten zonder niveau en niet-ingeschatte skills zijn zichtbaar en niet stil weggelaten.

## [ ] Mijlpaal 7: klaar voor publiek

Ontwerp: 10 en 11. Leg eerst de open vragen uit hoofdstuk 11 aan Tim voor.

- LLO-voorbeeldproject in nl en en, volgens hoofdstuk 10 (Voorbeeldproject).
- README in het Engels met Nederlandse versie, `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`,
  `docs/bestandsformaat.md`, `docs/installatie.md`, gebruikershandleiding.
- Dockerfile met Caddy: draait niet als root, headers uit het ontwerp, healthcheck. Voorbeeld van een compose-bestand
  zonder interne paden.
- Uitrol op Tims server achter de bestaande proxy, met de gegevens uit `CLAUDE.local.md`.
- Private vulnerability reporting aan op GitHub; `SECURITY.md` verwijst daarnaar.
- Releaseworkflow die een zip van de build maakt.
- Beveiligingscontrole tegen hoofdstuk 10 en handmatige toegankelijkheidscontrole met VoiceOver.
- Controle in echte Safari en Firefox: bewaren vlak voor sluiten, en terugkeren met de terugknop (tabbladslot).
- Controle met de hand, omdat een browser zonder venster dit niet laat zien, in elke browser:
  - Escape in een open keuzelijst sluit alleen die lijst: bij Niveau in het paneel, en in het venster dat om een vervangend niveau vraagt.
  - Terugkomen uit een ander programma laat de matrix niet verspringen.
  - Velden die niet meegroeien, zijn groter te slepen en hun tekst is leesbaar.
  - PNG en SVG van het spinnenweb downloaden, en beide openen in een tekstverwerker en een presentatieprogramma.
  - Afdrukken met het echte afdrukvenster in Chrome, Safari en Firefox: beide rapporten via de knop, via Exporteren vanaf een ander
    onderdeel, en met Ctrl+P of Cmd+P. Ook op een iPad of iPhone, want daar gaat de app verder voordat het afdrukken begint; dat is
    alleen met een nagebootste browser getest. Let ook op de voorgestelde bestandsnaam.
  - Een inschatting wissen met alleen het toetsenbord, en de matrix en het paneel op een echt aanraakscherm.

**Klaar als:**
- E2e slaagt in Chromium, Firefox en WebKit.
- axe meldt geen fouten op elk onderdeel, in beide talen.
- Tijdens een volledige e2e-reis gaan er geen verzoeken naar andere adressen dan de app zelf.
- Op het echte webadres komen de CSP en andere headers precies één keer en ongewijzigd aan.
- Iemand zonder voorkennis kan met alleen de README lokaal starten en uitrollen.
- Publiceren, pushen en uitrollen gebeurt pas na akkoord van Tim.
