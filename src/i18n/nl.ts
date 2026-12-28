import type { Texts } from './en';

export const nl: Texts = {
  menu: {
    label: 'Menu',
    newMapping: 'Nieuw',
    openFile: 'Openen',
    makeCopy: 'Kopie maken',
    example: 'Voorbeeld',
    manual: 'Handleiding',
    sourceCode: 'Broncode',
    licenses: 'Licenties',
    opensInNewTab: '(opent in een nieuw tabblad)',
    language: 'Taal',
    version: 'Versie',
  },
  actions: {
    label: 'Acties',
    undo: 'Ongedaan maken',
    redo: 'Opnieuw',
    save: 'Opslaan',
    export: 'Exporteren',
    help: 'Hulp',
  },
  mapping: {
    untitled: 'Naamloze mapping',
    description: 'Breng in kaart welke skills nodig zijn en welke er al zijn.',
  },
  sections: {
    label: 'Onderdelen',
    skills: {
      name: 'Skills',
      empty: 'Nog geen skills. Hier komt de lijst met alle skills van de mapping.',
    },
    mapping: {
      name: 'Mapping',
      empty: 'Nog niets om in te schatten. Hier komt per skill en rol het niveau te staan.',
    },
    profile: {
      name: 'Skillsprofiel',
      empty: 'Nog geen profiel. Hier komen de niveaus te staan die bij één rol horen.',
    },
    gaps: {
      name: 'Gapanalyse',
      empty:
        'Nog niets om te vergelijken. Hier komt het verschil tussen het huidige en het gewenste niveau.',
    },
    levels: {
      name: 'Niveaus',
      empty: 'Nog geen niveaus. Hier komen de niveaus te staan, van hoog naar laag.',
    },
  },
};
