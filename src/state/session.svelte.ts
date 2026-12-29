import { untrack } from 'svelte';
import { createFileName } from '../core/file-name';
import type { SkillsMap } from '../core/schema';
import { parseSkillsMap, serialiseSkillsMap } from '../core/skills-map-file';
import type { AutosavedDocument, AutosaveStore } from '../platform/autosave-store';
import type { FileStore, SaveErrorCode } from '../platform/file-store';
import type { ImageStore } from '../platform/image-store';
import type { TabSlot } from '../platform/tab-slot';
import { Autosave } from './autosave.svelte';
import { ChartChoices } from './chart-choices.svelte';
import { ChartExport } from './chart-export.svelte';
import { Conversation } from './conversation.svelte';
import { type DocumentTexts, FileActions } from './file-actions';
import { GapChoices } from './gap-choices.svelte';
import { LevelChanges } from './level-changes';
import { OpenDocument } from './open-document.svelte';
import { ProfileChoices } from './profile-choices.svelte';
import type { RatingView } from './rating-view';
import { ReportPrinting } from './report-printing.svelte';
import { RoleRemoval } from './role-removal';
import { SkillRemoval } from './skill-removal';
import { SpecificationPanel } from './specification-panel.svelte';

/** The parts of the browser that a session needs. */
export interface Platform {
  files: FileStore;
  autosaves: AutosaveStore;
  images: ImageStore;
  printPage: () => void;
  claimTabSlot: () => Promise<TabSlot>;
}

/** Everything around the open document, from the start of the page until it closes. */
export class Session {
  readonly document: OpenDocument;
  readonly conversation = new Conversation();
  readonly autosave: Autosave;
  readonly actions: FileActions;
  readonly removal: SkillRemoval;
  readonly roleRemoval: RoleRemoval;
  readonly levelChanges: LevelChanges;
  readonly panel: SpecificationPanel;
  readonly chartChoices: ChartChoices;
  readonly gapChoices: GapChoices;
  readonly profileChoices: ProfileChoices;
  readonly chartExport: ChartExport;
  readonly printing: ReportPrinting;
  /** What the matrix shows. Here, so that it stays while the user visits another part of the app. */
  ratingView = $state<RatingView>('both');
  #isReady = $state(false);
  readonly #platform: Platform;
  readonly #getTexts: () => DocumentTexts;

  constructor(platform: Platform, getTexts: () => DocumentTexts) {
    this.#platform = platform;
    this.#getTexts = getTexts;
    this.autosave = new Autosave(platform.autosaves, () => this.#createAutosave());
    this.document = new OpenDocument((change) => {
      this.printing.forget();
      this.panel.follow(change);
      this.gapChoices.follow(change);
      this.profileChoices.follow(change);
      if (change === 'replaced') {
        this.chartChoices.showAll();
        this.ratingView = 'both';
      }
      this.autosave.schedule();
    });
    this.panel = new SpecificationPanel(this.document);
    this.chartChoices = new ChartChoices(this.document);
    this.gapChoices = new GapChoices(this.document, this.chartChoices);
    this.profileChoices = new ProfileChoices(this.document, this.chartChoices);
    this.chartExport = new ChartExport(this, platform.images, getTexts);
    this.printing = new ReportPrinting(this.document, this.gapChoices, platform.printPage);
    this.removal = new SkillRemoval(this.document, this.conversation);
    this.roleRemoval = new RoleRemoval(this.document, this.conversation);
    this.levelChanges = new LevelChanges(this.document, this.conversation);
    this.actions = new FileActions(this.document, platform.files, this.conversation, getTexts);
  }

  /** Whether starting is done. Without a document, the user then chooses what to do. */
  get isReady(): boolean {
    return this.#isReady;
  }

  /**
   * Opens the document that the browser kept. Call this once per page, in the script of the component
   * that makes the session. In an `$effect` it does not make the effect run again.
   */
  start(): Promise<void> {
    return untrack(() => this.conversation.run(() => this.#start()));
  }

  async #start(): Promise<void> {
    const slot = await this.#platform.claimTabSlot();
    if (slot !== 'acquired') {
      this.autosave.refuse(slot === 'taken' ? 'other-tab' : 'no-tab-lock');
    } else if (await this.#restore()) {
      this.autosave.start();
    } else {
      this.autosave.refuse('off-until-reload');
    }
    this.#isReady = true;
  }

  /** @returns whether the next document may replace what the browser kept */
  async #restore(): Promise<boolean> {
    const result = await this.#platform.autosaves.load();
    if (result.ok) return !result.document || this.#openAutosave(result.document);
    return result.error === 'unreadable' && this.#rescue(result.text);
  }

  async #openAutosave({ text, inFile }: AutosavedDocument): Promise<boolean> {
    const result = parseSkillsMap(text);
    if (!result.ok) return this.#rescue(text);
    const { map, warnings } = result;
    if (warnings.length > 0) {
      const choice = await this.conversation.ask<'continue' | 'cancel'>((answer) => ({
        code: 'open-warnings',
        warnings,
        source: 'browser',
        answer,
      }));
      if (choice === 'cancel') return this.#rescue(text);
    }
    if (inFile) this.document.replace(map, 'saved');
    else this.document.replace(map, isUntouched(map) ? 'new' : 'unsaved');
    return true;
  }

  /**
   * Lets the user save the text of a document that does not open, and only then start over. The
   * browser keeps the text until there is another document. When saving fails, the user can also go
   * on without automatic saving, so that the text stays where it is.
   *
   * @returns whether the next document may replace the text
   */
  async #rescue(text: string | undefined): Promise<boolean> {
    let isSaved = false;
    let error: SaveErrorCode | undefined;
    for (;;) {
      const rawText = text === undefined ? 'absent' : isSaved ? 'saved' : 'unsaved';
      const choice = await this.conversation.ask<
        'save-text' | 'start-over' | 'continue-without-autosave'
      >((answer) => ({
        code: 'unreadable-document',
        rawText,
        error,
        answer,
      }));
      if (choice === 'start-over') {
        if (rawText !== 'unsaved') return true;
      } else if (choice === 'continue-without-autosave') {
        if (error) return false;
      } else if (text !== undefined) {
        const name = createFileName('', this.#getTexts().rescueFileName);
        const result = await this.#platform.files.save(name, text);
        // A failure can leave the file empty, also when it had the text before.
        if (result.status !== 'cancelled') isSaved = result.status === 'done';
        error = result.status === 'failed' ? result.error : undefined;
      }
    }
  }

  #createAutosave(): AutosavedDocument | undefined {
    const { map, status } = this.document;
    return map && { text: serialiseSkillsMap(map), inFile: status === 'saved' };
  }
}

/** Recognises a new mapping from an earlier visit, in which there is no work to lose. */
function isUntouched(map: SkillsMap): boolean {
  const { title, description, skills, roles, createdAt, updatedAt } = map;
  const isEmpty = title === '' && description === '' && skills.length === 0 && roles.length === 0;
  return isEmpty && createdAt === updatedAt;
}
