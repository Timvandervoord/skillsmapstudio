# Ontwerp SkillsMap Studio

Datum: 2026-12-28. Naam: SkillsMap Studio [T]. Adres: `skillsmap.mindtheskillsgap.eu` [T, 2026-12-30].
Uiterlijk: [vormgeving.md](vormgeving.md), in de huisstijl van Mind the Skills Gap [T].

Herkomst van keuzes: **[T]** = door Tim gekozen of gevraagd, **[V]** = voorstel dat aan Tim is
voorgelegd zonder bezwaar, **[O]** = invulling van de ontwerper, nog niet apart besproken.
Van [T] wijk je alleen af na overleg.

## 1. Doel

Een publieke, gratis open source webtool waarmee iedereen voor elk vakgebied [T]:

1. skills vastlegt en specificeert met leeruitkomsten in ULO-format;
2. rollen naast die skills zet en per skill een niveau geeft (de mapping);
3. het verschil ziet tussen een huidige en een gewenste situatie, onder andere in een spinnenweb.

De tool vervangt een Excel-werkwijze uit trainingen over leven lang ontwikkelen (LLO). De LLO-bestanden
zijn alleen voorbeelden: niets in de tool is gebonden aan LLO [T].

### Niet in versie 1

- Accounts, server, delen via een link, samen online werken. Mogelijk later [T].
- Excel-import en Excel-export [T: niet in de gevraagde uitvoer].
- Som van gaps per skill over alle rollen heen, zoals in de voorbeeld-Excel [O].
- Taken en handelingen per skill, en koppelingen met skills-frameworks zoals ESCO [O].
- Afbeelding in het midden van het spinnenweb, eigen huisstijl per mapping [O].
- Koppeling met MetroMap Studio om leerpaden voor skillsgaps te ontwikkelen. Mogelijk later [T]. Daar is nu niets
  voor nodig behalve vaste id's en een goed beschreven bestandsformaat.
- AI-hulp bij het schrijven van leeruitkomsten [O].

### Dit mag niet gebeuren

- Een gebruiker verliest werk zonder waarschuwing.
- Gegevens verlaten de browser zonder dat de gebruiker zelf een bestand bewaart.
- Een niet-ingevuld niveau verschijnt als gap.

## 2. Aanpak

| Optie | Voor | Tegen | Besluit |
|---|---|---|---|
| Svelte 5 + TypeScript, statische site | Goed te testen, past bij veel samenhangende invoer, zelfde als Interactive Map Studio | Bijdragers moeten Svelte kennen | **Gekozen [T]** |
| React + TypeScript, statische site | Meeste bijdragers | Meer code en bibliotheken | Afgevallen |
| JavaScript zonder bouwstap | Eenvoudige start | Slecht onderhoudbaar bij deze omvang | Afgevallen |

Licentie: GNU AGPL, versie 3 of later [T, 2026-12-30; daarvoor MIT]. De naam en het logo van Mind the Skills Gap vallen daarbuiten [V].

## 3. Begrippen

| Begrip | In code | Betekenis |
|---|---|---|
| Mapping | `SkillsMap` | Eén document: niveaus, skills en rollen |
| Niveau | `Level` | Trede op de schaal van deze mapping |
| Skill | `Skill` | Onderwerp of thema, een as in het spinnenweb |
| Leeruitkomst | `LearningOutcome` | Hoort bij één skill, heeft optioneel een niveau |
| Regel | `OutcomeRow` | R-, V- of K-regel van een leeruitkomst |
| Rol | `Role` | Rol, beroep of persona |
| Inschatting | `Rating` | Niveau van een rol voor een skill, `current` of `desired` |
| Skillsprofiel | `SkillsProfile` | Alle skills, niveaus en leeruitkomsten van één rol (afgeleid) |
| Gapanalyse | `GapAnalysis` | Vergelijking van twee kanten (afgeleid) |

ULO staat voor Units of Learning Outcomes, R/V/K voor verantwoordelijkheid, vaardigheid en kennis [T].

## 4. Gegevensmodel

