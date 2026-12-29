# Plan mijlpaal 2: bewaren en openen

Hoort bij [bouwplan.md](../bouwplan.md) en hoofdstuk 6 (Opbouw, Start) en 8 van [ontwerp.md](../ontwerp.md). Belangrijkste regel:
een gebruiker verliest nooit werk zonder waarschuwing. De taken gaan op volgorde; na elke taak volgt een beoordeling.

## Keuzes waar het ontwerp ruimte laat

**Opgeslagen in een bestand**
- "Niet opgeslagen" vergelijkt met de laatst opgeslagen of geopende versie. Ongedaan maken tot die versie telt weer als opgeslagen.
- Een nieuwe, ongewijzigde mapping telt niet als onopgeslagen werk. Een kopie wel.
- Bij een download kan de app niet zien of het bestand is bewaard. Hij telt als opgeslagen zodra de download is gestart.
- Een bestand dat via de bestandskiezer is geopend of opgeslagen, wordt bij Opslaan opnieuw beschreven. Na verversen vraagt
  de app opnieuw om een plek; de koppeling met het bestand wordt niet bewaard.
- Annuleren in de bestandskiezer is geen fout en verandert niets.
- Er loopt altijd maar één bestandsactie tegelijk. Lukt schrijven naar hetzelfde bestand niet, dan biedt de app een nieuwe plek aan.
- Een kopie heet "Kopie van …", in het Engels "Copy of …". Achteraan zou het woord bij een lange titel wegvallen.
- Kiest iemand in het opslaanvenster een bestaand bestand, dan maakt de browser dat meteen leeg. Mislukt het schrijven daarna,
  dan vraagt de app duidelijk om opnieuw op te slaan.

**Automatisch bewaren**
- Bewaard wordt de tekst van `serialiseSkillsMap`, met de vraag of die al in een bestand staat. Lezen gaat via `parseSkillsMap`.
- 500 ms na de laatste wijziging, en meteen als het tabblad naar de achtergrond gaat of de pagina sluit. Alleen `pagehide`
  is niet genoeg: WebKit verliest een wijziging op dat moment, maar bewaart die bij `beforeunload` wel.
- Is de opslag bij het starten geblokkeerd, dan werkt de app door met een blijvende melding en blijft automatisch bewaren uit
  tot de pagina opnieuw wordt geladen. Er kan namelijk nog een document staan, en dat mag niet worden overschreven.
- Is het bewaarde document onleesbaar, dan bewaart de gebruiker eerst de ruwe inhoud. Mislukt dat, dan kan hij doorgaan zonder
  automatisch bewaren; de ruwe inhoud blijft staan.
- De melding dat automatisch bewaren niet lukt, verdwijnt zodra bewaren weer lukt.
- Alleen het tabblad met het slot leest en schrijft de automatisch bewaarde mapping. Een tweede tabblad begint met het
  startvenster, meldt blijvend dat het niet automatisch bewaart, en neemt het slot later niet over.
- Zonder Web Locks of IndexedDB werkt de app door, met een blijvende melding.

**Openen en vervangen**
- Nieuw, Openen en Kopie maken vragen bij onopgeslagen werk: opslaan, niet opslaan of annuleren. Mislukt of annuleert het
  opslaan, dan blijft alles zoals het was.
- Geeft het openen een waarschuwing (nieuwere versie, onbekende velden), dan kiest de gebruiker eerst of hij doorgaat.
- De grootte van een bestand wordt gecontroleerd voordat het wordt gelezen. Geen geldige UTF-8 is een onleesbaar bestand.
- Is er tijdens het openen nog iets opgeslagen, dan opent het gekozen bestand als niet opgeslagen en zonder koppeling. Het kan
  namelijk een oude versie zijn van wat net is geschreven.
- De browser waarschuwt bij sluiten ook zolang er een bestand wordt geschreven of het opslaanvenster openstaat.
- Na een mislukte poging om op een nieuwe plek op te slaan telt het document als niet opgeslagen.

**Vensters en meldingen**
- Een vraag geeft altijd een antwoord. Escape betekent annuleren. De vraag over een onleesbaar document kent geen annuleren
  en is niet weg te klikken.
- Het menu blijft bruikbaar als een onderdeel van het werkblad niet kan worden getoond.

**Bewerken**
- Titel en omschrijving zijn op het werkblad te wijzigen. Typen in één veld is één stap, tot de focus het veld verlaat.
- Ongedaan maken herstelt het hele document. `state` zet `updatedAt` bij elke wijziging. Een ander document wist de geschiedenis.
- Sneltoetsen: Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z en Ctrl/Cmd+S, ook als de focus in een tekstveld staat.
- Vanaf 90% van 5 MB waarschuwt de app. Een wijziging die over de grens gaat, wordt geweigerd; verkleinen kan altijd.

**Nog uitgeschakeld:** Exporteren, Hulp, Voorbeeld en Handleiding.

## Taak A: bestanden en opslag (`core` en `platform`)

- `core`: kopie maken met nieuwe id's overal en kloppende verwijzingen; veilige bestandsnaam uit een titel; grootte meten.
- `platform`, achter interfaces: bestanden openen en opslaan met en zonder File System Access API, IndexedDB met `idb`,
  tabbladslot met Web Locks.

## Taak B: toestand (`state`)

- Document, geschiedenis, bewaarstatus, automatisch bewaren, groottebewaking en het opstarten. Zonder Svelte-componenten te
  testen met nagebootste `platform`-onderdelen.

## Taak C: schermen (`ui`)

- Startvenster, menu, Opslaan met status, Ongedaan maken en Opnieuw, titel en omschrijving, vensters voor onopgeslagen werk,
  waarschuwingen en fouten, blijvende meldingen, browserwaarschuwing bij sluiten.

## Bewijs per criterium

| Criterium | Bewijs |
|---|---|
| Titel wijzigen, opslaan, nieuw, openen | E2e, met beide opslagroutes; de bestandskiezer zelf is nagebootst |
| Wijzigen en verversen | E2e, ook direct na het typen |
| Kapot bestand laat het werk staan | E2e per soort fout, in nl en en |
| Tweede tabblad overschrijft niets | E2e met twee pagina's in dezelfde browser |
| Geblokkeerde IndexedDB | E2e met uitgeschakelde opslag, bij het starten en halverwege |
| Onleesbaar bewaard document | E2e: ruwe inhoud te bewaren, daarna pas opnieuw beginnen |
| Grens van 5 MB | Unittests in `state`, e2e voor de melding |
