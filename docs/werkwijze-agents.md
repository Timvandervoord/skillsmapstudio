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
5. De coördinator beoordeelt de bevindingen. `builder` herstelt wat klopt, daarna kijkt de melder opnieuw.
   Na 3 rondes zonder oplossing gaat het probleem met een voorstel naar Tim.
6. Aan het einde van de mijlpaal werkt `docs-writer` de documentatie bij.
7. De coördinator draait zelf `npm run verify`, controleert de criteria en commit.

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
