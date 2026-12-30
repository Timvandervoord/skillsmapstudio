# Overstap op de huisstijl van Mind the Skills Gap

Tim heeft dit op 2026-12-30 gekozen, vóór zijn eigen testronde en vóór de eerste push. De bron is het design system
"Mind the Skills Gap" van Tim. De waarden voor deze app staan in [vormgeving.md](../vormgeving.md).

## Waarom en wat

De app hoort bij het merk Mind the Skills Gap en moet er ook zo uitzien. Kleur, lettertype, vormen, logo en favicon
gaan over. De indeling, de werking, het bestandsformaat en de bestaande schermteksten blijven gelijk.

De naam blijft **SkillsMapStudio**, met een merkbalk "van Mind the Skills Gap" erboven. (Later op 2026-12-30 veranderde
Tim de naam in SkillsMap Studio, zie [aanpassingen-breed-scherm.md](aanpassingen-breed-scherm.md).)

## Overwogen

| Aanpak | Oordeel |
|---|---|
| Alles letterlijk overnemen, ook 56 px hoge velden en tekst van 18 px | De matrix wordt te groot om te overzien |
| Alles overnemen, met compacte maten voor schermen met veel gegevens | **Gekozen** |
| Alleen merkbalk en logo toevoegen | Door Tim afgewezen: de app moet volledig overgaan |

## Buiten deze taak

Een donkere stand, nieuwe schermteksten (behalve de merkbalk), beelden voor sociale media en wijzigingen aan de indeling.

## Taken

1. Variabelen, lettertype met licentie, gedeelde stijlen, logo, favicon en merkbalk.
2. Onderdelen: dock, eilanden, velden, matrix, gaptabel, meldingen, vensters, handleiding.
3. Spinnenweb: kleuren, rand om de oranje lijn, tinten van de ringen.
4. Tests aanpassen en alle schermen bekijken, op breed en smal scherm, op papier en als afbeelding.
5. README, CHANGELOG, `ontwerp.md` en `CLAUDE.md` bijwerken.

## Klaar als

- `npm run verify` slaagt en axe geen fouten meldt.
- Nergens nog Barlow of het oude blauw en paars staat.
- Beide lijnen in het spinnenweb ook in zwart-wit te onderscheiden zijn.
- Op een breed scherm van 1280 bij 800 px de matrix ongeveer evenveel rijen toont als voorheen.
