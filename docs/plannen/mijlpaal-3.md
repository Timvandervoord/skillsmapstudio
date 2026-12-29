# Plan mijlpaal 3: skills en leeruitkomsten

Hoort bij [bouwplan.md](../bouwplan.md) en hoofdstuk 5 (Zin uit een regel) en 6 (Skills) van [ontwerp.md](../ontwerp.md).
De taken gaan op volgorde; na elke taak volgt een beoordeling.

## Keuzes waar het ontwerp ruimte laat

**Namen**
- Een verplichte naam zonder zichtbare tekens is leeg, overal: in de schermen en bij het openen van een bestand. Er zijn nog
  geen bestanden van gebruikers, dus dit vraagt geen nieuwe versie van het bestandsformaat.
- Dezelfde skillnaam mag vaker voorkomen.
- Wie een naam leegmaakt om een andere te typen, wordt niet tegengehouden. Het document houdt zolang de laatste geldige
  naam, het veld legt uit dat een naam nodig is. Bij het verlaten van een leeg veld komt de naam van vóór het bewerken terug.

**Bewerken**
- Elke wijziging gaat meteen naar het document, zoals bij titel en omschrijving. Er is geen aparte knop om de specificatie
  op te slaan. Bewerken wisselt met Klaar. Typen in één veld is één stap.
- Staat de tekst van een veld nog niet in het document, dan herstelt Ongedaan maken alleen dat veld en niet een eerdere stap.
  Dat geldt voor de sneltoets en de knop.
- Wie een naam letter voor letter wist en dan herlaadt of opslaat zonder het veld te verlaten, houdt de laatste letter over als
  naam. Dat is geaccepteerd: het moment is kort en de naam is zo weer te wijzigen.
- Escape in een veld sluit het en bewaart wat er is getypt. Terugdraaien gaat met Ongedaan maken.
- Een geweigerde wijziging geeft bij het veld of de knop een eigen uitleg per foutcode en per soort onderdeel.
  Er is geen restgeval dat een verkeerde reden kan noemen: een nieuwe foutcode zonder tekst is een typefout.
- Is een lijst vol, dan blijft de knop bereikbaar en legt hij uit waarom toevoegen niet kan.

**Skillslijst**
- Toevoegen gaat met een naamveld en een knop; Enter werkt ook. De focus blijft in het veld, zodat je er meer achter elkaar
  kunt invoeren. De nieuwe skill komt onderaan.
- Een naam die nog niet is toegevoegd, blijft niet bewaard bij het wisselen van onderdeel.
- Per skill: de naam als knop die de specificatie opent, en knoppen voor hernoemen, omhoog, omlaag en verwijderen, elk met
  de naam van de skill in de toegankelijke naam. Na verplaatsen blijft de focus op dezelfde skill; de nieuwe plek wordt voorgelezen.
- Na verwijderen gaat de focus naar de volgende skill, anders de vorige, anders het naamveld.

**Verwijderen**
- Een skill vraagt om bevestiging als er een omschrijving, leeruitkomsten of inschattingen meegaan, en noemt de aantallen.
- Een leeruitkomst vraagt om bevestiging als er regels met tekst meegaan. Een regel verwijderen vraagt niets.
- Loopt er nog een andere actie, zoals opslaan, dan legt de app uit dat verwijderen zo weer kan.
- De vraag vermeldt dat Ongedaan maken alles terugzet.

**Specificatie**
- Het paneel opent om te bewerken (besluit van Tim, 2026-12-29). Een andere skill kiezen toont die in hetzelfde paneel, weer om
  te bewerken. Klaar toont de specificatie om te lezen.
- Verdwijnt een skill door ongedaan maken terwijl de focus in die rij of in het paneel staat, dan gaat de focus naar dezelfde
  plek als na verwijderen.
- Escape en Sluiten sluiten het paneel; de focus gaat terug naar de skill in de lijst. Verdwijnt de skill, ook door ongedaan
  maken, of gaat er een ander document open, dan sluit het paneel.
- Vanaf 1280 px staat het paneel naast het werkblad. Daaronder ligt het eroverheen; het werkblad is dan niet bereikbaar met
  toetsenbord of schermlezer, zodat de focus nooit achter het paneel verdwijnt. Eilanden en dock blijven bruikbaar.
  Een keuze in het dock sluit het paneel dan, ook als je het onderdeel kiest dat al openstaat.
- Op een heel laag of smal scherm, of met sterk vergrote tekst, scrolt het paneel mee met de pagina.
- Leeruitkomsten zijn in- en uit te klappen en staan in hun eigen volgorde. Een nieuwe leeruitkomst komt onderaan, opengeklapt,
  met de focus in de titel. Zonder titel toont de app "Leeruitkomst zonder titel".
- Een nieuwe regel krijgt het type van de regel erboven; de eerste is R. De focus gaat naar het eerste veld van de regel.
- Vervoeging en regeleisen zijn per leeruitkomst te tonen. Staat daar iets in, dan zijn ze bij openen al zichtbaar.
- Lezen toont alleen kolommen waarin iets staat. De zin staat bij elke regel, bij lezen en bij bewerken.
- Het laagste niveau is geen keuze. Staat een leeruitkomst er toch op, dan is het zichtbaar als huidige waarde, met een waarschuwing.
- Leeruitkomsten en regels zijn in versie 1 niet te verplaatsen; het ontwerp noemt dat alleen voor skills.

## Taak A: kern en toestand (`core` en `state`)

- `schema.ts`: `blank-name` met `hasVisibleText`.
- `skill-operations.ts`: tellen wat er meegaat bij het verwijderen van een skill en van een leeruitkomst; de bestaande
  controle op het laagste niveau bruikbaar maken voor de keuzelijst en de waarschuwing.
- `state`: vragen voor het verwijderen van een skill en een leeruitkomst via `Conversation`, en welke skill in het paneel openstaat.

## Taak B: skillslijst (`ui` en `i18n`)

- Lijst, toevoegen, hernoemen, verplaatsen, verwijderen, bevestiging, uitleg per foutcode.

## Taak C: specificatie (`ui` en `i18n`)

- Paneel met lezen en bewerken in ULO-format, leeruitkomsten, regels, niveau en voorbeeldzin.

## Bewijs per criterium

| Criterium | Bewijs |
|---|---|
| Skill met leeruitkomst en R-, V- en K-regel, sluiten en heropenen | E2e: paneel sluiten en openen, pagina verversen, en via een bestand |
| Alleen het toetsenbord | E2e zonder muis: toevoegen, hernoemen, verplaatsen, specificatie invullen, sluiten, verwijderen |
| HTML verschijnt letterlijk | E2e met de tekst in elk veld, in lijst, paneel (lezen en bewerken), vensters en meldingen |
| Ongedaan maken herstelt een skill | Unittest in `state`; e2e met een bestand dat ook inschattingen heeft |
| Uitleg per foutcode | Unittest per code; e2e voor lege naam, te lange tekst en volle lijst |
| Nl en en, toegankelijkheid | axe op lijst, lezen, bewerken en bevestiging, in beide talen; schermafbeeldingen op 1440, 1024 en 390 px |
