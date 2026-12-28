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
  standardLevels: [
    { name: 'Geen' },
    {
      name: 'Basiskennis',
      taskDescription: 'Eenvoud, routine, herhaling',
      personDescription: 'Gesprekspartner, geïnteresseerde, leerling',
    },
    {
      name: 'Basisvaardig',
      taskDescription: 'Routine, juiste standaarden en werkwijzen toepassen',
      personDescription: 'Beginnend professional, vakman, werkt onder begeleiding',
    },
    {
      name: 'Competent',
      taskDescription: 'Minder routine, ervaring vereist, probleemanalyse en oplossing',
      personDescription: 'Ervaren professional, vakman, werkt zelfstandig, vakbekwaam',
    },
    {
      name: 'Ervaren',
      taskDescription:
        'Complex, niet standaard, vereist inzicht, ervaring en afwegingsvaardigheden',
      personDescription: 'Koploper, beoordelaar, meesterschap, servicespecialist',
    },
    {
      name: 'Expert',
      taskDescription:
        'Integratie van kennis en vaardigheden uit meerdere domeinen, innovatief, nieuwe oplossingen',
      personDescription: 'Expert, vernieuwer, instructeur',
    },
  ],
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
