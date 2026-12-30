# Bestandsformaat van SkillsMap Studio (versie 1.0)

Een mapping is één bestand met de extensie `.skillsmap.json`. Dit document beschrijft het zo dat een ander programma het
kan lezen en maken. De app controleert elk bestand met `parseSkillsMap` uit
[`src/core/skills-map-file.ts`](../src/core/skills-map-file.ts). Bij twijfel geldt de code.

## Vorm van het bestand

- JSON, in UTF-8. Een byte-order-mark aan het begin mag. Ongeldige UTF-8 weigert de app.
- De app schrijft met een inspringing van twee spaties. Inspringen is bij het lezen niet nodig.
- De bovenste waarde is een object.
- Ten hoogste 5 MB (5.242.880 bytes). Dit geldt voor het bestand zelf én voor de tekst zoals de app haar weer zou
  opslaan, met inspringing. Een compact bestand van minder dan 5 MB kan daardoor toch te groot zijn.
- Komt een sleutel twee keer voor in een object, dan telt de laatste waarde.

## Velden

Alle velden hieronder zijn verplicht. Een tekst zonder inhoud is `""`; alleen namen mogen niet leeg zijn.

### Bovenste niveau

| Veld | Type | Regels |
|---|---|---|
| `format` | tekst | Altijd `"skills-map"`. |
| `formatVersion` | object | `major` en `minor`, gehele getallen van 0 of hoger. Nu `1` en `0`. |
| `id` | id | Id van de mapping. |
| `title` | tekst | Mag leeg zijn. Ten hoogste 200 tekens. |
| `description` | tekst | Ten hoogste 5.000 tekens. |
| `createdAt` | tijd | Moment van aanmaken. |
| `updatedAt` | tijd | Moment van de laatste wijziging. |
| `levels` | lijst | 2 tot en met 11 niveaus, van laag naar hoog. |
| `skills` | lijst | 0 tot en met 200 skills, in de volgorde van de assen van het spinnenweb. |
| `roles` | lijst | 0 tot en met 100 rollen. |

### Niveau (`levels[]`)

| Veld | Type | Regels |
|---|---|---|
| `id` | id | |
| `name` | naam | Verplicht zichtbaar, ten hoogste 200 tekens. |
| `taskDescription` | tekst | Kenmerken van de taak. Ten hoogste 5.000 tekens. |
| `personDescription` | tekst | Typering van de persoon. Ten hoogste 5.000 tekens. |

### Skill (`skills[]`)

| Veld | Type | Regels |
|---|---|---|
| `id` | id | |
| `name` | naam | Verplicht zichtbaar, ten hoogste 200 tekens. |
| `description` | tekst | Ten hoogste 5.000 tekens. |
| `outcomes` | lijst | 0 tot en met 50 leeruitkomsten. |

### Leeruitkomst (`skills[].outcomes[]`)

| Veld | Type | Regels |
|---|---|---|
| `id` | id | |
| `title` | tekst | Mag leeg zijn. Ten hoogste 200 tekens. |
| `levelId` | id of `null` | `null` is zonder niveau. Anders het `id` van een niveau uit `levels`. |
| `rows` | lijst | 0 tot en met 50 regels. |

### Regel (`skills[].outcomes[].rows[]`)

| Veld | Type | Regels |
|---|---|---|
| `id` | id | |
| `type` | tekst | `"responsibility"`, `"skill"` of `"knowledge"` (op het scherm R, V en K). |
| `verb` | tekst | Werkwoord. |
| `object` | tekst | Onderwerp bij het werkwoord. |
| `preposition` | tekst | Voorzetsel. |
| `context` | tekst | Context. |
| `verbParticle` | tekst | Los deel van een scheidbaar werkwoord, zoals `op` in "haalt op". |
| `requirement` | tekst | Regeleisen. |

