import { limits } from '../core/limits';
import type { Texts } from './en';

const maximumSize = `${limits.fileBytes / 1024 / 1024} MB`;

export const nl: Texts = {
  madeBy: 'van',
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
    status: {
      new: 'Nog geen wijzigingen',
      saved: 'Opgeslagen in bestand',
      unsaved: 'Niet opgeslagen in bestand',
    },
    export: 'Exporteren',
    help: 'Hulp',
  },
  exportMenu: {
    profile: 'Skillsprofiel afdrukken',
    gaps: 'Gaprapport afdrukken',
    png: 'Spinnenweb als PNG',
    svg: 'Spinnenweb als SVG',
    obstacles: {
      skills: 'Er zijn nog geen skills.',
      roles: 'Er zijn nog geen rollen.',
      ratings: 'Er is nog niets ingeschat.',
      'same-side': 'Van en Naar zijn gelijk.',
      'too-few-skills': 'Hiervoor zijn minstens 3 skills nodig.',
      'too-many-hidden': 'Kies minstens 3 skills voor het spinnenweb.',
    },
  },
  start: {
    loading: 'Bezig met starten…',
    intro: 'Breng in kaart welke skills nodig zijn en welke er al zijn.',
    newMapping: 'Nieuwe mapping',
    openFile: 'Bestand openen',
    example: 'Voorbeeld bekijken',
    storage:
      'Alles blijft in deze browser. De app bewaart je werk hier automatisch, maar de browser kan het zelf wissen. Sla je werk daarom ook op als bestand.',
    storageWithoutAutosave:
      'Alles blijft in deze browser. De app bewaart je werk nu niet automatisch. Sla het daarom op als bestand voordat je deze pagina sluit of ververst.',
    roles: 'Gebruik rollen of persona’s in plaats van namen van mensen.',
    insecure: {
      heading: 'De app werkt niet op dit adres',
      explanation:
        'SkillsMap Studio heeft een beveiligde verbinding nodig. Open de app via een adres dat begint met https://. Beheer je deze site zelf? Zorg dan dat de site via https bereikbaar is.',
    },
  },
  mapping: {
    untitled: 'Naamloze mapping',
    unopened: 'Niet geopende mapping',
    copyOf: 'Kopie van',
    description: 'Breng in kaart welke skills nodig zijn en welke er al zijn.',
    titleLabel: 'Titel van de mapping',
    descriptionLabel: 'Omschrijving van de mapping',
    refused: {
      title: `Een titel mag maximaal ${limits.nameLength} tekens hebben. Je laatste wijziging is niet doorgevoerd.`,
      description: `De omschrijving mag maximaal ${limits.textLength} tekens hebben. Je laatste wijziging is niet doorgevoerd.`,
      size: `Hiermee wordt de mapping groter dan ${maximumSize}, en dan is het bestand niet meer te openen. Je laatste wijziging is niet doorgevoerd. Kort eerst iets in of verwijder iets.`,
    },
  },
  skillList: {
    newName: 'Nieuwe skill',
    add: 'Toevoegen',
    nameLabel: 'Naam van de skill',
    rename: 'Hernoemen',
    moveUp: 'Omhoog',
    moveDown: 'Omlaag',
    remove: 'Verwijderen',
    added: 'is toegevoegd op plek',
    moved: 'staat nu op plek',
    of: 'van',
    removed: 'is verwijderd. Aantal skills:',
  },
  roleList: {
    heading: 'Rollen',
    newName: 'Nieuwe rol',
    add: 'Toevoegen',
    name: 'Naam',
    description: 'Omschrijving',
    remove: 'Verwijderen',
    added: 'is toegevoegd.',
    removed: 'is verwijderd.',
    count: 'Aantal rollen:',
  },
  matrix: {
    label: 'Niveau per skill en rol',
    intro:
      'Kies per skill welk niveau een rol nu heeft (huidig) en welk niveau nodig is (gewenst). Een streepje betekent: nog niet ingeschat.',
    skill: 'Skill',
    sides: { current: 'Huidig', desired: 'Gewenst' },
    unrated: 'nog niet ingeschat',
    show: 'Tonen',
    views: {
      both: 'Huidig en gewenst',
      current: 'Alleen huidig',
      desired: 'Alleen gewenst',
    },
    skip: 'Matrix overslaan',
    needsSkills: 'Er zijn nog geen skills om in te schatten.',
    goToSkills: 'Voeg ze toe bij Skills',
    needsRoles: 'Er zijn nog geen rollen. Voeg er hierboven een toe, zoals “Teamleider”.',
  },
  roleSide: {
    role: 'Rol',
    kind: 'Inschatting',
  },
  profile: {
    intro:
      'Alles wat bij één rol hoort: het niveau per skill en alle leeruitkomsten tot en met dat niveau. Wat nog ontbreekt, zie je bij Gapanalyse.',
    needs: {
      skills: { reason: 'Er zijn nog geen skills.', link: 'Voeg ze toe bij Skills' },
      roles: { reason: 'Er zijn nog geen rollen.', link: 'Voeg ze toe bij Mapping' },
    },
    of: 'Profiel van',
    noneRated: 'Voor deze keuze is nog geen enkele skill ingeschat.',
    unratedSkills: {
      one: 'skill is nog niet ingeschat.',
      other: 'skills zijn nog niet ingeschat.',
    },
    chart: {
      summary: 'Toont het niveau per skill.',
      unratedGap: 'De lijn heeft een gat bij een skill die nog niet is ingeschat.',
      tooFewSkills:
        'Voor een spinnenweb zijn minstens 3 skills nodig. De lijst toont de niveaus wel.',
      chooseHint: 'In de lijst staan altijd alle skills.',
    },
    skills: 'Niveau en leeruitkomsten per skill',
    hint: 'Klik op het pijltje om de leeruitkomsten te zien, of op de naam om de specificatie te openen.',
    noOutcomes: 'Deze skill heeft nog geen leeruitkomsten.',
    noOutcomesToLevel: 'Deze skill heeft geen leeruitkomsten tot en met dit niveau.',
    whyWithoutLevel: 'Zonder niveau is niet bekend of deze leeruitkomsten bij dit profiel horen.',
  },
  radarChart: {
    heading: 'Spinnenweb',
    savePng: 'PNG downloaden',
    saveSvg: 'SVG downloaden',
    failures: {
      'image-failed':
        'De afbeelding kon niet worden gemaakt. Er is niets gedownload. Probeer het opnieuw.',
      'write-failed': 'De download kon niet beginnen. Probeer het opnieuw.',
    },
    scrollLabel: 'Spinnenweb, om opzij te scrollen',
    levels: 'Niveaus',
    of: 'van',
    skills: 'skills',
    tooManyHidden:
      'Voor een spinnenweb zijn minstens 3 skills nodig. Kies hieronder welke je wilt zien.',
    crowded:
      'Met zoveel skills is het spinnenweb lastig te lezen. Laat hieronder skills weg die je nu niet nodig hebt.',
    choose: 'Skills in het spinnenweb',
    showAll: 'Alles tonen',
    hideAll: 'Alles weglaten',
  },
  gapAnalysis: {
    intro:
      'Vergelijk wat een rol nu kan met wat nodig is, voor dezelfde rol of voor een andere. Je ziet per skill de gap en de leeruitkomsten die nog ontbreken. Alles wat bij één rol hoort, staat bij Skillsprofiel.',
    needs: {
      skills: {
        reason: 'Er zijn nog geen skills om te vergelijken.',
        link: 'Voeg ze toe bij Skills',
      },
      roles: {
        reason: 'Er zijn nog geen rollen om te vergelijken.',
        link: 'Voeg ze toe bij Mapping',
      },
      ratings: { reason: 'Er is nog niets ingeschat.', link: 'Kies niveaus bij Mapping' },
    },
    from: 'Van',
    to: 'Naar',
    sameSide:
      'Van en Naar zijn nu gelijk, dus er is niets te vergelijken. Kies bij een van beide een andere rol of inschatting.',
    total: 'Totale gap:',
    totalUnknown: 'nog niet bekend',
    levels: { one: 'niveau', other: 'niveaus' },
    allRated: 'Alle skills zijn ingeschat.',
    noneRated: 'Geen enkele skill is aan beide kanten ingeschat.',
    unratedSkills: {
      one: 'skill is nog niet ingeschat en telt niet mee.',
      other: 'skills zijn nog niet ingeschat en tellen niet mee.',
    },
    chart: {
      summary: 'Vergelijkt het niveau per skill.',
      unratedGap: 'Een lijn heeft een gat bij een skill die nog niet is ingeschat.',
      tooFewSkills:
        'Voor een spinnenweb zijn minstens 3 skills nodig. De tabel toont de uitkomst wel.',
      chooseHint: 'De tabel en de totale gap blijven altijd over alle skills gaan.',
    },
    table: 'Gap per skill',
    hint: 'Kies een skill om de specificatie te openen.',
    order: 'Volgorde',
    orders: { skills: 'Zoals in de skillslijst', gap: 'Grootste gap eerst' },
    skill: 'Skill',
    gap: 'Gap',
    unknownGap: 'niet bekend',
    status: 'Status',
    statuses: {
      gap: 'Nog niet behaald',
      met: 'Behaald',
      surplus: 'Hoger dan nodig',
      unrated: 'Niet ingeschat',
    },
    unratedLevel: 'Nog niet ingeschat',
    missing: 'Ontbrekende leeruitkomsten',
    withoutLevel: 'Zonder niveau',
    whyWithoutLevel: 'Zonder niveau is niet bekend of deze leeruitkomsten nodig zijn.',
    noneMissing: 'Bij deze gap ontbreken geen leeruitkomsten met een niveau.',
    noGaps: 'Geen enkele ingeschatte skill heeft een gap. Er ontbreken dus geen leeruitkomsten.',
    missingUnknown:
      'Welke leeruitkomsten ontbreken, is pas te zien als een skill aan beide kanten is ingeschat.',
  },
  reports: {
    profile: 'Skillsprofiel',
    gaps: 'Gaprapport',
    print: 'Afdrukken',
    date: 'Datum',
    tooFewSkills: 'Er is geen spinnenweb, want daarvoor zijn minstens 3 skills nodig.',
    tooManyHidden:
      'Er is geen spinnenweb, want er zijn minder dan 3 skills voor gekozen. Er zijn er minstens 3 nodig.',
  },
  levelList: {
    edit: 'Bewerken',
    done: 'Klaar',
    intro: 'Een niveau zegt hoe goed iemand een skill beheerst, van laag (0) naar hoog.',
    level: 'Niveau',
    name: 'Naam',
    taskDescription: 'Kenmerken taak of handeling',
    personDescription: 'Typering persoon',
    moveUp: 'Omhoog',
    moveDown: 'Omlaag',
    remove: 'Verwijderen',
    newName: 'Nieuw niveau',
    place: 'Plek',
    add: 'Toevoegen',
    newPlace: {
      top: 'Bovenaan, boven',
      between: 'Tussen',
      and: 'en',
      bottom: 'Onderaan, onder',
      lowest: 'Het nieuwe niveau wordt het laagste.',
      higherNumber: {
        one: 'niveau krijgt een hoger nummer.',
        other: 'niveaus krijgen een hoger nummer.',
      },
      effect:
        'Inschattingen houden hun niveau. Gaps groeien een stap als het nieuwe niveau tussen het huidige en het gewenste niveau komt.',
    },
    added: 'is toegevoegd met nummer',
    moved: 'heeft nu nummer',
    removed: 'is verwijderd.',
    count: 'Aantal niveaus:',
  },
  specification: {
    label: 'Specificatie',
    edit: 'Bewerken',
    done: 'Klaar',
    close: 'Sluiten',
    empty:
      'Nog geen specificatie. Kies Bewerken om een omschrijving en leeruitkomsten toe te voegen.',
    name: 'Naam',
    description: 'Omschrijving',
    outcomes: 'Leeruitkomsten',
    untitled: 'Leeruitkomst zonder titel',
    title: 'Titel',
    level: 'Niveau',
    noLevel: 'Geen niveau',
    addOutcome: 'Leeruitkomst toevoegen',
    removeOutcome: 'Leeruitkomst verwijderen',
    rows: 'Regels',
    row: 'Regel',
    addRow: 'Regel toevoegen',
    removeRow: 'Regel verwijderen',
    showExtra: 'Toon vervoeging (zoals “op” in “haalt op”) en regeleisen',
    noRows: 'Nog geen regels.',
    noSentence: 'Nog geen zin',
    type: 'Type',
    types: {
      responsibility: { letter: 'R', name: 'Verantwoordelijkheid' },
      skill: { letter: 'V', name: 'Vaardigheid' },
      knowledge: { letter: 'K', name: 'Kennis' },
    },
    columns: {
      verb: 'Werkwoord',
      object: 'Onderwerp',
      verbParticle: 'Vervoeging',
      preposition: 'Voorzetsel',
      context: 'Context',
      requirement: 'Regeleisen',
    },
    changes: {
      outcomeAdded: 'Leeruitkomst toegevoegd. Aantal leeruitkomsten:',
      outcomeRemoved: 'Leeruitkomst verwijderd. Aantal leeruitkomsten:',
      rowAdded: 'Regel toegevoegd. Aantal regels:',
      rowRemoved: 'Regel verwijderd. Aantal regels:',
    },
  },
  refusals: {
    blankName: 'Vul een naam in. Die is verplicht.',
    nameTooLong: `Dit is te lang. Een naam of titel mag maximaal ${limits.nameLength} tekens hebben.`,
    textTooLong: `Dit is te lang. Deze tekst mag maximaal ${limits.textLength} tekens hebben.`,
    tooMany: {
      level: `Een mapping mag maximaal ${limits.levels} niveaus hebben. Verwijder er eerst een om een ander toe te voegen.`,
      skill: `Een mapping mag maximaal ${limits.skills} skills hebben. Verwijder er eerst een om een andere toe te voegen.`,
      role: `Een mapping mag maximaal ${limits.roles} rollen hebben. Verwijder er eerst een om een andere toe te voegen.`,
      outcome: `Een skill mag maximaal ${limits.outcomesPerSkill} leeruitkomsten hebben. Verwijder er eerst een om een andere toe te voegen.`,
      row: `Een leeruitkomst mag maximaal ${limits.rowsPerOutcome} regels hebben. Verwijder er eerst een om een andere toe te voegen.`,
    },
    oldNameReturns: 'Verlaat je het veld, dan komt de oude naam terug.',
    nameReturns: 'Verlaat je het veld, dan komt de laatste geldige naam terug.',
    textReturns: 'Verlaat je het veld, dan komt de laatste geldige tekst terug.',
    tooFewLevels: `Een mapping heeft minimaal ${limits.minimumLevels} niveaus nodig.`,
    lowestLevel:
      'Een leeruitkomst op het laagste niveau kan nooit ontbreken. Kies daarom een hoger niveau.',
    levelInUse: 'Dit niveau is in gebruik. Kies eerst een niveau dat ervoor in de plaats komt.',
    busy: 'Er is niets veranderd, omdat er nog een andere actie loopt, zoals opslaan. Probeer het zo opnieuw.',
  },
  broken: {
    heading: 'Dit onderdeel kan niet worden getoond',
    work: 'Er ging iets mis bij het tonen van je mapping. Je werk staat nog in de app.',
    advice: 'Sla het op als bestand of kies een ander onderdeel.',
  },
  notices: {
    label: 'Meldingen',
    'other-tab':
      'SkillsMap Studio staat al open in een ander tabblad, en alleen dat tabblad bewaart werk automatisch. Wat je hier doet, ben je kwijt als je deze pagina sluit of ververst zonder het op te slaan als bestand. Is het andere tabblad dicht? Sla dan eerst op en laad daarna deze pagina opnieuw.',
    'no-tab-lock':
      'Deze browser kan niet zien of de app ook in een ander tabblad openstaat. Daarom wordt je werk niet automatisch bewaard. Sla het op als bestand.',
    'off-until-reload':
      'Je werk wordt niet automatisch bewaard. De browser gaf geen toegang tot zijn opslag, of kon niet openen wat daarin stond. Sla je werk op als bestand. Laad daarna de pagina opnieuw om het nog eens te proberen.',
    full: 'De opslag van je browser is vol. Je laatste wijzigingen zijn daardoor niet automatisch bewaard. Sla je werk op als bestand.',
    unavailable:
      'De browser kon je laatste wijzigingen niet automatisch bewaren. Sla je werk op als bestand. De app probeert het na je volgende wijziging opnieuw.',
    nearSizeLimit: `Je mapping is bijna ${maximumSize}. Groter kan de app niet openen. Wijzigingen die daar overheen gaan, worden geweigerd. Kort iets in of verwijder iets om ruimte te maken.`,
  },
  dialogs: {
    cancel: 'Annuleren',
    close: 'Sluiten',
    remove: 'Verwijderen',
    has: 'heeft',
    and: 'en',
    counts: {
      outcomes: { one: 'leeruitkomst', other: 'leeruitkomsten' },
      ratings: { one: 'inschatting', other: 'inschattingen' },
    },
    description: 'een omschrijving',
    unsavedWork: {
      heading: 'Wil je je mapping eerst opslaan?',
      replace:
        'Deze mapping heeft wijzigingen die nog niet in een bestand staan. Sla je niet op, dan verdwijnt de mapping uit de app.',
      copy: 'Deze mapping heeft wijzigingen die nog niet in een bestand staan. De kopie neemt alles over en gaat open in de app. Sla je niet eerst op, dan staan de wijzigingen alleen in de kopie.',
      save: 'Opslaan',
      discard: 'Niet opslaan',
    },
    openWarnings: {
      file: {
        heading: 'Wil je dit bestand openen?',
        'newer-minor-version':
          'Het bestand is gemaakt met een nieuwere versie van SkillsMap Studio. Sla je het hier op, dan wordt het een bestand van deze versie.',
        'unknown-fields':
          'In het bestand staan gegevens die deze versie niet kent. Je ziet ze hier niet, en ze verdwijnen uit het bestand als je hier opslaat.',
      },
      browser: {
        heading: 'Wil je de mapping openen die de browser heeft bewaard?',
        'newer-minor-version': 'Deze is gemaakt met een nieuwere versie van SkillsMap Studio.',
        'unknown-fields':
          'Er staan gegevens in die deze versie niet kent. Die verdwijnen als je de mapping hier opent. Kies je Annuleren, dan kun je eerst alles als bestand opslaan.',
      },
      open: 'Openen',
    },
    chooseFile: {
      heading: 'Kies een bestand',
      body: 'De browser vraagt nog één klik voordat je het bestand kunt kiezen dat je wilt openen. Er is nog niets veranderd.',
      choose: 'Bestand kiezen',
    },
    saveFailed: {
      heading: 'Je mapping is niet opgeslagen',
      'not-allowed': 'De browser mag het bestand niet schrijven.',
      'write-failed':
        'Het bestand kon niet worden geschreven. Misschien is de schijf vol of is het bestand verplaatst.',
      'same-file':
        'In het bestand staat nog de oude inhoud. Je werk staat nog in de app. Sla het op een andere plek op.',
      'new-place':
        'Je werk staat nog in de app. Koos je een bestaand bestand? Dan kan dat nu leeg zijn. Sla voor de zekerheid opnieuw op.',
      saveElsewhere: 'Op een andere plek opslaan',
      saveAgain: 'Opnieuw opslaan',
    },
    removeSkill: {
      heading: 'Wil je deze skill verwijderen?',
      undo: 'Dat verdwijnt samen met de skill. Met Ongedaan maken zet je alles terug.',
    },
    removeOutcome: {
      heading: 'Wil je deze leeruitkomst verwijderen?',
      untitled: 'Deze leeruitkomst',
      rows: { one: 'regel met tekst', other: 'regels met tekst' },
      undo: 'Dat verdwijnt samen met de leeruitkomst. Met Ongedaan maken zet je alles terug.',
    },
    removeRole: {
      heading: 'Wil je deze rol verwijderen?',
      undo: 'Dat verdwijnt samen met de rol. Met Ongedaan maken zet je alles terug.',
    },
    changeLevel: {
      onLowest: {
        one: 'leeruitkomst komt op het laagste niveau terecht en verschijnt daardoor nooit als ontbrekend in de gapanalyse.',
        other:
          'leeruitkomsten komen op het laagste niveau terecht en verschijnen daardoor nooit als ontbrekend in de gapanalyse.',
      },
      noneOnLowest: 'Er komen geen leeruitkomsten bij op het laagste niveau.',
      undo: 'Met Ongedaan maken zet je alles terug.',
    },
    moveLevel: {
      heading: 'Wil je dit niveau verplaatsen?',
      goes: 'gaat van',
      to: 'naar',
      used: 'Deze niveaus zijn gekozen bij',
      keeps: {
        one: 'Die houdt hetzelfde niveau, maar krijgt een ander nummer.',
        other: 'Die houden hun niveau, maar krijgen een ander nummer.',
      },
      gaps: 'Daardoor kunnen gaps veranderen.',
      move: 'Verplaatsen',
    },
    removeLevel: {
      heading: 'Wil je dit niveau verwijderen?',
      unused: 'is niet in gebruik, maar zonder dit niveau wordt het niveau erboven het laagste.',
      used: 'is in gebruik bij',
      nextLowest: 'Zonder dit niveau wordt het niveau erboven het laagste.',
      replace: 'Kies het niveau dat ervoor in de plaats komt. Alles gaat daarheen.',
      replacement: 'Vervangend niveau',
      choose: 'Kies een niveau',
      missing: 'Kies eerst een vervangend niveau. Zonder keuze kan dit niveau niet weg.',
    },
    unreadableDocument: {
      heading: 'De mapping die de browser heeft bewaard, is niet geopend',
      unsaved:
        'Deze versie van de app kan die niet of niet helemaal openen. De mapping staat nog wel in de browser. Sla de inhoud eerst op als bestand, dan raak je niets kwijt. Daarna kun je opnieuw beginnen.',
      saved:
        'De inhoud is opgeslagen als bestand. Controleer of je het kunt vinden. Begin je opnieuw, dan vervangt je volgende mapping wat de browser heeft bewaard.',
      use: 'Je kunt later proberen het bestand te openen in een nieuwere versie van de app, of er iemand naar laten kijken. Het is niet zeker dat dat lukt.',
      absent:
        'Wat de browser heeft bewaard, is geen mapping. Er staat ook geen tekst in om op te slaan. Je kunt opnieuw beginnen.',
      failed:
        'Opslaan is niet gelukt. Probeer het opnieuw, of ga door zonder automatisch bewaren. Dan blijft de inhoud in de browser staan. Koos je een bestaand bestand, dan kan dat nu leeg zijn.',
      saveText: 'Inhoud opslaan',
      saveTextAgain: 'Inhoud nog eens opslaan',
      startOver: 'Opnieuw beginnen',
      withoutAutosave: 'Doorgaan zonder automatisch bewaren',
    },
    openFailed: {
      heading: 'Het bestand is niet geopend',
      place: 'Waar:',
      work: 'Je mapping staat nog in de app en is niet veranderd.',
      causes: {
        'too-large': `Het bestand is groter dan ${maximumSize}. Meer kan de app niet openen. Kies een kleiner bestand.`,
        'invalid-encoding':
          'Dit is geen bestand van SkillsMap Studio. Kies een bestand waarvan de naam eindigt op .skillsmap.json.',
        'not-allowed':
          'De browser gaf geen toestemming om het bestand te openen. Probeer het opnieuw.',
        'read-failed':
          'Het bestand kon niet worden gelezen. Controleer of het nog bestaat en of je het mag openen, en probeer het opnieuw.',
        'invalid-json':
          'Het bestand is beschadigd of niet compleet, of het is geen bestand van SkillsMap Studio. Kies een ander bestand of een eerdere versie van dit bestand.',
        'wrong-format':
          'Dit is geen bestand van SkillsMap Studio. Kies een bestand waarvan de naam eindigt op .skillsmap.json.',
        'invalid-version':
          'In het bestand staat niet goed met welke versie het is gemaakt. Kies een eerdere versie van dit bestand.',
        'newer-version':
          'Het bestand is gemaakt met een nieuwere versie van SkillsMap Studio, die deze versie niet kan lezen. Open het met de nieuwste versie van de app.',
        'unsupported-version':
          'Het bestand is gemaakt met een oude versie die de app niet meer kan lezen. Kies een nieuwere versie van dit bestand.',
        'invalid-value':
          'In het bestand ontbreekt iets, of er staat iets in wat niet kan. Kies een eerdere versie van dit bestand.',
        'invalid-id':
          'Een interne code in het bestand klopt niet. Kies een eerdere versie van dit bestand.',
        'blank-name': 'Een naam in het bestand is leeg. Kies een eerdere versie van dit bestand.',
        'text-too-long':
          'Een tekst in het bestand is langer dan de app toestaat. Kies een eerdere versie van dit bestand.',
        'too-few': `Er staan minder dan ${limits.minimumLevels} niveaus in het bestand. Kies een eerdere versie van dit bestand.`,
        'too-many':
          'Een lijst in het bestand is langer dan de app toestaat. Kies een eerdere versie van dit bestand.',
        'duplicate-id':
          'Twee onderdelen van het bestand hebben dezelfde interne code. Kies een eerdere versie van dit bestand.',
        'unknown-level':
          'Het bestand verwijst naar een niveau dat er niet in staat. Kies een eerdere versie van dit bestand.',
        'unknown-skill':
          'Het bestand heeft een inschatting voor een skill die er niet in staat. Kies een eerdere versie van dit bestand.',
      },
    },
    imageFailed: 'De afbeelding is niet gedownload',
    copyTooLarge: {
      heading: 'De kopie is niet gemaakt',
      body: `De kopie zou groter worden dan ${maximumSize}, omdat de titel langer wordt. Je mapping staat nog in de app en is niet veranderd. Kort iets in of verwijder iets en probeer het opnieuw.`,
    },
  },
  places: {
    items: {
      levels: 'niveau',
      skills: 'skill',
      outcomes: 'leeruitkomst',
      rows: 'regel',
      roles: 'rol',
    },
    fields: {
      levels: 'de lijst met niveaus',
      skills: 'de lijst met skills',
      outcomes: 'de leeruitkomsten',
      rows: 'de regels',
      roles: 'de lijst met rollen',
      ratings: 'de inschattingen',
      current: 'het huidige niveau van een skill',
      desired: 'het gewenste niveau van een skill',
      id: 'de interne code',
      name: 'de naam',
      title: 'de titel',
      description: 'de omschrijving',
      createdAt: 'de datum waarop het is gemaakt',
      updatedAt: 'de datum van de laatste wijziging',
      taskDescription: 'de kenmerken van de taak',
      personDescription: 'de typering van de persoon',
      levelId: 'het niveau',
      type: 'het type',
      verb: 'het werkwoord',
      object: 'het onderwerp',
      preposition: 'het voorzetsel',
      context: 'de context',
      verbParticle: 'het losse deel van het werkwoord',
      requirement: 'de regeleisen',
    },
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
      empty: 'Nog geen skills. Voeg hieronder de eerste toe, zoals “Klachten afhandelen”.',
    },
    mapping: {
      name: 'Mapping',
    },
    profile: {
      name: 'Skillsprofiel',
    },
    gaps: {
      name: 'Gapanalyse',
    },
    levels: {
      name: 'Niveaus',
    },
  },
};