```ts
type Id = string; // UUID v4, gemaakt met crypto.randomUUID()

interface SkillsMap {
  format: 'skills-map';
  formatVersion: { major: 1; minor: number };   // begint op 1.0
  id: Id;
  title: string;
  description: string;
  createdAt: string;                            // ISO 8601, UTC
  updatedAt: string;
  levels: Level[];                              // laag naar hoog, 2 t/m 11
  skills: Skill[];                              // volgorde = volgorde van de assen
  roles: Role[];
}

interface Level { id: Id; name: string; taskDescription: string; personDescription: string }

interface Skill { id: Id; name: string; description: string; outcomes: LearningOutcome[] }

interface LearningOutcome { id: Id; title: string; levelId: Id | null; rows: OutcomeRow[] }

interface OutcomeRow {
  id: Id;
  type: 'responsibility' | 'skill' | 'knowledge';
  verb: string;          // actiewerkwoord, bij knowledge meestal leeg
  object: string;        // onderwerp bij het werkwoord
  preposition: string;   // voorzetsel
  context: string;
  verbParticle: string;  // "Werkwoordvervoeging": los deel van een scheidbaar werkwoord, zoals "op"
  requirement: string;   // regeleisen, zoals "conform W3C Verifiable Credentials"
}

interface Role {
  id: Id;
  name: string;
  description: string;
  ratings: { current: Record<Id, Id>; desired: Record<Id, Id> };  // skillId → levelId
}
```

Regels:

- De **rang** van een niveau is de positie in `levels`, vanaf 0. Rang en nummer worden nooit opgeslagen.
- Een ontbrekende sleutel in `ratings` betekent "nog niet ingeschat". Dat is iets anders dan rang 0.
- Elke verwijzing bestaat, elk id is uniek binnen het document.
- De naam van een niveau, skill of rol is verplicht. Een naam zonder zichtbare tekens is leeg en dus ongeldig, in de schermen
  en bij het openen van een bestand. Dezelfde naam mag vaker voorkomen, ook bij niveaus en rollen [O].
- Verwijder je een skill, dan verdwijnen ook de leeruitkomsten en inschattingen ervan.
- Afgeleide gegevens (profiel, gap, rang) komen nooit in het bestand.

Grenzen [O]: bestand 5 MB, 200 skills, 100 rollen, 50 leeruitkomsten per skill, 50 regels per leeruitkomst,
namen en titels 200 tekens, overige tekst 5.000 tekens. De grenzen staan op één plek in de code en gelden
zowel in de schermen als bij het openen van een bestand. De 5 MB geldt voor het bestand zoals de app het opslaat, dus
met inspringing: wat open kan, is na opslaan ook weer te openen [T].

### Standaardniveaus

Een nieuwe mapping begint hiermee [T]; de naam "Geen" voor 0 is een invulling [O]. De omschrijvingen
komen uit Tims training en mogen openbaar zijn [T].

| Rang | Naam | Kenmerken taak of handeling | Typering persoon |
|---|---|---|---|
| 0 | Geen | | |
| 1 | Basiskennis | Eenvoud, routine, herhaling | Gesprekspartner, geïnteresseerde, leerling |
| 2 | Basisvaardig | Routine, juiste standaarden en werkwijzen toepassen | Beginnend professional, vakman, werkt onder begeleiding |
| 3 | Competent | Minder routine, ervaring vereist, probleemanalyse en oplossing | Ervaren professional, vakman, werkt zelfstandig, vakbekwaam |
| 4 | Ervaren | Complex, niet standaard, vereist inzicht, ervaring en afwegingsvaardigheden | Koploper, beoordelaar, meesterschap, servicespecialist |
| 5 | Expert | Integratie van kennis en vaardigheden uit meerdere domeinen, innovatief, nieuwe oplossingen | Expert, vernieuwer, instructeur |

De teksten volgen bij het aanmaken de taal van de interface. Daarna zijn ze van de gebruiker en worden ze niet vertaald.

### Niveaus wijzigen [T, uitwerking V]

- **Hernoemen:** heeft geen verder effect.
- **Toevoegen:** kan op elke plek. Bestaande inschattingen houden hun niveau. Een gap groeit een stap als het nieuwe
  niveau tussen het huidige en het gewenste niveau komt; anders verandert hij niet.
  Komt het niveau onder bestaande niveaus, dan legt de app de gevolgen vooraf uit, zonder bevestiging [T].
