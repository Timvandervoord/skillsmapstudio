import { limits } from '../core/limits';
import type { LevelTexts } from '../core/skills-map';

const maximumSize = `${limits.fileBytes / 1024 / 1024} MB`;

/** The levels that a new mapping starts with, from low to high. */
const standardLevels: LevelTexts[] = [
  { name: 'None' },
  {
    name: 'Basic knowledge',
    taskDescription: 'Simplicity, routine, repetition',
    personDescription: 'Conversation partner, interested person, learner',
  },
  {
    name: 'Basic skills',
    taskDescription: 'Routine, applying the right standards and working methods',
    personDescription: 'Starting professional, skilled worker, works under supervision',
  },
  {
    name: 'Competent',
    taskDescription: 'Less routine, requires experience, problem analysis and solving',
    personDescription:
      'Experienced professional, skilled worker, works independently, fully qualified',
  },
  {
    name: 'Experienced',
    taskDescription:
      'Complex, non-standard, requires insight, experience and the ability to weigh options',
    personDescription: 'Front runner, assessor, mastery, service specialist',
  },
  {
    name: 'Expert',
    taskDescription:
      'Integration of knowledge and skills from multiple domains, innovative, new solutions',
    personDescription: 'Expert, innovator, instructor',
  },
];

export const en = {
  /** Stands before the name of the brand. */
  madeBy: 'by',
  menu: {
    label: 'Menu',
    newMapping: 'New',
    openFile: 'Open',
    makeCopy: 'Make a copy',
    example: 'Example',
    manual: 'Manual',
    sourceCode: 'Source code',
    licenses: 'Licenses',
    opensInNewTab: '(opens in a new tab)',
    language: 'Language',
    version: 'Version',
  },
  actions: {
    label: 'Actions',
    undo: 'Undo',
    redo: 'Redo',
    save: 'Save',
    status: {
      new: 'No changes yet',
      saved: 'Saved in a file',
      unsaved: 'Not saved in a file',
    },
    export: 'Export',
    help: 'Help',
  },
  exportMenu: {
    profile: 'Print skills profile',
    gaps: 'Print gap report',
    png: 'Radar chart as PNG',
    svg: 'Radar chart as SVG',
    /** Why something in the menu is not available. */
    obstacles: {
      skills: 'There are no skills yet.',
      roles: 'There are no roles yet.',
      ratings: 'Nothing is rated yet.',
      'same-side': 'From and To are the same.',
      'too-few-skills': 'This needs at least 3 skills.',
      'too-many-hidden': 'Choose at least 3 skills for the radar chart.',
    },
  },
  start: {
    loading: 'Starting…',
    intro: 'Map which skills are needed and which are already there.',
    newMapping: 'New mapping',
    openFile: 'Open a file',
    example: 'View the example',
    storage:
      'Everything stays in this browser. The app keeps your work here automatically, but the browser can delete it. So save your work as a file too.',
    storageWithoutAutosave:
      'Everything stays in this browser. The app does not keep your work automatically now. So save it as a file before you close or reload this page.',
    roles: 'Use roles or personas instead of the names of people.',
    insecure: {
      heading: 'The app does not work at this address',
      explanation:
        'SkillsMap Studio needs a secure connection. Open the app at an address that starts with https://. Do you manage this site? Then make it available over https.',
    },
  },
  mapping: {
    untitled: 'Untitled mapping',
    unopened: 'Unopened mapping',
    copyOf: 'Copy of',
    description: 'Map which skills are needed and which are already there.',
    titleLabel: 'Title of the mapping',
    descriptionLabel: 'Description of the mapping',
    refused: {
      title: `A title can have up to ${limits.nameLength} characters. Your last change was not made.`,
      description: `The description can have up to ${limits.textLength} characters. Your last change was not made.`,
      size: `This would make the mapping larger than ${maximumSize}, and then the file could not be opened again. Your last change was not made. Shorten or remove something first.`,
    },
  },
  skillList: {
    newName: 'New skill',
    add: 'Add',
    nameLabel: 'Name of the skill',
    rename: 'Rename',
    moveUp: 'Move up',
    moveDown: 'Move down',
    remove: 'Remove',
    // These follow the name of the skill, and a number comes after them.
    added: 'was added at position',
    moved: 'is now at position',
    of: 'of',
    removed: 'was removed. Number of skills:',
  },
  roleList: {
    heading: 'Roles',
    newName: 'New role',
    add: 'Add',
    name: 'Name',
    description: 'Description',
    remove: 'Remove',
    // These follow the name of the role. The number of roles comes after the last one.
    added: 'was added.',
    removed: 'was removed.',
    count: 'Number of roles:',
  },
  /** The table with a level for each skill and role. */
  matrix: {
    label: 'Level for each skill and role',
    intro:
      'For each skill, choose the level a role has now (current) and the level it needs (desired). A dash means: not rated yet.',
    skill: 'Skill',
    sides: { current: 'Current', desired: 'Desired' },
    unrated: 'not rated yet',
    show: 'Show',
    views: {
      both: 'Current and desired',
      current: 'Only current',
      desired: 'Only desired',
    },
    skip: 'Skip the matrix',
    needsSkills: 'There are no skills to rate yet.',
    goToSkills: 'Add them under Skills',
    needsRoles: 'There are no roles yet. Add one above, such as “Team leader”.',
  },
  /** The fields to choose a role and a kind of rating. */
  roleSide: {
    role: 'Role',
    kind: 'Rating',
  },
  profile: {
    intro:
      'Everything that belongs to one role: the level for each skill and all learning outcomes up to that level. See Gap analysis for what is still missing.',
    needs: {
      skills: { reason: 'There are no skills yet.', link: 'Add them under Skills' },
      roles: { reason: 'There are no roles yet.', link: 'Add them under Mapping' },
    },
    of: 'Profile of',
    noneRated: 'No skill is rated yet for this choice.',
    /** These follow a number. */
    unratedSkills: { one: 'skill is not rated yet.', other: 'skills are not rated yet.' },
    chart: {
      summary: 'Shows the level for each skill.',
      unratedGap: 'The line has a gap at a skill that is not rated yet.',
      tooFewSkills: 'A radar chart needs at least 3 skills. The list does show the levels.',
      chooseHint: 'The list always has all skills.',
    },
    skills: 'Level and learning outcomes for each skill',
    hint: 'Click the arrow to see the learning outcomes, or the name to open the specification.',
    noOutcomes: 'This skill has no learning outcomes yet.',
    noOutcomesToLevel: 'This skill has no learning outcomes up to and including this level.',
    whyWithoutLevel:
      'Without a level, it is not known whether these learning outcomes belong to this profile.',
  },
  /** What the radar charts of all sections share. */
  radarChart: {
    heading: 'Radar chart',
    savePng: 'Download PNG',
    saveSvg: 'Download SVG',
    failures: {
      'image-failed': 'The image could not be made. Nothing was downloaded. Try again.',
      'write-failed': 'The download could not start. Try again.',
    },
    scrollLabel: 'Radar chart, scrolls sideways',
    levels: 'Levels',
    of: 'of',
    skills: 'skills',
    tooManyHidden:
      'A radar chart needs at least 3 skills. Choose below which ones you want to see.',
    crowded:
      'With this many skills, the radar chart is hard to read. Leave out the skills below that you do not need now.',
    choose: 'Skills in the radar chart',
    showAll: 'Show all',
    hideAll: 'Hide all',
  },
  gapAnalysis: {
    intro:
      'Compare what a role can do now with what is needed, for the same role or another one. For each skill you see the gap and the learning outcomes that are still missing. See Skills profile for everything that belongs to one role.',
    needs: {
      skills: { reason: 'There are no skills to compare yet.', link: 'Add them under Skills' },
      roles: { reason: 'There are no roles to compare yet.', link: 'Add them under Mapping' },
      ratings: { reason: 'Nothing is rated yet.', link: 'Choose levels under Mapping' },
    },
    from: 'From',
    to: 'To',
    sameSide:
      'From and To are the same now, so there is nothing to compare. Choose another role or rating for one of them.',
    total: 'Total gap:',
    totalUnknown: 'not known yet',
    levels: { one: 'level', other: 'levels' },
    allRated: 'All skills are rated.',
    noneRated: 'No skill is rated on both sides.',
    unratedSkills: {
      one: 'skill is not rated yet and does not count.',
      other: 'skills are not rated yet and do not count.',
    },
    chart: {
      summary: 'Compares the level for each skill.',
      unratedGap: 'A line has a gap at a skill that is not rated yet.',
      tooFewSkills: 'A radar chart needs at least 3 skills. The table does show the outcome.',
      chooseHint: 'The table and the total gap are always about all skills.',
    },
    table: 'Gap for each skill',
    hint: 'Choose a skill to open its specification.',
    order: 'Order',
    orders: { skills: 'As in the skills list', gap: 'Largest gap first' },
    skill: 'Skill',
    gap: 'Gap',
    unknownGap: 'not known',
    status: 'Status',
    statuses: {
      gap: 'Not met yet',
      met: 'Met',
      surplus: 'Higher than needed',
      unrated: 'Not rated',
    },
    unratedLevel: 'Not rated yet',
    missing: 'Missing learning outcomes',
    withoutLevel: 'Without a level',
    whyWithoutLevel: 'Without a level, it is not known whether these learning outcomes are needed.',
    noneMissing: 'No learning outcomes with a level are missing for this gap.',
    noGaps: 'No rated skill has a gap, so no learning outcomes are missing.',
    missingUnknown:
      'Which learning outcomes are missing only shows once a skill is rated on both sides.',
  },
  /** On paper. The first two also name the file. */
  reports: {
    profile: 'Skills profile',
    gaps: 'Gap report',
    print: 'Print',
    date: 'Date',
    tooFewSkills: 'There is no radar chart, because it needs at least 3 skills.',
    tooManyHidden:
      'There is no radar chart, because fewer than 3 skills are chosen for it. It needs at least 3.',
  },
  levelList: {
    edit: 'Edit',
    done: 'Done',
    intro: 'A level tells how well someone masters a skill, from low (0) to high.',
    level: 'Level',
    name: 'Name',
    taskDescription: 'Characteristics of the task',
    personDescription: 'Typical profile',
    moveUp: 'Move up',
    moveDown: 'Move down',
    remove: 'Remove',
    newName: 'New level',
    place: 'Place',
    add: 'Add',
    newPlace: {
      // The numbers and names of the levels around the place come after and between these.
      top: 'At the top, above',
      between: 'Between',
      and: 'and',
      bottom: 'At the bottom, below',
      lowest: 'The new level becomes the lowest.',
      /** These follow a number. */
      higherNumber: {
        one: 'level gets a higher number.',
        other: 'levels get a higher number.',
      },
      effect:
        'Ratings keep their level. Gaps grow by one step if the new level comes between the current and the desired level.',
    },
    // These follow the name of the level. A number comes after the first two and after the last.
    added: 'was added with number',
    moved: 'now has number',
    removed: 'was removed.',
    count: 'Number of levels:',
  },
  /** The panel with everything about one skill. */
  specification: {
    label: 'Specification',
    edit: 'Edit',
    done: 'Done',
    close: 'Close',
    empty: 'No specification yet. Choose Edit to add a description and learning outcomes.',
    name: 'Name',
    description: 'Description',
    outcomes: 'Learning outcomes',
    untitled: 'Learning outcome without a title',
    title: 'Title',
    level: 'Level',
    noLevel: 'No level',
    addOutcome: 'Add a learning outcome',
    removeOutcome: 'Remove learning outcome',
    rows: 'Rows',
    row: 'Row',
    addRow: 'Add a row',
    removeRow: 'Remove row',
    showExtra: 'Show verb particle (such as “up” in “picks up”) and requirements',
    noRows: 'No rows yet.',
    noSentence: 'No sentence yet',
    type: 'Type',
    types: {
      responsibility: { letter: 'R', name: 'Responsibility' },
      skill: { letter: 'S', name: 'Skill' },
      knowledge: { letter: 'K', name: 'Knowledge' },
    },
    columns: {
      verb: 'Verb',
      object: 'Object',
      verbParticle: 'Verb particle',
      preposition: 'Preposition',
      context: 'Context',
      requirement: 'Requirements',
    },
    /** What screen readers announce. A number comes after it. */
    changes: {
      outcomeAdded: 'Learning outcome added. Number of learning outcomes:',
      outcomeRemoved: 'Learning outcome removed. Number of learning outcomes:',
      rowAdded: 'Row added. Number of rows:',
      rowRemoved: 'Row removed. Number of rows:',
    },
  },
  /** Why the app did not make a change. */
  refusals: {
    blankName: 'Enter a name. It is required.',
    nameTooLong: `This is too long. A name or title can have at most ${limits.nameLength} characters.`,
    textTooLong: `This is too long. This text can have at most ${limits.textLength} characters.`,
    tooMany: {
      level: `A mapping can have at most ${limits.levels} levels. Remove one first to add another.`,
      skill: `A mapping can have at most ${limits.skills} skills. Remove one first to add another.`,
      role: `A mapping can have at most ${limits.roles} roles. Remove one first to add another.`,
      outcome: `A skill can have at most ${limits.outcomesPerSkill} learning outcomes. Remove one first to add another.`,
      row: `A learning outcome can have at most ${limits.rowsPerOutcome} rows. Remove one first to add another.`,
    },
    oldNameReturns: 'If you leave the field, the old name comes back.',
    nameReturns: 'If you leave the field, the last valid name comes back.',
    textReturns: 'If you leave the field, the last valid text comes back.',
    tooFewLevels: `A mapping needs at least ${limits.minimumLevels} levels.`,
    lowestLevel:
      'A learning outcome on the lowest level could never be missing. Choose a higher level.',
    levelInUse: 'This level is in use. First choose a level that takes its place.',
    busy: 'Nothing was changed, because another action is still running, such as saving. Try again in a moment.',
  },
  broken: {
    heading: 'This part cannot be shown',
    work: 'Something went wrong while showing your mapping. Your work is still in the app.',
    advice: 'Save it as a file, or choose another part.',
  },
  notices: {
    label: 'Notices',
    'other-tab':
      'SkillsMap Studio is already open in another tab, and only that tab keeps work automatically. You lose what you do here if you close or reload this page without saving it as a file. Is the other tab closed? Then save first, and reload this page after that.',
    'no-tab-lock':
      'This browser cannot tell whether the app is open in another tab. That is why your work is not kept automatically. Save it as a file.',
    'off-until-reload':
      'Your work is not kept automatically. The browser did not give access to its storage, or could not open what was in it. Save your work as a file. After that, reload the page to try again.',
    full: 'The storage of your browser is full, so your latest changes are not kept automatically. Save your work as a file.',
    unavailable:
      'The browser could not keep your latest changes automatically. Save your work as a file. The app tries again after your next change.',
    nearSizeLimit: `Your mapping is almost ${maximumSize}, the largest size that the app can open. Changes that make it larger than that are refused. Shorten or remove something to make room.`,
  },
  dialogs: {
    cancel: 'Cancel',
    close: 'Close',
    remove: 'Remove',
    has: 'has',
    and: 'and',
    counts: {
      outcomes: { one: 'learning outcome', other: 'learning outcomes' },
      ratings: { one: 'rating', other: 'ratings' },
    },
    description: 'a description',
    unsavedWork: {
      heading: 'Save your mapping first?',
      replace:
        'This mapping has changes that are not in a file yet. If you do not save it, it disappears from the app.',
      copy: 'This mapping has changes that are not in a file yet. The copy has everything and opens in the app. If you do not save first, the changes are only in the copy.',
      save: 'Save',
      discard: 'Do not save',
    },
    openWarnings: {
      file: {
        heading: 'Open this file?',
        'newer-minor-version':
          'The file was made with a newer version of SkillsMap Studio. If you save it here, it becomes a file of this version.',
        'unknown-fields':
          'The file has information that this version does not know. You will not see it here, and it disappears from the file if you save here.',
      },
      browser: {
        heading: 'Open the mapping that the browser kept?',
        'newer-minor-version': 'It was made with a newer version of SkillsMap Studio.',
        'unknown-fields':
          'It has information that this version does not know. That information disappears if you open it here. If you cancel, you can first save everything as a file.',
      },
      open: 'Open',
    },
    chooseFile: {
      heading: 'Choose a file',
      body: 'The browser asks for one more click before you can choose the file to open. Nothing has changed yet.',
      choose: 'Choose a file',
    },
    saveFailed: {
      heading: 'Your mapping was not saved',
      'not-allowed': 'The browser is not allowed to write the file.',
      'write-failed':
        'The file could not be written. The disk may be full, or the file may have been moved.',
      'same-file':
        'The file still has its old content. Your work is still in the app. Save it in another place.',
      'new-place':
        'Your work is still in the app. Did you choose an existing file? Then that file can be empty now. Save again to be sure.',
      saveElsewhere: 'Save in another place',
      saveAgain: 'Save again',
    },
    removeSkill: {
      heading: 'Remove this skill?',
      undo: 'That disappears together with the skill. Undo puts everything back.',
    },
    removeOutcome: {
      heading: 'Remove this learning outcome?',
      untitled: 'This learning outcome',
      rows: { one: 'row with text', other: 'rows with text' },
      undo: 'That disappears together with the learning outcome. Undo puts everything back.',
    },
    removeRole: {
      heading: 'Remove this role?',
      undo: 'That disappears together with the role. Undo puts everything back.',
    },
    changeLevel: {
      /** These follow a number. */
      onLowest: {
        one: 'learning outcome ends up on the lowest level, and so never appears as missing in the gap analysis.',
        other:
          'learning outcomes end up on the lowest level, and so never appear as missing in the gap analysis.',
      },
      noneOnLowest: 'No other learning outcomes end up on the lowest level.',
      undo: 'Undo puts everything back.',
    },
    moveLevel: {
      heading: 'Move this level?',
      // The name of a level comes before the first, and a number after both.
      goes: 'goes from',
      to: 'to',
      // Numbers of ratings and learning outcomes come after it.
      used: 'These levels are used by',
      keeps: {
        one: 'It keeps its level, but gets another number.',
        other: 'Those keep their level, but get another number.',
      },
      gaps: 'This can change gaps.',
      move: 'Move',
    },
    removeLevel: {
      heading: 'Remove this level?',
      // These follow the name of the level.
      unused: 'is not in use, but without it the level above it becomes the lowest.',
      used: 'is used by',
      nextLowest: 'Without this level, the level above it becomes the lowest.',
      replace: 'Choose the level that takes its place. Everything goes there.',
      replacement: 'Replacement level',
      choose: 'Choose a level',
      missing: 'First choose a replacement level. Without one, this level cannot be removed.',
    },
    unreadableDocument: {
      heading: 'The mapping that the browser kept is not open',
      unsaved:
        'This version of the app cannot open it, or not all of it. It is still in the browser. Save the content as a file first, so that you lose nothing. After that you can start over.',
      saved:
        'The content was saved as a file. Check that you can find it. If you start over, your next mapping replaces what the browser kept.',
      use: 'You can try later to open the file in a newer version of the app, or ask someone to look at it. It is not certain that this works.',
      absent:
        'What the browser kept is not a mapping, and there is no text in it to save. You can start over.',
      failed:
        'Saving did not work. Try again, or continue without automatic saving. Then the content stays in the browser. If you chose an existing file, that file can be empty now.',
      saveText: 'Save the content',
      saveTextAgain: 'Save the content again',
      startOver: 'Start over',
      withoutAutosave: 'Continue without automatic saving',
    },
    openFailed: {
      heading: 'The file was not opened',
      place: 'Where:',
      work: 'Your mapping is still in the app and has not changed.',
      causes: {
        'too-large': `The file is larger than ${maximumSize}, the most that the app can open. Choose a smaller file.`,
        'invalid-encoding':
          'This is not a file of SkillsMap Studio. Choose a file with a name that ends in .skillsmap.json.',
        'not-allowed': 'The browser did not allow the app to open the file. Try again.',
        'read-failed':
          'The file could not be read. Check that it still exists and that you may open it, and try again.',
        'invalid-json':
          'The file is damaged or incomplete, or it is not a file of SkillsMap Studio. Choose another file, or an earlier version of this one.',
        'wrong-format':
          'This is not a file of SkillsMap Studio. Choose a file with a name that ends in .skillsmap.json.',
        'invalid-version':
          'The file does not say correctly with which version it was made. Choose an earlier version of this file.',
        'newer-version':
          'The file was made with a newer version of SkillsMap Studio, which this version cannot read. Open it with the newest version of the app.',
        'unsupported-version':
          'The file was made with an old version that the app cannot read any more. Choose a newer version of this file.',
        'invalid-value':
          'Something is missing in the file, or has a value that is not possible. Choose an earlier version of this file.',
        'invalid-id':
          'An internal code in the file is not correct. Choose an earlier version of this file.',
        'blank-name': 'A name in the file is empty. Choose an earlier version of this file.',
        'text-too-long':
          'A text in the file is longer than the app allows. Choose an earlier version of this file.',
        'too-few': `The file has fewer than ${limits.minimumLevels} levels. Choose an earlier version of this file.`,
        'too-many':
          'A list in the file is longer than the app allows. Choose an earlier version of this file.',
        'duplicate-id':
          'Two parts of the file have the same internal code. Choose an earlier version of this file.',
        'unknown-level':
          'The file refers to a level that is not in it. Choose an earlier version of this file.',
        'unknown-skill':
          'The file has a rating for a skill that is not in it. Choose an earlier version of this file.',
      },
    },
    imageFailed: 'The image was not downloaded',
    copyTooLarge: {
      heading: 'The copy was not made',
      body: `The copy would be larger than ${maximumSize}, because its title is longer. Your mapping is still in the app and has not changed. Shorten or remove something and try again.`,
    },
  },
  /** Words for a place in a file, from large to small: "skill 3, learning outcome 1, title". */
  places: {
    items: {
      levels: 'level',
      skills: 'skill',
      outcomes: 'learning outcome',
      rows: 'row',
      roles: 'role',
    },
    fields: {
      levels: 'the list of levels',
      skills: 'the list of skills',
      outcomes: 'the learning outcomes',
      rows: 'the rows',
      roles: 'the list of roles',
      ratings: 'the ratings',
      current: 'the current level of a skill',
      desired: 'the desired level of a skill',
      id: 'the internal code',
      name: 'the name',
      title: 'the title',
      description: 'the description',
      createdAt: 'the date it was made',
      updatedAt: 'the date of the last change',
      taskDescription: 'the description of the task',
      personDescription: 'the description of the person',
      levelId: 'the level',
      type: 'the type',
      verb: 'the verb',
      object: 'the object',
      preposition: 'the preposition',
      context: 'the context',
      verbParticle: 'the loose part of the verb',
      requirement: 'the requirements',
    },
  },
  standardLevels,
  sections: {
    label: 'Sections',
    skills: {
      name: 'Skills',
      empty: 'No skills yet. Add the first one below, such as “Handling complaints”.',
    },
    mapping: {
      name: 'Mapping',
    },
    profile: {
      name: 'Skills profile',
    },
    gaps: {
      name: 'Gap analysis',
    },
    levels: {
      name: 'Levels',
    },
  },
};

/** English determines which texts every language must have. */
export type Texts = typeof en;
