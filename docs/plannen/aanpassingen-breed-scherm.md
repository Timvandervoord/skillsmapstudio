# Aanpassingen na Tims eerste testronde

Gevraagd en gekozen door Tim op 2026-12-30.

## Besluiten

1. **Naam:** de app heet overal zichtbaar "SkillsMap Studio", met spatie. Technische namen blijven gelijk: de repository
   en het pakket `skillsmapstudio`, de extensie `.skillsmap.json`, `format` en de namen van opslag in de browser.
2. **Omschrijving onder de titel:** gebruikt de volle breedte van het werkblad.
3. **Specificatiepaneel:** alle leeruitkomsten beginnen ingeklapt, bij bewerken en bij lezen. Een nieuwe leeruitkomst
   begint open, met de focus in de titel. Opnieuw openen van een skill begint weer ingeklapt.
4. **Skillsprofiel:** elke skill begint ingeklapt (naam en niveau). Uitklappen toont de titels en niveaus van de
   leeruitkomsten; een titel uitklappen toont de R/V/K-regels.
5. **Gapanalyse:** werkt hetzelfde als 4. Dit vervangt het eerdere besluit dat ze uitgeklapt beginnen.
6. **Afdruk:** toont altijd alles, wat er op het scherm ook is ingeklapt.
7. **Indeling van beide schermen:** links de lijst (gapanalyse: gaptabel en ontbrekende leeruitkomsten), rechts het
   spinnenweb, dat bij scrollen in beeld blijft. Bij te weinig breedte staat alles onder elkaar.
8. **Skills:** de omschrijving staat in de lijst tussen naam en knoppen, op een smal scherm onder de naam.
9. **Skillsprofiel en Gapanalyse blijven allebei.** De introteksten leggen het verschil uit.
10. **Voorbeeld:** elke skill krijgt een omschrijving, afgeleid van de leeruitkomsten. De projectleider krijgt bij "Digitale
    ondersteuning LLO" huidig niveau 1, zodat alle skills zijn ingeschat (totale gap 11). De docent blijft gelijk.
11. **Handleiding:** beide talen door de skill `unslop`, zonder inhoud te verliezen, en bijgewerkt met het bovenstaande.

## Overwogen voor het spinnenweb naast de lijst

| Aanpak | Oordeel |
|---|---|
| Bestaande tekening verkleinen | Namen worden op een laptop kleiner dan 10 px |
| Tekening laten scrollen in haar kolom | Het web is dan nooit in één keer te zien |
| Compacte tekening op het scherm, bestaande voor afdruk, PNG en SVG | **Gekozen** |

## Uitwerking

- De volgorde in de pagina is lijst en dan spinnenweb, zodat focus en leesvolgorde kloppen met wat je ziet.
- De breedte van het werkblad beslist (container query), niet die van het venster: het paneel kan ernaast staan.
- Naast elkaar op 1280 px en breder zonder paneel. De namen in het web zijn dan op het scherm minstens 11 px. Past de
  gaptabel op 1280 px niet zonder horizontaal scrollen, dan mag alleen Gapanalyse pas vanaf ongeveer 1360 px naast elkaar.
- Compacte tekening: kleinere straal met verhoudingsgewijs bredere en grotere namen. Uitgangspunt: straal 190, reikwijdte
  van namen 1,85, lettergrootte 0,068, totale breedte ongeveer 750 px. De builder stelt dit bij op wat hij ziet.
- Keuzevelden staan op een breed scherm naast elkaar, zodat het web zo hoog mogelijk begint.
- Introteksten van een onderdeel krijgen ook de volle breedte. Invoervelden voor een korte naam blijven smal.

## Taken

1. `builder`: naam, omschrijving onder de titel, skillslijst, inklappen in het paneel, voorbeeldproject.
2. `builder`: indeling en inklappen van Skillsprofiel en Gapanalyse, compacte tekening, introteksten.
3. `docs-writer`: handleiding, README en CHANGELOG.
4. `reviewer` en `tester`, daarna herstel en `npm run verify`.

## Stand

Klaar op 2026-12-30: `npm run verify` slaagt in Chromium, Firefox en WebKit. Skillsprofiel staat vanaf ongeveer 1250 px naast
elkaar, Gapanalyse vanaf ongeveer 1320 px. Bewust blijven staan:

- "1 Basic knowledge" breekt in de Engelse gaptabel af op vensters tot ongeveer 1440 px.
- `ChartSkills.svelte`: verdwijnt het onderdeel binnen 2 frames na openklappen, dan komt er een fout in de console zonder gevolg.
- Een alles-uitklappen-knop en het onthouden van wat open stond, zijn niet gevraagd en niet gebouwd.