- **Verplaatsen:** krijgen inschattingen of leeruitkomsten daardoor een andere rang, dan toont de app vooraf hoeveel en
  vraagt om bevestiging. Anders gebeurt het meteen [O].
- **Verwijderen:** is het niveau in gebruik, dan kiest de gebruiker eerst een vervangend niveau. Alle
  inschattingen en leeruitkomsten gaan daarheen, in één stap die ongedaan te maken is.
  Is het niet in gebruik, dan vraagt de app alleen om bevestiging als er leeruitkomsten op het laagste niveau
  terechtkomen, doordat het laagste niveau verdwijnt [O].
- Verplaatsen en verwijderen melden vooraf hoeveel leeruitkomsten op het laagste niveau terechtkomen [T].
- Er blijven altijd minimaal 2 en maximaal 11 niveaus.

## 5. Rekenregels

### Gapanalyse

Een analyse vergelijkt een kant **van** met een kant **naar**. Elke kant is een rol plus `current` of `desired`.
Beide rollen komen uit dezelfde mapping [V].

| Situatie | Van (standaard) | Naar (standaard) |
|---|---|---|
| Zelfde rol, nu en straks | rol A, `current` | rol A, `desired` |
| Huidige rol naar nieuwe rol | rol A, `current`; is daarvan niets ingevuld: `desired` | rol B, `desired` |

De gebruiker kan `current` of `desired` per kant omzetten. Scherm en rapport tonen altijd welke is gebruikt.
Een kant met zichzelf vergelijken kan niet.

Per skill:

| Van | Naar | Status | Gap |
|---|---|---|---|
| ontbreekt | wat dan ook | `unrated` | `null` |
| wat dan ook | ontbreekt | `unrated` | `null` |
| 2 | 4 | `gap` | 2 |
| 3 | 3 | `met` | 0 |
| 4 | 2 | `surplus` | 0 |
| 0 | 0 | `met` | 0 |

- De totale gap is de som van alle gaps, met daarnaast het aantal skills dat niet is ingeschat.
- **Ontbrekende leeruitkomsten:** bij status `gap` alle leeruitkomsten met `rang(van) < rang ≤ rang(naar)`.
- Leeruitkomsten zonder niveau staan bij die skills in een aparte lijst "zonder niveau" [V].
- Bij `met`, `surplus` en `unrated` zijn er geen ontbrekende leeruitkomsten.

### Skillsprofiel

Voor één rol en één soort inschatting, standaard `desired`: elke skill met niveau en alle leeruitkomsten met
`rang ≤ rang(rol)`. Leeruitkomsten zonder niveau staan apart. Een niet-ingeschatte skill krijgt de melding
"nog niet ingeschat" en toont geen leeruitkomsten.

Het laagste niveau is bij leeruitkomsten niet te kiezen, omdat zo'n leeruitkomst nooit kan ontbreken. Komt een
leeruitkomst daar toch terecht doordat niveaus zijn verplaatst of verwijderd, dan toont de editor een waarschuwing.

### Zin uit een regel

Volgorde: `verb object verbParticle preposition context requirement`. Lege delen en dubbele spaties vallen weg.

| Invoer | Zin |
|---|---|
| Haalt / bestellingen / bij / leveranciers / deel: op | Haalt bestellingen op bij leveranciers |
| Vertaalt / klachten / naar / verbeterpunten | Vertaalt klachten naar verbeterpunten |
| (kennis) object: soorten gereedschap | soorten gereedschap |

## 6. Schermen

Desktop eerst (vanaf 1024 px), goed bruikbaar op tablet, leesbaar vanaf 360 px [O].

**Opbouw:** twee eilanden bovenin (menu en acties), een werkblad en een dock onderin met de onderdelen **Skills**,
**Mapping**, **Skillsprofiel**, **Gapanalyse** en **Niveaus**. Plaats, kleuren en maten staan in
[vormgeving.md](vormgeving.md).
Een ander onderdeel en een andere mapping beginnen bovenaan. Na Kopie maken blijft de gebruiker op dezelfde plek,
en bij de terugknop bepaalt de browser de plek [O].

