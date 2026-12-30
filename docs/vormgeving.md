# Vormgeving SkillsMap Studio

SkillsMap Studio volgt de huisstijl van Mind the Skills Gap: nachtblauw, oranje en lichtblauw, ronde uiteinden en veel
wit. Het verloop van de overstap staat in [plannen/huisstijl.md](plannen/huisstijl.md).

De indeling lijkt op die van MetroMap Studio. Neem daar geen code uit over; dat is een vaste keuze, en die code valt onder een andere licentie (GPLv3).

## Kleur

Elke kleur heeft een betekenis. Zet er altijd een woord of getal bij.

| Naam | Waarde | Betekenis |
|---|---|---|
| Papier | `#ffffff` | Werkblad, eilanden, velden |
| Platform | `#f1f5f9` | Achtergrond van de pagina, tabelrijen, rustige vlakken, hover |
| Inkt (nachtblauw) | `#102a4f` | Alle tekst, pictogrammen en de belangrijkste knop. Ook: wat er al is |
| Inkt gedempt | `#4f627d` | Bijschriften |
| Werk (oranje) | `#ff6a13` | Wat het werk vraagt, en dus nog te leren is. Ook een knop bij hover |
| Wij (lichtblauw) | `#a8d5f2` | Gekozen, gelukt of meer dan nodig |
| Spoor | `#dbe4ed` | Dunne scheidingslijnen |
| Rand van velden | `#66798f` | Velden en keuzes in rust |
| Fout | `#b3261e` | Fouten, altijd met tekst |
| Focus | `#1c68cf` | Dichte rand van 3 px op 3 px afstand; op nachtblauw lichtblauw |

- Tekst op oranje en lichtblauw is nachtblauw, nooit wit.
- Oranje haalt op wit maar 2,87:1. Als het betekenis draagt zonder tekst, krijgt het een nachtblauwe rand.
- Er is alleen een licht thema.

## Letter en vorm

| Onderdeel | Waarde |
|---|---|
| Lettertype | Familjen Grotesk 400, 500 en 700, meegeleverd via `@fontsource/familjen-grotesk` |
| Gewicht | 700 voor koppen, namen, veldnamen en knoppen; 500 voor kolomkoppen en foutteksten; verder 400 |
| Kleinste tekst | 16 px |
| Koppen | dicht op elkaar: letterafstand -0,03em voor titels, -0,02em voor kleinere koppen |
| Ronding | alles van een regel volledig rond, velden en meldingen van meer regels 28 px, grote vlakken 40 px |
| Smal scherm | werkblad en paneel 28 px, zodat de ronding geen ruimte voor inhoud kost |
| Schaduw, vervaging, verloop | geen. Wat bovenop iets anders ligt, krijgt een rand in nachtblauw |
| Pictogrammen | Bootstrap Icons, alleen de gebruikte, als Svelte-component met de paden erin (MIT, vermelden) |

De waarden staan als CSS-variabelen op één plek. Componenten gebruiken alleen die variabelen. Er is geen CSS-framework;
dat houdt de app klein en de regels voor beveiliging eenvoudig.

## Maten

Het design system heeft velden van 56 px en tekst van 18 px. Dat is te groot voor een matrix met veel skills. Daarom:

| Onderdeel | Breed scherm (vanaf 768 px) | Smal scherm of aanraakscherm |
|---|---|---|
| Knop en veld | 44 px hoog | 44 px |
| Cel en rij in de matrix | 36 px hoog | 44 px |
| Pictogram in eiland en dock | 20 px | 20 px |
| Naam van de app | 20 px | niet zichtbaar |
| Titel op het werkblad | 40 px, zodat er meer rijen in beeld passen | 28 px |
| Tekst in de app | 16 px | 16 px |
| Tekst in de handleiding | 18 px | 18 px |
| Ruimte rond eilanden en werkblad | 24 px opzij, 16 px boven en onder | 8 px |

Het werkblad gebruikt de volle breedte van het venster, ook de omschrijving onder de titel en de korte uitleg bij een
onderdeel. Bij Skillsprofiel en Gapanalyse staat links de lijst en rechts het spinnenweb, dat bij scrollen in beeld blijft.
Is het werkblad daarvoor te smal, bijvoorbeeld door het paneel, dan staat alles onder elkaar.

Tekst, pictogrammen en knoppen op een breed scherm staan in `rem`, zodat ze meegroeien met de tekstgrootte van de
gebruiker. De 44 px op een aanraakscherm, de marges en de rondingen staan vast in px.

## Merk

- **Merkbalk:** bovenaan de app en de handleiding een smalle nachtblauwe pil met het beeldmerk en "van **Mind the Skills
  Gap**". Hij scrolt mee, zodat hij geen werkruimte kost. Hij wordt niet afgedrukt.
