# SkillsMap Studio

[English](README.md) | Nederlands

SkillsMap Studio is een open source webtool om voor elk vakgebied skillsmappings te maken en skillsgaps te tonen in een spinnenweb. Voor iedereen die wil vastleggen welke skills een rol nodig heeft en dat wil vergelijken met de skills die er al zijn.

De app draait volledig in de browser. Er is geen server, er zijn geen accounts en er is geen tracking. Het is een van de gratis, open tools van Mind the Skills Gap, net als MetroMap Studio.

## Wat je ermee kunt

De app is in het Nederlands en het Engels.

- Skills vastleggen en beschrijven met leeruitkomsten, in regels voor verantwoordelijkheid, vaardigheid en kennis.
- Rollen naast de skills zetten en per skill een huidig en gewenst niveau kiezen. Niet ingeschat is niet hetzelfde als niveau 0.
- Een eigen schaal gebruiken van 2 tot en met 11 niveaus. Een nieuwe mapping heeft er zes, van 0 tot 5.
- Het skillsprofiel van een rol bekijken, en de gap tussen twee situaties: dezelfde rol nu en straks, of een huidige en een nieuwe rol.
- Het resultaat tonen in een spinnenweb, downloaden als PNG of SVG, en een rapport afdrukken of als PDF bewaren.
- Een voorbeeldmapping openen, over rollen rond leven lang ontwikkelen, om de app te verkennen.

## Gebruiken

Open de app op [skillsmap.mindtheskillsgap.eu](https://skillsmap.mindtheskillsgap.eu/). Je kunt hem ook [lokaal draaien](#lokaal-draaien) of [zelf hosten](#zelf-hosten). De handleiding hoort bij de app: kies **Handleiding** in het menu, of **Hulp** bovenaan.

**Het bestand op je computer is het echte bewaarexemplaar.** De app bewaart de geopende mapping ook in de browser, maar de browser kan dat zelf wissen. Kies **Opslaan** om een `.skillsmap.json`-bestand te maken. Het formaat staat in [`docs/bestandsformaat.md`](docs/bestandsformaat.md).

De app wordt automatisch getest in Chromium, Firefox en de WebKit van Playwright. In Safari zelf is zij nog niet getest.

## Lokaal draaien

Nodig: Git en Node.js 24, versie 24.11 of hoger. Met een andere versie stopt `npm ci` met een foutmelding.

```bash
git clone https://github.com/Timvandervoord/skillsmapstudio.git
cd skillsmapstudio
npm ci
npm run dev
```

Open het adres dat `npm run dev` toont. Stoppen doe je met Ctrl+C.

## Zelf hosten

Met Git en Docker met Compose:

```bash
git clone https://github.com/Timvandervoord/skillsmapstudio.git
cd skillsmapstudio
docker compose up -d --build
```

De app staat dan op <http://localhost:8080>, alleen bereikbaar vanaf die computer. Voor anderen zet je er een reverse proxy voor die **HTTPS** regelt; zonder HTTPS werkt de app niet op een ander adres dan `localhost`. In [`docs/installatie.md`](docs/installatie.md) staan de instellingen voor de proxy, een eigen webserver, bijwerken en teruggaan, en hoe je controleert of het werkt.

## Ontwikkelen

De end-to-end-tests hebben browsers nodig, die je eenmalig installeert:

```bash
npx playwright install chromium firefox webkit
```

| Commando               | Wat het doet                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `npm run dev`          | Start de app voor ontwikkeling en werkt haar bij terwijl je typt                                  |
| `npm run build`        | Bouwt de app als statische bestanden in `dist/`                                                   |
| `npm run preview`      | Toont de build uit `dist/`; voer eerst `npm run build` uit                                        |
| `npm run typecheck`    | Controleert de typen in TypeScript- en Svelte-bestanden                                           |
| `npm run lint`         | Draait ESLint, ook met de regels voor de lagen                                                    |
| `npm run format`       | Maakt de bestanden op met Prettier                                                                |
| `npm run format:check` | Controleert de opmaak zonder iets te veranderen                                                   |
| `npm run test:unit`    | Draait de unittests met Vitest                                                                    |
| `npm run test:e2e`     | Test de build met Playwright in de drie browsers; voer eerst `npm run build` uit                  |
| `npm run check:public` | Controleert dat Git niets vertrouwelijks bijhoudt                                                 |
| `npm run verify`       | Voert `check:public`, `format:check`, `typecheck`, `lint`, `test:unit`, `build` en `test:e2e` uit |

De end-to-end-tests gebruiken poort 4273 en de volgende. Met `E2E_PORT` kies je andere, bijvoorbeeld `E2E_PORT=4300 npm run test:e2e`.

De indeling van de code staat in de [Engelse README](README.md#code-layout).

## Bijdragen en beveiliging

Zie [CONTRIBUTING.md](CONTRIBUTING.md), en [SECURITY.md](SECURITY.md) om een kwetsbaarheid te melden. Wijzigingen staan in [CHANGELOG.md](CHANGELOG.md).

Alles wat hier wordt gecommit, is openbaar en blijft in de geschiedenis staan. Voeg dus niets vertrouwelijks toe. `npm run check:public` helpt om fouten te vinden.

## Licentie

Copyright (C) 2026 Tim van der Voord

SkillsMap Studio is vrije software onder de [GNU Affero General Public License](LICENSE), versie 3 of, naar keuze, een latere versie. Je mag de app gebruiken, aanpassen en delen. Deel je de app, aangepast of niet, dan moet je de broncode onder dezelfde licentie aanbieden. Dat geldt ook als je anderen een aangepaste versie via een netwerk laat gebruiken. Er is geen garantie. Wat je met de app maakt, zoals mappings en rapporten, is van jou.

De app gebruikt ook Svelte, Zod, idb, Bootstrap Icons en het lettertype Familjen Grotesk. Hun licenties staan in [`public/licenses.txt`](public/licenses.txt).

De naam en het logo van Mind the Skills Gap vallen niet onder deze licentie. Publiceer je een eigen versie van de app, vervang dan het logo, het pictogram en de balk bovenaan, en laat de links naar de broncode in het menu en in `public/licenses.txt` naar jouw versie wijzen.