**Start** (nog geen mapping): Nieuwe mapping, Bestand openen, Voorbeeld bekijken. Ook staat hier kort dat alles in
de browser blijft, en het advies om rollen of persona's te gebruiken in plaats van namen van mensen [V].
Zonder beveiligde verbinding (http op een ander adres dan de eigen computer) geeft de browser de app niet wat zij nodig heeft.
Dan staat op Start alleen een uitleg, en zijn alle acties die een mapping maken of openen uitgeschakeld [O].

**Skills:** lijst met de omschrijving naast elke naam [T], en toevoegen, hernoemen, omhoog, omlaag en verwijderen. Een klik op een skill opent de
specificatie in het paneel rechts, hier en ook vanuit de mapping en de gapanalyse [T]:

```
Klachten afhandelen                                     [Bewerken] [Sluiten]
Klachten aannemen, oplossen en ervan leren.

▾ Leeruitkomst: Vertaalt klachten naar verbeterpunten            Niveau: 3 Competent
  Type  Werkwoord   Onderwerp                     Voorzetsel  Context
  R     Vertaalt    klachten                      naar        verbeterpunten voor het team
  V     Bespreken   van de oplossing              met         de klant
  K                 stappen van de klachtenprocedure
  + regel           ☐ toon vervoeging en regeleisen
+ leeruitkomst
```

De leeruitkomsten beginnen ingeklapt, zodat ze allemaal in beeld zijn; een nieuwe leeruitkomst begint open [T].
De specificatie opent om te bewerken [T]; Klaar toont haar om te lezen en Bewerken maakt de velden weer invulbaar.
Bij elke regel staat de zin als voorbeeld. Alles behalve de skillnaam is optioneel. Type heet in het Nederlands R/V/K
(verantwoordelijkheid, vaardigheid, kennis) en in het Engels R/S/K (responsibility, skill, knowledge).

**Mapping:** de matrix, met skills als rijen en rollen als kolommen.

```
                        Projectleider        Docent
Skill                   Huidig  Gewenst      Huidig  Gewenst
Klachten afhandelen       2        3           –        2
Plannen                   1        2           4        4
```

Cellen zijn keuzelijsten met nummer en naam, met een keuze "nog niet ingeschat". Kleur ondersteunt het niveau,
maar het nummer staat er altijd. De matrix scrolt in een eigen vak [O]; kolomkop en eerste kolom blijven daarin staan. Met een
schakelaar toon je huidig en gewenst, alleen huidig of alleen gewenst. Die keuze hoort niet bij het document [O].

Rollen beheer je ook hier, in een uitklapbaar deel boven de matrix: toevoegen, naam en omschrijving wijzigen, en verwijderen [O].
Elke cel is een stop voor de Tab-toets. Daarom staat vóór de matrix een knop **Matrix overslaan**, die alleen bij focus
zichtbaar is en naar het dock gaat [O].

**Skillsprofiel:** kies een rol en huidig of gewenst. Toont het profiel, het spinnenweb van die ene lijn, en een knop Afdrukken.
Het profiel laat alles zien wat bij één rol hoort; de gapanalyse laat zien wat tussen twee kanten ontbreekt. Beide schermen blijven
daarom bestaan, en hun introteksten leggen het verschil uit [T].

**Gapanalyse:** kies van en naar. Toont spinnenweb, gaptabel, ontbrekende leeruitkomsten, en knoppen voor PNG, SVG en Afdrukken.
De tabel is te sorteren op volgorde van de skills en op grootte van de gap.
Een skill opent ook vanuit de gapanalyse meteen om te bewerken [T].

**Indeling van Skillsprofiel en Gapanalyse** [T]: links de lijst of tabel, rechts het spinnenweb. Is het werkblad te smal, dan staat
alles onder elkaar. Elke skill begint ingeklapt. Uitklappen toont de titels van de leeruitkomsten, en een titel uitklappen
toont de R/V/K-regels. In de afdruk staat altijd alles.

**Exporteren** (eiland rechts): een klein menu met alle uitvoer bij elkaar: skillsprofiel afdrukken, gaprapport afdrukken, en
PNG en SVG van het spinnenweb [T]. Het gebruikt de keuzes van de schermen Skillsprofiel en Gapanalyse en laat zien welke dat zijn [O].

