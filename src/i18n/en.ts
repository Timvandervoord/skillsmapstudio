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
