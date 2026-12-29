# Plan mijlpaal 5: spinnenweb en gapanalyse

Hoort bij [bouwplan.md](../bouwplan.md) en hoofdstuk 5 (Gapanalyse), 6 (Gapanalyse) en 7 van [ontwerp.md](../ontwerp.md).
De taken gaan op volgorde; na elke taak volgt een beoordeling. De keuzes uit de eerdere plannen gelden hier ook.

## Besluit van Tim (2026-12-29)

- Een skill opent vanuit de gapanalyse meteen om te bewerken, net als vanuit de skillslijst en de matrix.

## Keuzes waar het ontwerp ruimte laat

**Van en naar**
- Vier keuzelijsten: rol en soort (huidig of gewenst) voor van en voor naar. Zonder keuze: de eerste rol, van huidig naar gewenst.
- Kiest de gebruiker een andere rol, dan gelden weer de standaardsoorten uit hoofdstuk 5 (`chooseSides`). Daarna is de soort om te zetten.
- Zijn beide kanten gelijk, dan legt het scherm dat uit en toont het geen uitkomst.
- De keuzes, de sortering en de weggelaten skills horen niet bij het document. Ze blijven staan zolang de pagina openstaat en
  beginnen opnieuw bij een ander document. Verdwijnt een gekozen rol, dan geldt weer de standaard.

**Uitkomst**
- Volgorde: totalen, spinnenweb, tabel, ontbrekende leeruitkomsten.
- De tabel toont per skill beide niveaus met nummer en naam, de gap en de status in woorden. Niet ingeschat toont geen 0.
- De kolommen zijn Skill, Gap, Van, Naar en Status, zodat de gap ook op een telefoon meteen in beeld is.
- Rollen met dezelfde naam krijgen hier een nummer, omdat ze in de keuzelijst anders niet uit elkaar te houden zijn.
- Is geen enkele skill aan beide kanten ingeschat, dan is de totale gap "nog niet bekend" in plaats van 0.
- Een regel met zes gevulde kolommen kan in het paneel een lang woord afbreken. Dat is geaccepteerd: de volledige zin staat eronder.
- Sorteren op gap gaat van groot naar klein; bij gelijke gap blijft de volgorde van de skills. Niet ingeschat staat onderaan.
- Ontbrekende leeruitkomsten staan alleen bij skills met een gap. Heeft zo'n skill geen ontbrekende leeruitkomsten, dan staat dat er.
- Zonder skills, rollen of inschattingen legt het onderdeel uit wat er nog nodig is.

**Spinnenweb**
- De ringen zijn veelhoeken, zoals in het voorbeeld uit de training. Per niveau één tint; nummers en namen staan in de legenda.
- De nummers staan ook bij de ringen, op een plek waar ze geen inschatting afdekken. Is die er niet, dan vervalt dat nummer daar.
- Onder de stippellijn ligt een witte rand, zodat samenvallende lijnen ook in zwart-wit als twee lijnen te zien zijn.
- Een woord dat niet op een regel past, breekt af met een koppelteken. Dat volgt geen spellingsregels.
- Wat op het scherm staat, is wat de export bevat: één SVG met titel, legenda, witte achtergrond en een systeemlettertype.
  Op een smal scherm scrolt hij in een eigen vak, zodat de tekst leesbaar blijft.
- Tot en met 24 assen staan de namen horizontaal, over maximaal 3 regels. Daarboven staan ze op één regel in de richting van de as.
- Skills weglaten gaat met selectievakjes in een uitklapbaar deel. Daar staan ook knoppen voor alles en niets. De tabel en de totalen veranderen daar niet door.
- Een as waarvan één of beide kanten ontbreken, krijgt de tekst "nog niet ingeschat". De tabel laat zien welke kant het is.

**Export**
- PNG en SVG zijn altijd een download, ook als de browser bestanden kan overschrijven: een afbeelding is geen werkbestand.
- De bestandsnaam komt van de titel van de mapping. Mislukt een export, dan staat dat bij de knoppen en verandert er verder niets.
- Afdrukken komt in mijlpaal 6. De knop Exporteren in het eiland blijft tot dan uit.

## Taak A: kern en toestand

- `core`: `sortSkillGaps`; meetkunde van het spinnenweb (assen, ringen, punten, lijnstukken, plaats en uitlijning van namen);
  tekst verdelen over regels met een meegegeven meetfunctie; opschonen van tekens die in XML niet mogen; bestandsnaam voor afbeeldingen.
- `state`: gekozen kanten, sortering en weggelaten skills, met standaard en herstel.
- Tests: hoeken, stralen, onderbroken lijnen, 3 en 24 assen, 2 en 11 niveaus.

## Taak B: scherm met keuzes, tabel en leeruitkomsten (`ui` en `i18n`)

## Taak C: spinnenweb en export (`ui`, `platform` en `i18n`)

- Tinten voor elk aantal niveaus, met een test op minimaal 3:1 contrast voor beide lijnen.
- SVG via de DOM, zonder klassen, stijlattributen of verwijzingen naar buiten. PNG van minimaal 2.000 px breed.

## Voorbeeld om met de hand na te rekenen

Zes niveaus, 0 tot en met 5. De cijfers achter een skill zijn de niveaus van de leeruitkomsten; `–` is zonder niveau.

| Skill | Leeruitkomsten | Planner huidig | Planner gewenst | Begeleider gewenst |
|---|---|---|---|---|
| Klachten afhandelen | 2, 3, 4, 5, – | 2 | 4 | 5 |
| Plannen | 4 | 3 | 3 | 4 |
| Overleggen | 3 | 4 | 2 | 4 |
| Rapporteren | 1 | niet ingeschat | 3 | niet ingeschat |
| Inkopen | 1 | 0 | 1 | 0 |
| Voorraad beheren | geen | 0 | 0 | 2 |

| Uitkomst | Planner huidig → gewenst | Planner huidig → Begeleider gewenst |
|---|---|---|
| Klachten afhandelen | gap 2, ontbreekt: 3 en 4 | gap 3, ontbreekt: 3, 4 en 5 |
| Plannen | behaald | gap 1, ontbreekt: 4 |
| Overleggen | hoger dan nodig | behaald |
| Rapporteren | niet ingeschat | niet ingeschat |
| Inkopen | gap 1, ontbreekt: 1 | behaald |
| Voorraad beheren | behaald | gap 2, geen leeruitkomsten |
| Totaal | gap 3, 1 niet ingeschat | gap 6, 1 niet ingeschat |

Bij Klachten afhandelen staat in beide gevallen ook de leeruitkomst zonder niveau. Op de as van Rapporteren is de lijn van
Planner huidig onderbroken.

## Bewijs per criterium

| Criterium | Bewijs |
|---|---|
| Meetkunde | Unittests in `core` |
| Beide situaties | E2e: zelfde rol nu en straks, en huidige rol naar nieuwe rol |
| Tabel, spinnenweb en leeruitkomsten kloppen onderling | E2e met het voorbeeld hierboven; punten in de SVG tegen de formule |
| Zwart-wit | Schermafbeelding in grijstinten, met de hand bekeken |
| PNG en SVG los van de app | E2e: bestanden opnieuw openen op een lege pagina, afmetingen controleren en beelden vergelijken; zelf bekijken |
| Nl en en, toegankelijkheid | axe in beide talen; alleen toetsenbord; schermafbeeldingen op 1440, 1024 en 390 px |