**Handleiding en Hulp:** de handleiding is een eigen pagina per taal die bij de app hoort en in een nieuw tabblad opent. Handleiding
(menu) begint bovenaan, Hulp (eiland rechts) bij het hoofdstuk van het geopende onderdeel [O].

**Niveaus:** lijst van hoog naar laag met naam, taak en persoon. Het onderdeel opent alleen-lezen, zodat de schaal niet ongemerkt
verandert en mappings beter uitwisselbaar blijven. Onderaan staat Bewerken; dat maakt de velden invulbaar en toont de acties uit
hoofdstuk 4. Klaar maakt het weer alleen-lezen. Het is een drempel, geen beveiliging, en de app legt hem niet uit [T]. De bewerkstand
wordt niet bewaard: na een ander onderdeel, een andere mapping of verversen is het weer alleen-lezen [T].

Verplaatsen gaat met knoppen, niet met slepen. Verwijderen vraagt alleen om bevestiging als er gegevens meegaan,
er een vervangend niveau nodig is of er leeruitkomsten op het laagste niveau terechtkomen. Wanneer het verplaatsen van
een niveau om bevestiging vraagt, staat in hoofdstuk 4. Een losse regel van een leeruitkomst verwijderen vraagt niets.

## 7. Spinnenweb

Referentie: het voorbeeld uit de training, met een ring per niveau in een eigen tint, gewenst als doorgetrokken
lijn en huidig als stippellijn.

- Eigen SVG, zonder grafiekbibliotheek [O]. De meetkunde is een pure functie in `core`.
- De eerste as staat recht omhoog, daarna met de klok mee. Hoek van as *i* bij *n* assen: `-90° + i × 360° / n`.
- Rang 0 ligt niet in het midden maar op een binnenste ring, zodat de lijnen daar leesbaar blijven:
  `r = R × (0,2 + 0,8 × rang / hoogste rang)`.
- Van en naar verschillen in kleur, lijnstijl **en** vorm van de markering. Vallen ze samen, dan blijven beide zichtbaar.
- Niet ingeschat: geen markering en een onderbroken lijn. De as krijgt de tekst "nog niet ingeschat".
  Er wordt nooit een waarde ingevuld of een lijn over het gat getrokken.
- Minder dan 3 assen: geen spinnenweb, maar een uitleg met de tabel.
- De gebruiker kan skills uit de grafiek weglaten. Vanaf 25 skills adviseert de tool dat. Tabel en totalen
  bevatten altijd alles; de grafiek vermeldt "12 van 30 skills".
- Lange namen lopen over maximaal 3 regels en worden dan afgekapt. De volledige naam staat in de tabel.
- De tabel is het toegankelijke alternatief. De SVG krijgt een titel en een korte beschrijving.
- PNG en SVG bevatten titel, legenda, witte achtergrond en systeemlettertypen, en werken los van de app.
  PNG is minimaal 2.000 px breed.

## 8. Opslaan en openen

- **Bestand:** `<titel>.skillsmap.json`, UTF-8, ingesprongen JSON. Dit is het echte bewaarexemplaar [T].
- Ondersteunt de browser de File System Access API, dan schrijft Opslaan opnieuw naar hetzelfde bestand. Anders
  wordt het een download. Beide zitten achter dezelfde interface.
- **Automatisch bewaren:** het geopende document gaat 500 ms na een wijziging naar IndexedDB [V]. Bij terugkomst
  staat het er weer. Er is steeds één document tegelijk geopend.
- Lukt automatisch bewaren niet (geblokkeerd, vol), dan blijft de app werken met een blijvende melding om als
  bestand op te slaan. Browsers kunnen deze opslag zelf wissen; de tool legt dat uit.
- Is het automatisch bewaarde document onleesbaar, dan overschrijft de app het niet, maar biedt hij aan de ruwe
  inhoud als bestand te bewaren. Pas daarna begint de gebruiker opnieuw.
- **Niet in een bestand opgeslagen werk:** zichtbaar in de kop. Nieuw, Openen, Kopie maken en Voorbeeld vragen dan eerst of
  de gebruiker wil opslaan. Bij het sluiten van het tabblad verschijnt de browserwaarschuwing.
