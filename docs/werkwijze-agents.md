# Werken met agents

Tim heeft gevraagd om met meerdere agents te bouwen. De hoofdsessie is de coördinator en start de agents uit
`.claude/agents/`. Voor een kleine wijziging, zoals een tekst of een fix van enkele regels, zijn bouwer en
beoordelaar genoeg.

## Rollen

| Wie | Taak | Schrijft in |
|---|---|---|
| Coördinator (hoofdsessie) | Plan per mijlpaal, opdrachten, besluiten, commits, overleg met Tim | `docs/plannen/`, `docs/bouwplan.md`, `CLAUDE.md` |
| `builder` | Code en unittests, herstelt bevindingen | `src/`, unittests, configuratie |
| `reviewer` | Zoekt fouten, afwijkingen van het ontwerp en onnodige complexiteit | niets |
| `tester` | Schrijft e2e-tests, gebruikt de echte app, beoordeelt uiterlijk en toegankelijkheid | `tests/e2e/` |
| `security-reviewer` | Beveiliging, privacy en wat er openbaar wordt | niets |
| `docs-writer` | README, handleidingen, bestandsformaat, changelog, TSDoc | documentatie, commentaar in code |

Beoordelen en herstellen zijn bewust gescheiden: `reviewer` meldt, `builder` herstelt, `reviewer` kijkt opnieuw.
Zo keurt niemand zijn eigen werk goed.

## Volgorde per taak

1. De coördinator deelt de mijlpaal op in taken die elk apart te testen zijn.
2. `builder` bouwt één taak.
3. `reviewer` en `tester` controleren tegelijk. `tester` werkt mee zodra er iets op het scherm te zien is.
4. `security-reviewer` controleert ook mee:
   - bij de mijlpalen 0, 2, 5 en 7;
   - bij wijzigingen aan openen, opslaan, exporteren, CSP, afhankelijkheden, Docker of GitHub Actions;
   - vóór elke push naar een publieke plek.
5. De coördinator wacht tot alle controles van deze ronde klaar zijn, beoordeelt de bevindingen en geeft ze in één
   opdracht aan `builder`. Die herstelt wat klopt. Daarna kijkt elke melder opnieuw, alleen naar de eigen bevindingen,
   de wijziging en wat die kan raken.
   Na 3 rondes zonder oplossing gaat het probleem met een voorstel naar Tim.
6. Aan het einde van de mijlpaal werkt `docs-writer` de documentatie bij.
7. De coördinator draait zelf `npm run verify`, controleert de criteria en commit.

## Zuinig met tokens

Bij elke stap wordt het hele gesprek opnieuw gelezen. Een gesprek wordt daardoor per stap duurder naarmate het langer duurt.

- **Eén sessie per afgeronde taak of samenhangende groep taken.** Begin ook voor een los onderwerp een nieuwe sessie.
- **Het plan draagt de kennis over.** Zet voor het einde van een sessie in `docs/plannen/mijlpaal-N.md` wat klaar is,
  welke besluiten zijn genomen en wat de volgende stap is.
- **Lees gericht.** Geef agents hoofdstukken en bestanden, geen hele map. Vraag een kort verslag met bewijs.
- **Modellen:** `docs-writer` draait op Sonnet, de andere agents op het model van de hoofdsessie.
- **Hier wordt niet op bespaard:** test-eerst werken, een onafhankelijke `reviewer` en `npm run verify`.

Verdeling van mijlpaal 7, elk in een eigen sessie: voorbeeldproject, documentatie, Docker en release, eindcontrole
met uitrol.

## Skills

Agents kunnen zelf geen skills aanroepen. Wat ze nodig hebben, staat onder `skills:` in hun bestand en wordt bij de
start geladen. De skills komen uit plugins op de computer van de ontwikkelaar. Ontbreekt er een, dan werkt de agent zonder.

| Wie | Skill | Waarvoor |
|---|---|---|
| `builder` | `svelte:svelte-core-bestpractices`, `svelte:svelte-code-writer` | Svelte 5 schrijven en controleren |
| `builder` | `superpowers:systematic-debugging` | Eerst de oorzaak van een fout vinden |
| `reviewer` | `svelte:svelte-core-bestpractices` | Naslag bij het beoordelen |
| `tester` | `design:accessibility-review` | Nalopen wat axe niet ziet |

De coördinator roept deze skills zelf aan:

| Wanneer | Skill |
|---|---|
| Nieuw gedrag dat nog niet in het ontwerp staat | `superpowers:brainstorming`; het besluit komt in `docs/ontwerp.md` |
| Nieuwe of gewijzigde schermteksten | `design:ux-copy`, voordat `builder` begint |
| Vóór "klaar" en vóór een commit | `superpowers:verification-before-completion` |
| Einde van een mijlpaal die `core`, `platform` of `state` raakt | `code-review` op de diff van die mappen, naast `reviewer` |
| Mijlpaal 7, vóór publicatie | `claude-security:claude-security` op de code voor openen, bewaren en exporteren; `security-reviewer` doet de rest |
| Mijlpaal 7, vóór de uitrol | `engineering:deploy-checklist`, met een stap om terug te gaan naar het vorige image |

- CLAUDE.md, het ontwerp, de vormgeving en deze werkwijze gaan voor op elke skill.
- Plannen staan in `docs/plannen/`, ook als een skill een andere map noemt.
- `builder` blijft de enige die `src/` wijzigt. Gebruik `svelte-file-editor`, `feature-dev` en
  `superpowers:subagent-driven-development` hier niet: die brengen een eigen werkwijze mee.
- Gebruik geen skills die zelf een stijl kiezen, zoals `frontend-design` en `taste-skill`. Het uiterlijk ligt vast.
- Een beveiligingsrapport komt nooit in git; `.gitignore` sluit de map `CLAUDE-SECURITY-*` uit.

## Regels

- **Eén schrijver tegelijk.** Agents die schrijven draaien na elkaar. Uitzondering: `tester` in `tests/e2e/`
  terwijl `reviewer` leest.
- **Een opdracht staat op zichzelf.** Agents kennen het gesprek niet. Noem het doel, de hoofdstukken in het ontwerp,
  de bestanden, de criteria en wat buiten de opdracht valt.
- **Een verslag is geen bewijs.** De coördinator bekijkt de diff en draait de controles zelf. Na een ronde van een agent die
  niets mag wijzigen, laat `git status` zien of dat klopt.
- **Bevindingen** hebben een ernst (blokkerend, belangrijk, klein), bestand en regel, een concreet geval waarin het
  misgaat en een voorstel. Blokkerend en belangrijk worden opgelost; klein mag met een reden blijven staan.
- **Alleen de coördinator** commit. Pushen gebeurt alleen na akkoord van Tim. Agents starten zelf geen andere agents.
- Een besluit dat het ontwerp verandert, gaat via Tim en komt daarna in `docs/ontwerp.md`.