De zes teksten zijn elk ten hoogste 5.000 tekens. De zin bij een regel is `verb`, `object`, `verbParticle`,
`preposition`, `context` en `requirement` achter elkaar, met één spatie ertussen en zonder lege delen.

### Rol (`roles[]`)

| Veld | Type | Regels |
|---|---|---|
| `id` | id | |
| `name` | naam | Verplicht zichtbaar, ten hoogste 200 tekens. |
| `description` | tekst | Ten hoogste 5.000 tekens. |
| `ratings` | object | `current` (huidig) en `desired` (gewenst), allebei verplicht. |

`current` en `desired` zijn objecten van skill-id naar niveau-id, bijvoorbeeld `{ "<id van skill>": "<id van niveau>" }`.
Een leeg object is `{}`. Elk heeft ten hoogste 200 sleutels.

## Soorten waarden

- **id:** een UUID versie 4, als tekst. Elk `id` van de mapping, een niveau, skill, leeruitkomst, regel of rol is uniek
  binnen het bestand. De vergelijking is letterlijk, dus schrijf id's in kleine letters en verwijs met dezelfde
  schrijfwijze. De sleutels en waarden in `ratings` zijn verwijzingen en tellen niet als nieuwe id's.
- **tijd:** ISO 8601 in UTC met precies drie decimalen en een `Z`, zoals `2026-03-09T14:05:00.000Z`. Dit is wat
  `Date.prototype.toISOString` geeft. Zonder milliseconden of met `+01:00` wordt het bestand geweigerd.
- **naam:** tekst waarin iets zichtbaar is. Alleen spaties, stuurtekens of onzichtbare tekens is leeg. Dezelfde naam mag
  vaker voorkomen.
- **lengte:** geteld in UTF-16-code-eenheden, zoals `length` in JavaScript. Een emoji telt meestal voor twee.

## Regels over de inhoud

- Elke verwijzing bestaat: `levelId`, de sleutels in `ratings` (skills) en de waarden (niveaus).
- **Rang** is de positie van een niveau in `levels`, vanaf 0. Rang en nummer staan nergens in het bestand.
- **Niet ingeschat** is een ontbrekende sleutel in `ratings`. Dat is iets anders dan het niveau met rang 0.
- Afgeleide gegevens, zoals gaps en profielen, staan niet in het bestand.
- Een leeruitkomst mag in het bestand op het laagste niveau staan. De app waarschuwt dan in de editor, want zo'n
  leeruitkomst kan nooit ontbreken. In de app zelf is het laagste niveau niet te kiezen.

## Versies

Een programma dat een bestand maakt, schrijft `{ "major": 1, "minor": 0 }`.

| Versie in het bestand | Wat de app doet |
|---|---|
| 1.0 | Openen. |
| 1.1 of een hogere minor | Openen na een waarschuwing. Bij opslaan wordt het weer versie 1.0. |
| 2.0 of een hogere major | Weigeren (`newer-version`). |
| Ouder dan 1.0 | Weigeren (`unsupported-version`); er zijn nog geen omzettingen. |

Onbekende velden laat de app weg. Zij waarschuwt daar vooraf voor, omdat ze bij opslaan verdwijnen. Voeg dus geen eigen
velden toe als ze bewaard moeten blijven.

Verandert het formaat, dan krijgt het een nieuwe versie, een omzetting in
[`src/core/migrations.ts`](../src/core/migrations.ts) en een testbestand in `src/core/fixtures/`.

## Volgorde van controleren en foutcodes

De app controleert in deze volgorde en stopt bij de eerste fout: grootte, JSON, `format`, versie, velden, dubbele id's,
verwijzingen, en de grootte van de tekst zoals zij die zou opslaan.