- **Twee tabbladen:** alleen het eerste bewaart automatisch, geregeld met de Web Locks API. Het tweede meldt dat.
- **Ongedaan maken:** 50 stappen. Typen in één veld telt als één stap. Heeft de app de tekst in een veld geweigerd, dan herstelt
  Ongedaan maken eerst alleen dat veld.

### Openen

Volgorde: grootte, JSON, `format`, versie, schema, verwijzingen. Pas als alles klopt, vervangt het bestand het
geopende document. Bij een fout blijft het huidige werk staan en noemt de melding in gewone taal wat er mis is en waar.

| Versie in bestand | Gedrag |
|---|---|
| Ouder | Stap voor stap omzetten; elke omzetting is een pure functie met een testbestand |
| Gelijk | Openen |
| Nieuwere minor | Openen, onbekende velden weglaten, vooraf waarschuwen dat die bij opslaan verdwijnen |
| Nieuwere major | Weigeren met uitleg |

## 9. Afdrukken en PDF

De browser maakt de PDF via Afdrukken, met eigen afdrukstijlen voor A4. Er is geen PDF-bibliotheek [O].

- **Skillsprofiel:** titel, rol, soort inschatting, datum, per skill het niveau en de leeruitkomsten [T].
- **Gaprapport:** titel, van en naar, datum, spinnenweb, gaptabel met totaal en aantal niet ingeschat, daarna per
  skill met een gap de ontbrekende leeruitkomsten en die zonder niveau [T].
- Knoppen en navigatie zijn onzichtbaar, tabelkoppen herhalen per pagina, een leeruitkomst breekt niet halverwege af.
- Leeruitkomsten staan als tabel met R/V/K-regels.

## 10. Techniek

```
src/core/      Pure TypeScript: model, schema, rekenregels, meetkunde, migraties. Geen Svelte, DOM of opslag.
src/platform/  Browser: bestanden, IndexedDB, tabbladslot, export van PNG en SVG, afdrukken. Achter interfaces.
src/state/     Toestand van de app: document, geschiedenis, bewaarstatus.
src/ui/        Svelte-componenten.
src/i18n/      nl en en.
src/examples/  De voorbeeldmapping als bestand, in nl en en. Alleen ui gebruikt deze map.
```

Richting van afhankelijkheden: `ui → state → platform → core`. Een laag mag alles rechts ervan gebruiken en niets
links ervan. `i18n` wordt alleen door `ui` gebruikt; de andere lagen geven codes of krijgen teksten mee. ESLint dwingt dit af. Zo kan een latere server
`core` hergebruiken en kan opslag op een server naast `platform` komen te staan.

- Wijzigingen lopen via benoemde, pure functies in `core`: `(map, invoer) → nieuwe map`. Componenten passen het document nooit zelf aan.
- Vertalingen: eigen getypeerde module, geen bibliotheek. Een ontbrekende sleutel is een typefout.
  De eerste taal volgt de browser, met Engels als terugval.
- Het gekozen onderdeel staat in de hash van de URL. Inhoud van de mapping komt nooit in de URL.
- De build werkt ook in een submap (`base: './'`).

### Beveiliging en privacy

Er is geen server, dus het grootste risico is een kwaadaardig bestand dat iemand opent.

- Bestanden doorlopen altijd de controle uit hoofdstuk 8. Id's moeten UUID's zijn, zodat sleutels als `__proto__` niet kunnen.
- Gebruikerstekst is altijd platte tekst. `{@html}`, `innerHTML` en `eval` zijn verboden.
- Exports bouwen SVG via de DOM, niet door tekst aan elkaar te plakken. Bestandsnamen worden opgeschoond.
- De build bevat een Content Security Policy:
  `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; font-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'`.
  Daardoor kan de app technisch geen gegevens versturen. Stijlen gaan via klassen of `style:`-directives, niet via `style`-attributen.
