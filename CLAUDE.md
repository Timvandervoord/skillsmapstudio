# SkillsMap Studio

Publieke open source webtool om voor elk vakgebied skillsmappings te maken en skillsgaps te tonen in een
spinnenweb. Draait volledig in de browser: geen server, geen accounts. De app staat op
`skillsmap.mindtheskillsgap.eu`. De tool is, net als MetroMap Studio, een tool van Mind the Skills Gap.

**Status: versie 1.0.0 is uitgebracht op 2026-12-31 en staat online. Mijlpaal 0 tot en met 8 zijn klaar; 8 is nog niet uitgebracht. Volgende: mijlpaal 9 in `docs/bouwplan.md`.**

- Wat en waarom, met alle regels: `docs/ontwerp.md`
- Uiterlijk: `docs/vormgeving.md`
- Volgorde en criteria: `docs/bouwplan.md`
- Samenwerken met agents: `docs/werkwijze-agents.md`

## Beginnen

1. Pak in `docs/bouwplan.md` de eerste mijlpaal die niet is afgevinkt en volg de werkwijze bovenaan.
2. Lees de hoofdstukken van `docs/ontwerp.md` die je taak raakt. De rekenregels en het gegevensmodel staan er ook in.
3. Jij bent de coördinator. Bouw met de agents uit `.claude/agents/`, zoals beschreven in `docs/werkwijze-agents.md`.
   Daar staat ook welke skills je wanneer gebruikt. Tim heeft hier uitdrukkelijk om gevraagd. Ben je zelf zo'n agent, volg dan alleen je opdracht.
4. Spreken documenten elkaar tegen of ontbreekt er iets dat de uitkomst verandert: vraag het Tim. Kleine keuzes
   maak je zelf en noem je in je verslag.

## Vastgestelde keuzes

Wijk hier niet van af zonder overleg met Tim.

1. Statische site met Svelte 5 en TypeScript. Licentie: AGPL-3.0-or-later (tot 2026-12-30 MIT).
2. Gegevens blijven in de browser. Bewaren en heropenen gaat via een bestand op de computer van de gebruiker.
   Een serverversie kan later komen; bouw er nu niets voor behalve de scheiding tussen `core` en `platform`.
3. De tool is generiek. Geen LLO-termen in code, standaardwaarden of vertalingen; alleen in het losse voorbeeldproject.
4. Niveaus zijn standaard 0 tot 5 en per mapping volledig aanpasbaar. Ga nergens uit van zes niveaus.
5. Skills hebben een beschrijving en leeruitkomsten in ULO-format (R/V/K). Een niveau per leeruitkomst is optioneel.
6. Uitvoer: skillsprofiel, gaprapport en spinnenweb. Geen Excel-import of -export in versie 1.
7. De naam is SkillsMap Studio en het uiterlijk volgt de huisstijl van Mind the Skills Gap. Neem geen code over uit MetroMap Studio (GPLv3).
8. Een koppeling met MetroMap Studio komt misschien later. Bouw er nu niets voor.
9. De repository is publiek: `github.com/Timvandervoord/skillsmapstudio`.

## Techniek

Node.js 24, Svelte 5, Vite 8, TypeScript **6.0**, Zod 4, idb 8, Vitest 5, Playwright met axe, ESLint 10, Prettier 3.

- Houd TypeScript op `~6.0`: `typescript-eslint` 8.77 ondersteunt nog geen 7. Controleer dit bij een update.
- Runtime-afhankelijkheden zijn alleen `svelte`, `zod`, `idb` en het lettertype `@fontsource/familjen-grotesk`. Overleg voor je er een toevoegt.
- Versies zijn gecontroleerd op 2026-12-28. Raadpleeg de actuele documentatie van Svelte 5 en Vite 8.

## Commando's

Na `npm ci` eenmalig `npx playwright install chromium firefox webkit`, anders faalt `test:e2e`. Delen van de e2e-tests draaien
tegelijk met `--project` en per proces een eigen `E2E_PORT`, minstens 2 uit elkaar.

```bash
npm run dev         # lokaal ontwikkelen
npm run build       # naar dist/
npm run preview     # de build bekijken
npm run typecheck   # tsc en svelte-check, waarschuwingen zijn fouten
npm run lint        # ESLint, ook voor .svelte
npm run format      # Prettier
npm run format:check # alleen controleren
npm run test:unit   # Vitest
npm run test:e2e    # Playwright tegen de build, in Chromium, Firefox en WebKit
npm run check:public # geen vertrouwelijke bestanden of adressen in git
npm run check       # check:public, formaatcontrole, typecheck, lint, unit, build
npm run verify      # check en e2e; op GitHub draait e2e per Playwright-project in een eigen job
```

## Indeling

