import type { LevelTexts } from '../core/skills-map';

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
    export: 'Export',
    help: 'Help',
  },
  mapping: {
    untitled: 'Untitled mapping',
    description: 'Map which skills are needed and which are already there.',
  },
  standardLevels,
  sections: {
    label: 'Sections',
    skills: {
      name: 'Skills',
      empty: 'No skills yet. This is where the list of all skills in the mapping will appear.',
    },
    mapping: {
      name: 'Mapping',
      empty: 'Nothing to assess yet. This is where the level for each skill and role will appear.',
    },
    profile: {
      name: 'Skills profile',
      empty: 'No profile yet. This is where the levels that belong to one role will appear.',
    },
    gaps: {
      name: 'Gap analysis',
      empty:
        'Nothing to compare yet. This is where the difference between current and desired levels will appear.',
    },
    levels: {
      name: 'Levels',
      empty: 'No levels yet. This is where the levels will appear, from high to low.',
    },
  },
};

/** English determines which texts every language must have. */
export type Texts = typeof en;