- De meegeleverde webserverconfiguratie zet dezelfde regels als header, plus `frame-ancestors 'none'`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` en een strikte `Permissions-Policy`.
- Geen tracking, cookies, externe lettertypen of CDN.
- Zo min mogelijk runtime-afhankelijkheden: alleen `svelte`, `zod`, `idb` en het lettertype `@fontsource/familjen-grotesk`.

### Toegankelijkheid

WCAG 2.2 AA. Alles werkt met het toetsenbord, focus is zichtbaar en keert terug na sluiten van een venster,
kleur is nooit de enige drager van betekenis, meldingen worden voorgelezen.

### Snelheid

Met 50 skills en 30 rollen reageert een wijziging in de mapping binnen 100 ms op een gewone laptop.

### Uitrol

Het webadres is `skillsmap.mindtheskillsgap.eu` [T]. De tool staat in de root van dat adres. Het hoofddomein valt buiten dit project.
Het resultaat is een map met statische bestanden, geleverd als Docker-image met Caddy en de headers hierboven [O].
De container draait op Tims eigen server achter een reverse proxy, net als MetroMap Studio [T]. De proxy regelt HTTPS
en HSTS en geeft de andere headers ongewijzigd door. De container bewaart niets en heeft geen volume of geheimen nodig.
Serverdetails staan alleen in `CLAUDE.local.md`, dat niet in git komt. Anderen kunnen de map ook op een eigen webserver zetten.

Automatisch bewaard werk hoort bij het adres. Verandert het adres ooit, dan zien gebruikers dat werk niet meer; hun
bestanden blijven wel bruikbaar.

### Publieke repository

`github.com/Timvandervoord/skillsmapstudio` [T: onder Tims naam en publiek, naam van de repository O].

- Alles in git is openbaar, ook oude commits, documentatie en agentbestanden. Wat er eenmaal in staat, geldt als gelekt.
- `context/` en Office-, pdf-, databasebestanden en sleutels gaan er nooit in. `.gitignore` én een script `check:public` bewaken dat.
- Geen interne serverpaden, hostnamen, e-mailadressen of wachtwoorden. Voorbeeldconfiguratie gebruikt verzonnen waarden.
- Commits gebruiken het noreply-adres van GitHub, zodat Tims e-mailadres niet openbaar wordt.
- Op GitHub staan secret scanning, push protection en meldingen over kwetsbare pakketten aan.

### Beveiligingsmeldingen

Er is geen e-mailadres. `SECURITY.md` verwijst naar "Report a vulnerability" op GitHub (private vulnerability
reporting) [O]. Dat staat aan voordat de repository publiek wordt aangekondigd.

### Voorbeeldproject

De LLO-mapping gaat mee als voorbeeld [T]: de 13 thema's, de 7 rollen en hun gewenste niveaus uit het blad
`SkillsMapping`. Lege reservekolommen gaan niet mee.

- De bron bevat geen huidige niveaus. Voor twee rollen komen er verzonnen waarden bij. De projectleider is helemaal
  ingeschat [T]; bij de docent blijft één skill "nog niet ingeschat". De omschrijving van het voorbeeld meldt dat deze waarden verzonnen zijn.
- De leeruitkomsten gaan ook mee [T: mag openbaar]. Gebruik het blad `Meer details` (39 stuks, zonder bronnen van
  derden) [O]. Koppel op themanummer: thema 7 heet daar "Digitaal certificeren en badges" en in de mapping "Digitaal
  erkennen". De naam uit de mapping geldt.
- De bron geeft leeruitkomsten geen niveau. Verdeel per thema de meeste over passende niveaus en laat er enkele zonder,
  zodat beide gevallen te zien zijn. Tim heeft de verdeling goedgekeurd op 2026-12-30. Vermeld in de omschrijving dat het een voorbeeld is.
- Elke skill heeft een omschrijving die is afgeleid van de leeruitkomsten [T].
- Het voorbeeld is een gewoon bestand dat door `parseSkillsMap` gaat, in het Nederlands en in Engelse vertaling.
- LLO-termen staan alleen in dit bestand, nergens anders in de app.

## 11. Nog open, blokkeert de bouw niet

Niets. De niveaus van de voorbeeld-leeruitkomsten [T] staan in
[plannen/mijlpaal-7.md](plannen/mijlpaal-7.md). De poort op de server is gekozen en staat alleen in `CLAUDE.local.md`.
