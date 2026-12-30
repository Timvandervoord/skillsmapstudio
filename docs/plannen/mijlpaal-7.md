# Plan mijlpaal 7: klaar voor publiek

Hoort bij [bouwplan.md](../bouwplan.md) en hoofdstuk 10 en 11 van [ontwerp.md](../ontwerp.md). De mijlpaal is verdeeld over
vier sessies. De keuzes uit de eerdere plannen gelden hier ook.

| Deel | Status |
|---|---|
| A. Voorbeeldproject | klaar op 2026-12-30 |
| B. Documentatie | volgende stap |
| C. Docker en release | nog niet begonnen |
| D. Eindcontrole en uitrol | nog niet begonnen; Tim heeft de poort bevestigd, die staat alleen in `CLAUDE.local.md` |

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