```
src/core/       pure TypeScript: model, schema, rekenregels, meetkunde, migraties
src/platform/   bestanden, IndexedDB, tabbladslot, export, afdrukken
src/state/      document, geschiedenis, bewaarstatus, keuzes per scherm, rapporten
src/ui/         Svelte-componenten
src/i18n/       nl.ts, en.ts
src/examples/   voorbeeldmapping in nl en en, alleen gebruikt door ui; de enige plek met LLO-termen
tests/e2e/      Playwright; unittests staan naast de code als *.test.ts
manual.*.html   gebruikershandleiding in nl en en, gewone pagina's in de build
docs/           ontwerp, bouwplan, installatie, bestandsformaat
Dockerfile      image met Caddy (Caddyfile, compose.yaml), gecontroleerd door scripts/check-image.sh
context/        voorbeeldmateriaal, komt nooit in git
```

Afhankelijkheden lopen één kant op: `ui → state → platform → core`. Een laag mag alles rechts ervan gebruiken.
Alleen `ui` gebruikt `i18n`.

## Harde regels

**Gegevens**
- Niet ingeschat is iets anders dan niveau 0. Vul nooit stil een waarde in.
- Rang is de positie in `levels`. Sla rang of andere afgeleide gegevens nooit op.
- Wijzig het document alleen via de functies in `core`. Ze zijn puur en geven een nieuw document terug.
- Verandert het bestandsformaat, dan horen daar een versieverhoging, een migratie en een testbestand bij.
  Oude testbestanden blijven bestaan.
- Een mislukte actie mag het geopende werk nooit beschadigen of vervangen.

**Beveiliging en privacy**
- Elk bestand gaat door `parseSkillsMap`, ook wat uit IndexedDB komt.
- Verboden: `{@html}`, `innerHTML`, `eval`, inline scripts, `style`-attributen en versoepeling van de CSP.
- Geen netwerkverzoeken, tracking, externe lettertypen of CDN.
- Log nooit inhoud van een mapping.

**Publieke repository**
- Alles wat je commit wordt openbaar en blijft vindbaar, ook na verwijderen. Bij twijfel: niet committen, eerst vragen.
- Geen e-mailadressen, interne paden, hostnamen of geheimen. Commits gebruiken
  `5305979+Timvandervoord@users.noreply.github.com`; stel dat alleen in deze repository in.
- Gegevens over Tims server staan in `CLAUDE.local.md`. Dat bestand komt nooit in git; neem er niets uit over.
- Is er toch iets vertrouwelijks gecommit, stop dan, push niet en meld het Tim.

**Voorbeeldmateriaal**
- `context/` bevat materiaal van Tim en van derden. Neem er niets uit over in code, tests, voorbeelden of
  documentatie zonder toestemming van Tim. De namen en omschrijvingen van de standaardniveaus in
  `docs/ontwerp.md` mogen openbaar zijn, en ook de LLO-mapping en de leeruitkomsten als voorbeeldproject,
  zoals beschreven in hoofdstuk 10 van het ontwerp. De rest van `context/`, zoals de presentatie, niet.
- Tests en overige voorbeelden gebruiken verzonnen rollen. Gebruik nooit namen van echte mensen.

## Codeconventies

- Code, commentaar, commits en README in het Engels. Overleg en interne documentatie in het Nederlands.
  Schermteksten staan alleen in `src/i18n/`.
- TypeScript strict, met `noUncheckedIndexedAccess` en `exactOptionalPropertyTypes`. Geen `any`, geen `!`, en geen
  `as` om een typefout te omzeilen.
- Svelte 5 met runes (`$state`, `$derived`, `$props`). Geen oude stores of `export let`. Gebruik `$effect` alleen
  voor koppelingen met de browser, niet om waarden af te leiden.
- Componenten bevatten weergave; reken- en beslislogica staat in `core` of `state` en is los te testen.
- Verwachte fouten zijn een resultaat (`{ ok: false, error }`) met een foutcode die de interface vertaalt.
  Exceptions zijn voor programmeerfouten.
- Bestanden `kebab-case.ts`, componenten `PascalCase.svelte`, functies als werkwoord, geen afkortingen.
- Geëxporteerde functies in `core` en `platform` krijgen TSDoc. Commentaar legt uit waarom, niet wat.
- Geen code voor later en geen abstractie met één gebruiker, behalve de interfaces rond `platform`.
- Conventional Commits, kleine commits per onderwerp.

## Testen

- Test-eerst voor `core`, `platform` en `state`. Een bugfix begint met een falende test.
- E2e-tests zoeken elementen op rol en label, niet op CSS-klasse. Geen vaste wachttijden.
- Beoordeel spinnenweb, exports en PDF's ook met je eigen ogen.
- Zeg alleen dat iets werkt als je het hebt gedraaid. Meld wat je niet hebt kunnen controleren.

## Klaar betekent

- Per taak: `npm run check` slaagt, en ook de e2e-tests die de wijziging raakt.
- Per mijlpaal en vóór een push: `npm run verify` slaagt.
- nl en en zijn compleet, het werkt met alleen het toetsenbord en axe meldt geen fouten.
- Documentatie en dit bestand kloppen met de code.
- Pushen, publiceren, uitrollen of een repository aanmaken doe je alleen als Tim daarom vraagt.
