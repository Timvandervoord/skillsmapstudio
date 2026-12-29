# Plan mijlpaal 4: niveaus, rollen en mapping

Hoort bij [bouwplan.md](../bouwplan.md) en hoofdstuk 4 (Niveaus wijzigen) en 6 (Mapping, Niveaus) van [ontwerp.md](../ontwerp.md).
De taken gaan op volgorde; na elke taak volgt een beoordeling. De keuzes over namen, geweigerde tekst, bevestigen en focus uit
[mijlpaal-3.md](mijlpaal-3.md) gelden hier ook.

## Besluiten van Tim (2026-12-29)

- Wie een niveau onder bestaande niveaus toevoegt, krijgt vooraf een korte uitleg, zonder extra bevestiging.
- Het venster bij verplaatsen en verwijderen van een niveau noemt hoeveel leeruitkomsten op het laagste niveau terechtkomen.

## Keuzes waar het ontwerp ruimte laat

**Direct bewerken**
- Naam en teksten van niveaus en rollen staan meteen in invulbare velden, zonder aparte knop. Dat sluit aan op Tims wens voor
  de specificatie.

**Niveaus**
- De lijst staat van hoog naar laag, met bij elk niveau het nummer. Omhoog betekent een hogere rang.
- Toevoegen gaat met een naamveld en een keuzelijst voor de plek; standaard bovenaan. Elke plek is te kiezen, ook onderaan.
- Komt het nieuwe niveau onder bestaande niveaus, dan staat bij de keuzelijst meteen hoeveel niveaus een hoger nummer krijgen.
  Bij de plek onderaan ook dat het nieuwe niveau het laagste wordt. Zijn er inschattingen, dan staat erbij dat die hun niveau
  houden en dat gaps een stap groeien als het nieuwe niveau tussen het huidige en het gewenste niveau komt. Onderaan toevoegen
  verandert geen gap, omdat alles dan evenveel opschuift.
- Verplaatsen vraagt om bevestiging als er inschattingen of leeruitkomsten een andere rang krijgen. Het venster noemt per
  niveau het oude en nieuwe nummer, en de aantallen.
- Verwijderen vraagt om bevestiging als het niveau in gebruik is, met een keuzelijst voor het vervangende niveau. Er is vooraf
  niets gekozen; zonder keuze legt het venster uit dat er een nodig is.
- Verwijderen vraagt ook om bevestiging als het niveau niet in gebruik is, maar er wel leeruitkomsten op het laagste niveau
  terechtkomen. Dat gebeurt als het laagste niveau verdwijnt.
- "Terechtkomen op het laagste niveau" telt alleen leeruitkomsten die daar nu nog niet staan. In het venster voor verwijderen
  volgt het aantal het gekozen vervangende niveau. De melding zegt wat het gevolg is: ze verschijnen nooit als ontbrekend in de gapanalyse.
- Bij 11 niveaus blijft Toevoegen bereikbaar en bij 2 niveaus Verwijderen; beide leggen uit waarom het niet kan.

- Kenmerken en typering mogen meer regels hebben. Zonder steun voor meegroeiende velden zijn ze groter te slepen.
- Twee niveaus mogen dezelfde naam hebben, net als skills.
- Na een geweigerde, te lange tekst kan de eerste klik op een knop verloren gaan, omdat het veld dan krimpt. Dat is geaccepteerd:
  er gebeurt niets verkeerds en opnieuw klikken werkt.

**Rollen**
- Rollen beheer je in het onderdeel Mapping, in een uitklapbaar deel boven de matrix. Dat staat open als er nog geen rollen zijn.
  Boven de matrix, zodat je met het toetsenbord niet eerst langs alle cellen hoeft.
- Een nieuwe rol komt achteraan. Rollen zijn in versie 1 niet te verplaatsen; het ontwerp noemt dat niet.
- Twee rollen mogen dezelfde naam hebben, net als skills en niveaus. Dat is geaccepteerd.
- Een rol verwijderen vraagt om bevestiging als er een omschrijving of inschattingen meegaan, en noemt de aantallen.

