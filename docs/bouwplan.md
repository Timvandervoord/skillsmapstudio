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

## Na release 1.0.0

Gevraagd door Tim en besproken op 2026-12-31. **[T]** = door Tim gekozen, **[V]** = voorstel, nog te bevestigen bij de start van de
mijlpaal. Begin hier pas aan als 1.0.0 uit is [T]. Bouw ze één voor één, in deze volgorde [V]: Excel gebruikt de kleuren uit mijlpaal 9.
Werk bij elke mijlpaal eerst het ontwerp bij. Daar en in de vastgestelde keuzes van CLAUDE.md staan Excel-export en een afbeelding in
het spinnenweb nog als "niet in versie 1".

## [ ] Mijlpaal 8: niveaus standaard alleen lezen

Doel: mappings blijven beter uitwisselbaar als de schaal niet ongemerkt verandert.

- Het onderdeel Niveaus opent alleen-lezen. Onderaan staat een knop Bewerken voor wie de schaal echt wil aanpassen [T].
- Het is een drempel, geen beveiliging: er komen geen accounts, beheerder of wachtwoord [T].
- Bij de knop staat kort waarom aanpassen het vergelijken met andere mappings lastiger maakt. Klaar sluit de bewerkstand [V].
- De bewerkstand wordt niet bewaard: na een ander onderdeel, een andere mapping of verversen is het weer alleen-lezen [V].
- Het bestandsformaat verandert niet.

**Klaar als:**
- E2e: zonder Bewerken is er geen veld of knop om een niveau te wijzigen; na Bewerken werkt alles uit mijlpaal 4.
- De knop en de terugkeer van de focus na Klaar werken met alleen het toetsenbord.
- De handleiding beschrijft de nieuwe stap, in nl en en.

## [ ] Mijlpaal 9: kleur per niveau

- Elk niveau heeft een kleur, zichtbaar in de ringen en legenda van het spinnenweb, de cellen van de mapping, en het skillsprofiel en
  gaprapport, ook in de afdruk [T]. De Excel-export volgt in mijlpaal 10.
- Begin met een voorlopig eigen palet. Het definitieve palet volgt in de loop van 2027 en vervangt het dan [T].
- De gebruiker kan de kleur per niveau wijzigen in de bewerkstand van mijlpaal 8 [T], en terugzetten naar de standaardkleur [V].
- Alleen een afwijkende kleur komt in het bestand. Zo krijgen bestaande mappings het definitieve palet vanzelf [V].
- Het palet staat op één plek in de code en werkt voor 2 tot en met 11 niveaus, met berekende tussenkleuren [V].
- Nieuwe minor van het bestandsformaat, met migratie, testbestand en `docs/bestandsformaat.md`.
- Nummer en naam van het niveau blijven altijd staan; kleur is nooit de enige drager van betekenis.

**Klaar als:**
- Tekst heeft minimaal 4,5:1 contrast op elke kleur die een gebruiker kan kiezen, en de lijnen en markeringen van huidig en gewenst minimaal 3:1.
- In zwart-wit zijn beide lijnen nog te onderscheiden.
- Een ongeldige kleur in een bestand wordt geweigerd met uitleg.
- Een bestand uit 1.0 opent zonder verlies en krijgt de standaardkleuren.
- Tim geeft akkoord op het voorlopige palet.

## [ ] Mijlpaal 10: export naar Excel

- Exporteren krijgt de keuze Excel, een `.xlsx` met twee bladen [T]:
  - **Matrix:** nummer en skill als rijen, rollen als kolommen, met per rol huidig en gewenst als niveaunummer.
  - **Niveaus:** nummer, naam, kenmerken van de taak en typering van de persoon.
- De cellen in de matrix krijgen de kleur van het niveau [T].
- Niet ingeschat is een lege cel, nooit 0. Kolomkoppen volgen de taal van de interface, en de volgorde per rol is die van de matrix in de app [V].
- Alleen export, geen import. Leeruitkomsten en gaps gaan niet mee [V].
- Te beslissen met Tim bij de start: zelf een kleine xlsx-schrijver maken, of een bibliotheek toevoegen. Voorstel is zelf maken, omdat
  het bestand eenvoudig is en er dan geen runtime-afhankelijkheid bijkomt.

**Klaar als:**
- Het bestand opent zonder herstelmelding in Excel, LibreOffice en Numbers. Wat niet te controleren is, wordt gemeld.
- Tekst die met `=`, `+`, `-` of `@` begint, staat er letterlijk en wordt geen formule.
- Een schaal met 2 en een met 11 niveaus, en een mapping van 200 skills en 100 rollen, komen volledig in het bestand.
- Er staat geen xlsx-bestand in git; tests maken het zelf.

## [ ] Mijlpaal 11: afbeelding van de rol in het spinnenweb

- De gebruiker kiest per rol een eigen afbeelding, bijvoorbeeld van de beroepsbeoefenaar, en kan die vervangen of verwijderen [T].
- De afbeelding staat rond uitgesneden in het midden, binnen de ring van niveau 0. Die ring wordt daarvoor groter [T].
  Zonder afbeelding blijft het spinnenweb zoals het is [V].
- Skillsprofiel toont de afbeelding van de gekozen rol. Bij twee rollen toont Gapanalyse die van de rol waar je naartoe gaat;
  heeft die er geen, dan blijft het midden leeg [T].
- De afbeelding gaat mee in de afdruk en in PNG en SVG [V].
- PNG, JPEG en WebP zijn toegestaan, SVG niet. De app verkleint de afbeelding en codeert haar opnieuw, zodat verborgen gegevens zoals een
  locatie verdwijnen [V].
- De afbeelding staat in het mappingbestand. Kies de maximale grootte zo dat ook 100 rollen met afbeelding binnen de 5 MB passen [V].
- Bij het kiezen staat het advies om een illustratie te gebruiken en geen foto van een herkenbaar persoon zonder toestemming [V].
- Nieuwe minor van het bestandsformaat, met migratie, testbestand en `docs/bestandsformaat.md`. Laat `security-reviewer` meekijken.

**Klaar als:**
- E2e: afbeelding kiezen, opslaan, heropenen, en zij staat in beide spinnenwebben. Ongedaan maken werkt ook hier.
- Een kapot, te groot of niet toegestaan bestand geeft een begrijpelijke melding en laat het werk heel.
- Een mappingbestand met een ongeldige afbeelding of een verwijzing naar een extern adres wordt geweigerd; er gaat geen netwerkverzoek uit.
- Lijnen en markeringen op niveau 0 blijven leesbaar naast de afbeelding, met 2 en met 11 niveaus.
- PNG en SVG tonen de afbeelding ook los van de app. Bekijk ze zelf.