| Code | Betekenis |
|---|---|
| `too-large` | Groter dan 5 MB. |
| `invalid-json` | Geen geldige JSON. |
| `wrong-format` | Geen object, of `format` is niet `skills-map`. |
| `invalid-version` | `formatVersion` klopt niet. |
| `newer-version`, `unsupported-version` | Zie de tabel met versies. |
| `invalid-value` | Een veld ontbreekt of heeft een verkeerd type of een niet toegestane waarde. |
| `invalid-id` | Een id is geen UUID versie 4. |
| `blank-name` | Een naam is leeg. |
| `text-too-long` | Een tekst is te lang. |
| `too-few`, `too-many` | Een lijst is te kort of te lang. |
| `duplicate-id` | Een id komt twee keer voor. |
| `unknown-level`, `unknown-skill` | Een verwijzing wijst nergens naar. |

## Voorbeeld

Een volledig en geldig bestand. Een test haalt dit blok uit dit document en controleert dat de app het zonder
waarschuwing opent.

```json
{
  "format": "skills-map",
  "formatVersion": { "major": 1, "minor": 0 },
  "id": "0b6f2a1e-5c44-4d8a-9f3e-6a1d2c7b8e01",
  "title": "Bakkerij De Zonnehoek",
  "description": "Een verzonnen voorbeeld met twee skills en een rol.",
  "createdAt": "2026-03-09T14:05:00.000Z",
  "updatedAt": "2026-03-09T14:05:00.000Z",
  "levels": [
    {
      "id": "1c7a3b2f-6d55-4e9b-8a4f-7b2e3d8c9f02",
      "name": "Geen",
      "taskDescription": "",
      "personDescription": ""
    },
    {
      "id": "2d8b4c3a-7e66-4fac-9b5a-8c3f4e9dab13",
      "name": "Met hulp",
      "taskDescription": "Eenvoudige stappen van een bekend recept",
      "personDescription": "Leerling"
    },
    {
      "id": "3e9c5d4b-8f77-4abd-ac6b-9d4a5fae0c24",
      "name": "Zelfstandig",
      "taskDescription": "Het hele proces uitvoeren",
      "personDescription": "Bakker"
    }
  ],
  "skills": [
    {
      "id": "4fad6e5c-9a88-4bce-bd7c-ae5b6abf1d35",
      "name": "Brood bakken",
      "description": "Van deeg tot brood.",
      "outcomes": [
        {
          "id": "5abe7f6d-ab99-4cdf-8e8d-bf6c7bca2e46",
          "title": "Haalt grondstoffen op",
          "levelId": "2d8b4c3a-7e66-4fac-9b5a-8c3f4e9dab13",
          "rows": [
            {
              "id": "6bcf8a7e-bcaa-4dea-9f9e-ca7d8cdb3f57",
              "type": "responsibility",
              "verb": "Haalt",
              "object": "grondstoffen",
              "preposition": "bij",
              "context": "de groothandel",
              "verbParticle": "op",
              "requirement": ""
            }
          ]
        }
      ]
    },
    {
      "id": "7cda9b8f-cdbb-4efb-aaaf-db8e9dec4a68",
      "name": "Klanten helpen",
      "description": "",
      "outcomes": []
    }
  ],
  "roles": [
    {
      "id": "8deb0c9a-decc-4fac-bbba-ec9faefd5b79",
      "name": "Broodbakker",
      "description": "",
      "ratings": {
        "current": {
          "4fad6e5c-9a88-4bce-bd7c-ae5b6abf1d35": "2d8b4c3a-7e66-4fac-9b5a-8c3f4e9dab13"
        },
        "desired": {
          "4fad6e5c-9a88-4bce-bd7c-ae5b6abf1d35": "3e9c5d4b-8f77-4abd-ac6b-9d4a5fae0c24",
          "7cda9b8f-cdbb-4efb-aaaf-db8e9dec4a68": "2d8b4c3a-7e66-4fac-9b5a-8c3f4e9dab13"
        }
      }
    }
  ]
}
```

In dit voorbeeld is "Klanten helpen" voor de huidige situatie niet ingeschat: die sleutel ontbreekt in `current`.
