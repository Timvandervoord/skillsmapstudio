# Plan mijlpaal 8: niveaus standaard alleen lezen

Hoort bij [bouwplan.md](../bouwplan.md) en hoofdstuk 6 (Niveaus) van [ontwerp.md](../ontwerp.md).

## Besluiten van Tim (2027-01-02)

- De app legt niet uit waarom je eerst op Bewerken klikt.
- De bewerkstand wordt niet bewaard.

## Keuzes waar het ontwerp ruimte laat

- Bewerken en Klaar staan op dezelfde plek onder de lijst. Na Bewerken gaan focus en beeld naar het begin van het onderdeel, met
  Nieuw niveau als eerste veld. Na Klaar staat de focus op Bewerken.
- De bewerkstand staat alleen in `LevelsSection.svelte`. Dat onderdeel wordt opnieuw gemaakt bij een ander onderdeel of een andere mapping.
- Om te lezen toont `LevelReader.svelte` nummer en naam als kop, met daaronder alleen de teksten die zijn ingevuld.
- De toegankelijke naam is "Bewerken: Niveaus", omdat het paneel met de specificatie ook een knop Bewerken heeft.
- Een foutmelding bij het onderste niveau staat boven het veld, zodat zij Klaar niet bedekt.
- Een getypte naam die nog niet is toegevoegd, verdwijnt bij Klaar, net als bij een ander onderdeel.
- Ongedaan maken en opnieuw werken ook in de leesstand.

## Tests

- E2e in `levels.spec.ts`: alleen lezen, openen en sluiten met het toetsenbord, en terug naar alleen lezen na een ander onderdeel,
  een andere mapping en verversen. De tests uit mijlpaal 4 kiezen eerst Bewerken.
