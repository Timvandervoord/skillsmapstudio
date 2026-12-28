# Vormgeving SkillsMapStudio

SkillsMapStudio hoort zichtbaar bij dezelfde toolset als MetroMap Studio (<https://metromap.studio>).
Wie de ene tool kent, herkent de andere meteen: zelfde opbouw, lettertype, kleuren en vormen.

Bouw de stijl na met onderstaande waarden. Neem geen code over uit MetroMap Studio: die valt onder GPLv3 en dit
project onder MIT.

## Basis

| Onderdeel | Waarde |
|---|---|
| Lettertype | Barlow 400, 500, 600 en 700, meegeleverd via `@fontsource/barlow` |
| Accent | `#0d6efd`, bij hover `#0a58ca`, ingedrukt `#084298` |
| Accent op lichte tint | tekst en pictogram `#0a58ca` op `#e7f1ff` |
| Tekst | `#212529`, pictogrammen en bijschriften `#495057` |
| Achtergrond van de pagina | `#f8f9fa` met raster van 40 px in `#e9ecef` |
| Vlakken | wit; eilanden `rgba(255, 255, 255, 0.9)` met vervaging van 10 px |
| Scheidingslijn | `#e5e7eb` |
| Rand van invoervelden | `#868e96` |
| Hover op knoppen | `#f1f3f5` |
| Fout | `#b42318` |
| Rondingen | knop 8 px, eiland en menu 12 px, paneel 16 px, startvenster 20 px, dock volledig rond |
| Schaduw | eiland `0 2px 10px rgb(0 0 0 / 5%)`, paneel `0 4px 20px rgb(0 0 0 / 8%)`, dock `0 8px 24px rgb(0 0 0 / 12%)` |
| Pictogrammen | Bootstrap Icons, alleen de gebruikte, als Svelte-component met de paden erin (MIT, vermelden) |

Afwijkingen van MetroMap Studio, vanwege WCAG AA: bijschriften zijn `#495057` in plaats van `#6c757d`, blauw op
lichtblauw is `#0a58ca` in plaats van `#0d6efd`, en invoervelden hebben een donkerdere rand.

De waarden staan als CSS-variabelen op één plek. Componenten gebruiken alleen die variabelen. Er is geen
Bootstrap-CSS; dat houdt de app klein en de regels voor beveiliging eenvoudig. Alleen een licht thema.

## Opbouw

```
┌ ☰ ◈ SkillsMapStudio ┐                       ┌ ↶ ↷ │ opslaan  export  hulp ┐
└─────────────────────┘                       └─────────────────────────────┘
  ┌───────────────────────────────────────────┐ ┌─ paneel ──────────────────┐
  │ Titel van de mapping                      │ │ Specificatie van de skill │
  │ Omschrijving                              │ │                           │
  │ inhoud van het gekozen onderdeel          │ │                           │
  └───────────────────────────────────────────┘ └───────────────────────────┘
       ( Skills │ Mapping │ Skillsprofiel │ Gapanalyse │ Niveaus )
```

- **Eiland links:** hamburgermenu, logo en naam. In het menu: Nieuw, Openen, Kopie maken, Voorbeeld, Handleiding,
  Broncode, taal als knoppen NL en EN, en het versienummer.
- **Eiland rechts:** Ongedaan maken, Opnieuw, Opslaan met de status "niet opgeslagen in bestand", Exporteren, Hulp.
- **Werkblad:** wit vlak met ronding en schaduw op de achtergrond met raster. Titel groot en vet, omschrijving eronder in grijs,
  zoals titel en ondertitel op een metrokaart.
- **Dock onderin:** de vijf onderdelen, elk met pictogram én tekst. Het actieve onderdeel heeft een lichtblauw vlak. Inhoud
  krijgt genoeg ruimte onderaan, zodat het dock nooit iets afdekt, ook niet het element met focus.
- **Paneel rechts:** de skill-specificatie, 640 px breed. Onder 1280 px schuift het over het werkblad en onder 640 px
  vult het de onderkant van het scherm.
- **Startvenster:** gecentreerd venster met logo, korte uitleg, een blauwe knop Nieuwe mapping en witte knoppen
  voor Bestand openen en Voorbeeld bekijken.
- **Smal scherm:** het dock toont alleen pictogrammen met een toegankelijke naam. Aanraakvlakken zijn minimaal 44 px.

Het logo is een eigen pictogram in de stijl van MetroMap Studio, bijvoorbeeld een klein spinnenweb in accentkleur.

## Spinnenweb

- Gewenst of "naar": `#0d6efd`, doorgetrokken lijn, rond en open bolletje.
- Huidig of "van": `#6f42c1`, stippellijn, ruitje, bovenop getekend en iets kleiner.
- Ringen: oplopende, zeer lichte tinten van blauw naar paars, voor elk aantal niveaus berekend. Beide lijnen houden
  minimaal 3:1 contrast met elke ring.
- Exports gebruiken een systeemlettertype, omdat een afbeelding geen lettertype van de app kan laden.

## Mapping

De cellen krijgen een lichte tint naar rang, met altijd nummer en naam in `#212529`. "Nog niet ingeschat" is wit
met een streepje en een gestippelde rand.