- **Beeldmerk:** twee lijnen met een gat ertussen, die samen verdergaan. Teken het niet na, draai het niet en verander de
  verhouding niet. Kleiner dan 24 px gebruik je de versie zonder stations; dat is ook de favicon.
- Het logo en de naam Mind the Skills Gap vallen niet onder de licentie van de app. Dat staat in de README.

## Opbouw

```
( ◈ van Mind the Skills Gap                                                   )
┌ ☰ SkillsMap Studio ┐                       ┌ ↶ ↷ │ opslaan  export  hulp ┐
└────────────────────┘                        └─────────────────────────────┘
  ┌───────────────────────────────────────────┐ ┌─ paneel ──────────────────┐
  │ Titel van de mapping                      │ │ Specificatie van de skill │
  │ Omschrijving                              │ │                           │
  │ inhoud van het gekozen onderdeel          │ │                           │
  └───────────────────────────────────────────┘ └───────────────────────────┘
       ( Skills │ Mapping │ Skillsprofiel │ Gapanalyse │ Niveaus )
```

- **Eiland links:** hamburgermenu en naam. In het menu: Nieuw, Openen, Kopie maken, Voorbeeld, Handleiding,
  Broncode, taal als knoppen NL en EN, en het versienummer.
- **Eiland rechts:** Ongedaan maken, Opnieuw, Opslaan met de status "niet opgeslagen in bestand", Exporteren, Hulp.
- **Werkblad:** wit vlak met ronding op de lichte achtergrond, zonder raster omdat er tabellen en tekst op staan. Titel groot en vet, omschrijving eronder gedempt.
- **Dock onderin:** de vijf onderdelen, elk met pictogram én tekst. Het actieve onderdeel heeft een lichtblauw vlak. Inhoud
  krijgt genoeg ruimte onderaan, zodat het dock nooit iets afdekt, ook niet het element met focus.
- **Paneel rechts:** de skill-specificatie, 640 px breed. Vanaf 1280 px staat het naast het werkblad. Daaronder ligt het
  eroverheen en is het werkblad niet bereikbaar met toetsenbord of schermlezer; eilanden en dock blijven bruikbaar.
  Vanaf 640 px begint het onder de meldingen, zodat die leesbaar blijven.
  Onder 640 px vult het de onderkant van het scherm, boven het dock.
- **Startvenster:** gecentreerd venster met beeldmerk, korte uitleg, een nachtblauwe knop Nieuwe mapping en witte knoppen
  voor Bestand openen en Voorbeeld bekijken.
- **Smal scherm:** het dock toont alleen pictogrammen met een toegankelijke naam. Aanraakvlakken zijn minimaal 44 px.

## Spinnenweb

- Gewenst of "naar": oranje, doorgetrokken lijn van 5 px met aan weerszijden een nachtblauwe rand van 1 px, rond en open
  bolletje met dezelfde rand.
- Huidig of "van": nachtblauw, stippellijn van 2 px, ruitje, bovenop getekend en iets kleiner. Onder de stippellijn ligt
  een witte rand van 3 px. Vallen de lijnen samen, dan blijft oranje aan weerszijden zichtbaar en zijn het ook in
  zwart-wit twee lijnen.
- Ringen: oplopende, zeer lichte tinten lichtblauw, voor elk aantal niveaus berekend. De nachtblauwe lijn en rand
  houden minimaal 3:1 contrast met elke ring en met oranje.
- Niveaunummers staan bij hun ring, op een plek waar ze geen inschatting (lijn of markering) afdekken. Is die plek er
  niet, dan vervalt het nummer bij de ring. In de legenda staan altijd alle nummers, met naam en tint.
- Exports gebruiken Arial, omdat een afbeelding geen lettertype van de app kan laden.

- Op het scherm staat een compacte tekening, met kleinere straal en verhoudingsgewijs grotere namen. Afdruk, PNG en SVG
  gebruiken de ruime tekening.
- Op een breed maar laag venster (lager dan 880 px) is de cirkel nog kleiner, met even grote namen, zolang er niet meer dan 16
  skills in het web staan. De kolom met het web heeft geen eigen scrollvak: is zij te hoog, dan blijft haar onderkant in beeld.

## Mapping en gapanalyse

De cellen in de mapping lopen naar rang van platform naar lichtblauw, met altijd nummer en naam in nachtblauw. "Nog niet
ingeschat" is wit met een streepje en een gestippelde rand. Past een naam niet in de cel, dan wordt hij afgekapt; de
tooltip toont hem helemaal.

In de gaptabel is elke rij een pil. De status is een label: oranje voor "Nog niet behaald", nachtblauw voor "Behaald",
lichtblauw voor "Hoger dan nodig" en alleen een gestippelde rand voor "Niet ingeschat".