**Matrix**
- Boven de matrix staat een inleidende zin: wat huidig en gewenst betekenen, en dat een streepje "nog niet ingeschat" is.
- Een echte tabel met rol- en kolomkoppen. Elke cel is een keuzelijst met een toegankelijke naam van skill, rol en soort.
- "Nog niet ingeschat" is de eerste keuze en ziet eruit als in [vormgeving.md](../vormgeving.md): wit, streepje, gestippelde rand.
- De tint volgt de rang ten opzichte van de hoogste rang, voor elk aantal niveaus van 2 tot en met 11.
- De schakelaar kent huidig en gewenst, alleen huidig en alleen gewenst. De keuze is geen deel van het document.
  Hij blijft staan zolang de pagina openstaat, ook na een bezoek aan een ander onderdeel. Gaat er een ander document open,
  ook een kopie, dan begint de matrix weer met huidig en gewenst.
- Elke cel toont de volledige keuze als tooltip, omdat een lange naam van een niveau niet in de cel past.
- Een klik op een skill opent de specificatie, net als in de skillslijst.
- Zonder skills of zonder rollen legt het onderdeel uit wat er nog nodig is.
- De matrix scrolt in een eigen vak, omdat de kop en de eerste kolom alleen daarbinnen kunnen blijven staan.
- Elke cel is een gewone keuzelijst en dus een Tab-stop. Direct vóór de matrix staat daarom een knop "Matrix overslaan", die
  alleen bij focus zichtbaar is en naar het dock gaat. Pijltjestoetsen tussen cellen kunnen niet, omdat die in een gesloten
  keuzelijst de waarde kunnen wijzigen.
- Alle cellen staan altijd in de pagina. Bij 200 skills en 100 rollen duurt openen daardoor enkele seconden. Dat is geaccepteerd:
  het ligt ver boven de eis van 50 bij 30, en cellen later laden zou de toegankelijkheid schaden.
- Omschakelen tussen de weergaven duurt bij 50 skills en 30 rollen iets langer dan 100 ms. Dat is geaccepteerd: de eis geldt
  voor een wijziging van de mapping, en omschakelen verandert de mapping niet.

## Taak A: kern en toestand

- `core`: tellen wat er meegaat met een rol; tellen welke leeruitkomsten door verplaatsen of verwijderen van een niveau op het
  laagste niveau terechtkomen.
- `state`: vragen voor rol verwijderen, niveau verplaatsen en niveau verwijderen met vervanging, via `Conversation`.

## Taak B: niveaus (`ui` en `i18n`)

- Lijst, bewerken, toevoegen met uitleg, verplaatsen, verwijderen, vensters en uitleg per foutcode.

## Taak C: rollen en matrix (`ui` en `i18n`)

- Rollen beheren, matrix, schakelaar, tinten, vaste kop en eerste kolom.

## Taak D: melding naast het paneel

- Tussen 640 en 1280 px is een blijvende melding volledig leesbaar terwijl het paneel openstaat. Het paneel begint daar onder
  de meldingen en loopt bovenaan de pagina zo nodig door achter het dock; de pagina scrolt dan mee.
- Onder 640 px kan het paneel een melding bedekken zolang het openstaat. Dat is geaccepteerd: na sluiten staat de melding er weer.

## Bewijs per criterium

| Criterium | Bewijs |
|---|---|
| Niveau hernoemen, toevoegen, verplaatsen, verwijderen met vervanging | E2e, met controle van inschattingen, leeruitkomsten en ongedaan maken in één stap |
| 2 en 11 niveaus | E2e op beide schalen: niveaus, matrix en specificatie |
| Niet ingeschat anders dan niveau 0 | E2e op tekst en waarde, en schermafbeeldingen in kleur en grijs |
| 50 skills en 30 rollen binnen 100 ms | Meting in de pagina van wijziging tot getekend beeld, meerdere keren, op de productiebuild |
| Nl en en, toegankelijkheid | axe in beide talen; alleen toetsenbord; schermafbeeldingen op 1440, 1024 en 390 px |
