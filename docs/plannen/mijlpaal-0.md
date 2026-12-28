# Plan mijlpaal 0: fundament

Hoort bij [bouwplan.md](../bouwplan.md). De taken gaan op volgorde; na elke taak volgt een beoordeling.

## Taak A: gereedschap en bewaking

- `package.json` met de commando's uit CLAUDE.md, exacte lockfile, Node 24 in `engines` en `.nvmrc`.
- Vite 8, Svelte 5, TypeScript ~6.0 strict (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), ESLint 10,
  Prettier 3, Vitest 5, Playwright met axe.
- ESLint dwingt `ui → state → platform → core` af; alleen `ui` gebruikt `i18n`; geen Svelte of DOM in `core`;
  `{@html}`, `innerHTML` en `eval` zijn verboden. De grenzen hebben een eigen test.
- `scripts/check-public.*` met tests: verboden paden en bestandstypen, en e-mailadressen buiten de toegestane lijst.
  Controleert de git-index, niet alleen de werkmap. Meldt bij een adres de plek, niet het adres.
- Bouwplugin die de CSP uit hoofdstuk 10 als meta-tag in de build zet. Geen bestanden als `data:` in de build,
  want `font-src` staat dat niet toe.

## Taak B: lege app

- `src/ui/styles/`: variabelen uit vormgeving.md op één plek, Barlow 400, 500, 600 en 700.
- `src/ui/`: eiland links met menu, eiland rechts, werkblad, dock, logo en pictogrammen.
- `src/i18n/`: `nl.ts` en `en.ts`, getypeerd. Eerste taal volgt de browser, Engels is de terugval.
- Taalkeuze blijft bewaard in de browser, via een kleine module in `platform`. Werkt ook als opslag geblokkeerd is.
- Het gekozen onderdeel staat in de hash van de URL.
- Knoppen waarvan de functie in een latere mijlpaal komt, zijn zichtbaar maar uitgeschakeld.

## Taak C: publiek

- `.github/workflows/`: `npm ci`, `npm run verify`, `npm audit --omit=dev`; acties op commit-hash, `contents: read`.
- `LICENSE` (MIT), basis-README in het Engels, vermelding van Bootstrap Icons en Barlow.

## Bewijs per criterium

| Criterium | Bewijs |
|---|---|
| `verify` op schone checkout | `git clone` naar een tijdelijke map, `npm ci`, `npx playwright install chromium`, `npm run verify` |
| Svelte in `core` laat lint falen | Test op de ESLint-configuratie en een proef met de hand |
| `check:public` faalt op `context/` | Test in een tijdelijke repository en een proef met `git add -f` |
| Verwantschap met MetroMap Studio | Schermafbeeldingen naast elkaar; Tim beslist |
| Geen CSP-fouten, ook in een submap | E2e tegen de build in de root en in een submap, met controle van de console |
