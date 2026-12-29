# Plan mijlpaal 6: skillsprofiel en rapporten

Hoort bij [bouwplan.md](../bouwplan.md) en hoofdstuk 5 (Skillsprofiel), 6 (Skillsprofiel, Gapanalyse), 7 en 9 van
[ontwerp.md](../ontwerp.md). De taken gaan op volgorde; na elke taak volgt een beoordeling. De keuzes uit de eerdere plannen
gelden hier ook.

## Besluiten van Tim (2026-12-29)

- Akkoord op het uiterlijk van de gapanalyse en het spinnenweb.
- Exporteren in het eiland opent een klein menu met alle uitvoer: skillsprofiel afdrukken, gaprapport afdrukken, en PNG en SVG
  van het spinnenweb. De knoppen op de schermen zelf blijven ook.
- De ontbrekende leeruitkomsten in de gapanalyse zijn per skill in te klappen en beginnen uitgeklapt. In de afdruk staat altijd alles.

## Keuzes waar het ontwerp ruimte laat

**Skillsprofiel op het scherm**
- Twee keuzelijsten: rol en soort. Zonder keuze: de eerste rol, gewenst. Een andere rol houdt de gekozen soort.
- De keuzes horen niet bij het document. Ze blijven staan zolang de pagina openstaat en beginnen opnieuw bij een ander document.
  Verdwijnt de gekozen rol, dan geldt weer de standaard. Dit is hetzelfde als bij de gapanalyse.
- Volgorde: keuzes, samenvatting met het aantal niet-ingeschatte skills, knop Afdrukken, spinnenweb, lijst met skills.
- Per skill: naam, niveau met nummer en naam, leeruitkomsten van laag naar hoog, en apart die zonder niveau. Een niet-ingeschatte
  skill staat er met "nog niet ingeschat". Een skill met een niveau maar zonder leeruitkomsten meldt dat.
- De naam van een skill opent de specificatie om te bewerken, zoals overal.
- Skills zijn hier in te klappen op dezelfde manier als in de gapanalyse, want deze lijst is minstens zo lang.

**Spinnenweb met één lijn**
- Gewenst krijgt het uiterlijk van "naar" en huidig dat van "van". De legenda toont alleen die ene lijn.
- Welke skills in de grafiek staan, geldt voor beide spinnenwebben samen.
- Bij het profiel zijn er geen knoppen voor PNG en SVG: hoofdstuk 6 noemt daar alleen Afdrukken.

**Afdrukken**
- Een rapport is een eigen component, los van het scherm. Het bestaat alleen rond het afdrukken, zodat een grote mapping niet
  dubbel in de pagina staat. Bij het afdrukken is alleen het rapport zichtbaar.
- Bij afdrukken met de browser ontstaat het rapport bij het event `beforeprint`. Via de knop en het menu ontstaat het vlak vóór
  `window.print()`: Chromium pauzeert de pagina daarna, en dan werkt Trusted Types niet meer, dat Svelte nodig heeft om
  nieuwe onderdelen te maken.
- Keert `window.print()` terug voordat de browser afdrukt, zoals Safari op een iPad doet, dan blijft het rapport klaarstaan tot de
  gebruiker weer iets in de app doet.
- Afdrukken met de browser (Ctrl+P of Cmd+P) geeft bij Skillsprofiel en Gapanalyse hetzelfde rapport als de knop. Op andere
  onderdelen geeft het de inhoud van het werkblad zonder eilanden, dock en meldingen.
- Is er niets te rapporteren, zoals zonder rollen of met twee gelijke kanten, dan zijn de knop en de menuregel niet beschikbaar
  en staat de reden erbij.
- Het gaprapport houdt de gekozen sortering en de keuze van skills in de grafiek aan. De tabel bevat altijd alle skills.
- Kan het spinnenweb niet, dan staat in het rapport waarom.
- De paginatitel is tijdens het afdrukken de naam van het rapport, omdat browsers die als bestandsnaam voorstellen.
- Een leeruitkomst breekt niet af, behalve als hij langer is dan een pagina. Dan herhaalt de kop van de tabel.
- Een kop staat nooit alleen onderaan een pagina.
- Een matrix met veel rollen past niet op papier als je het onderdeel Mapping met de browser afdrukt. Hoofdstuk 9 vraagt alleen om
  de twee rapporten.

**Menu Exporteren**
- Afdrukken en afbeeldingen gebruiken de keuzes van de schermen. Het menu toont welke rol en soort dat zijn.
- PNG en SVG zijn hetzelfde bestand als via de knoppen bij het spinnenweb, ook als dat scherm niet openstaat.
- Mislukt een afbeelding vanuit het menu, dan verschijnt er een melding die overal te zien is.

## Taak A: kern en toestand

- `core`: spinnenweb en indeling met één of twee kanten. Bij twee kanten verandert er niets aan de uitkomst.
- `state`: `ProfileChoices`; de keuze van skills in de grafiek los van `GapChoices`, gedeeld door beide schermen.

## Taak B: scherm Skillsprofiel en inklappen (`ui` en `i18n`)

## Taak C: rapporten, afdrukken en menu Exporteren (`platform`, `state`, `ui` en `i18n`)

## Bewijs per criterium

| Criterium | Bewijs |
|---|---|
| Alles uit hoofdstuk 9, in nl en en | E2e op de tekst van beide rapporten, in beide talen, met het voorbeeld uit het plan van mijlpaal 5 |
| PDF's van een kleine en een grote mapping | Playwright maakt PDF's van beide rapporten; elke pagina als afbeelding bekeken |
| Zonder niveau en niet ingeschat zichtbaar | E2e op scherm en rapport |
| Toegankelijkheid | axe in beide talen; alleen toetsenbord; schermafbeeldingen op 1440, 1024 en 390 px |
