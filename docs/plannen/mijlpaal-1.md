# Plan mijlpaal 1: kern

Hoort bij [bouwplan.md](../bouwplan.md) en hoofdstuk 3, 4, 5 en 8 (Openen) van [ontwerp.md](../ontwerp.md). Alles staat in
`src/core/` en ontstaat test-eerst. Er verandert niets op het scherm. De taken gaan op volgorde; na elke taak volgt een beoordeling.

## Keuzes waar het ontwerp ruimte laat

**Algemeen**
- Bewerkingen zijn puur: `(map, invoer) → resultaat`. Nieuwe id's en tijden komen als invoer mee; `core` leest zelf geen klok.
  Het bijwerken van `updatedAt` is van `state` (mijlpaal 2).
- Kan een gebruiker een fout veroorzaken, dan is het een resultaat met een foutcode: grens bereikt, lege naam, tekst te lang.
  Een id dat niet bestaat is een programmeerfout en geeft een exception.
- `core` bevat geen schermteksten. De teksten van de standaardniveaus staan in `src/i18n/` en gaan als invoer mee bij het aanmaken.

**Gegevens**
- De naam van een skill, rol en niveau is verplicht: minstens één teken dat geen witruimte is. De titel van de mapping mag leeg
  zijn; de interface toont dan "Naamloze mapping". Alle andere tekst is optioneel.
- Lengtes tellen zoals `maxlength` in de browser telt (UTF-16). 5 MB is 5 × 1024 × 1024 bytes in UTF-8.
- Id's zijn uniek over het hele document, dus ook tussen bijvoorbeeld een skill en een niveau.

**Openen**
- Een fout heeft een code en een plek (pad in het document), nooit de inhoud zelf. De interface maakt er later een zin van.
- Onbekende velden vallen weg, ook bij dezelfde versie. Het resultaat bevat dan een waarschuwing, zodat niets stil verdwijnt.
  Bij een nieuwere minor is er altijd een waarschuwing.
- Een bestand dat na opslaan groter dan 5 MB zou zijn, wordt geweigerd als te groot, ook als het zelf kleiner is.
- Een oudere versie zonder bekende omzetting wordt geweigerd.
- Zod mag geen code genereren (`jitless`): de CSP verbiedt dat en de browser zou het als fout melden.

**Rekenen**
- Ontbrekende leeruitkomsten staan op rang, van laag naar hoog, en binnen een rang in de volgorde van het document.
- Een leeruitkomst op het laagste niveau is niet te kiezen (foutcode), maar mag bestaan na verplaatsen of verwijderen van
  een niveau en bij openen. In een profiel telt hij dan gewoon mee.

## Taak A: model en bestand

- Typen, grenzen op één plek, Zod-schema, controle van verwijzingen en dubbele id's.
- `createSkillsMap`, `getRank`, standaardniveaus in nl en en.
- `parseSkillsMap` en `serialiseSkillsMap`, met een klein raamwerk voor migraties dat met een verzonnen migratie is getest.
- Een vast testbestand van versie 1.0 dat altijd blijft bestaan.
- Testdekking van `src/core` in `test:unit`, met 95% van de regels en takken als ondergrens.

## Taak B: bewerkingen

- Mapping: titel en omschrijving.
- Skills: toevoegen, wijzigen, verplaatsen, verwijderen (met leeruitkomsten en inschattingen).
- Leeruitkomsten en regels: toevoegen, wijzigen, verwijderen.
- Rollen: toevoegen, wijzigen, verwijderen. Inschatting: zetten en wissen.
- Niveaus: toevoegen op elke plek, wijzigen, verplaatsen, verwijderen met vervanging, en vooraf tellen hoeveel inschattingen en
  leeruitkomsten geraakt worden.

## Taak C: rekenregels

- `analyseGap`, met de standaardkeuze van beide kanten; `buildProfile`; `formatRow`.

## Bewijs per criterium

| Criterium | Bewijs |
|---|---|
| Elke rij uit hoofdstuk 5 is een test | Tests met dezelfde waarden als de tabellen |
| Opslaan en openen geeft hetzelfde document | Test met een document dat alle velden gebruikt, ook lege en ontbrekende |
| Foute bestanden | Een test per geval uit het bouwplan, plus eigen proeven van de beveiligingscontroleur |
| Niveau verwijderen met vervanging raakt alles | Test met huidig, gewenst en leeruitkomsten in meerdere rollen en skills |
| Dekking minimaal 95% | Drempel in de testconfiguratie, dus onderdeel van `verify` |
