import type { FormatVersion } from './schema';

/** A document of an older version. Nothing in it has been checked yet. */
export type OldDocument = Readonly<Record<string, unknown>>;

export interface Migration {
  from: FormatVersion;
  /** Must be newer than `from`. */
  to: FormatVersion;
  /** Pure, and able to handle every value: the content is checked after the last step. */
  migrate: (document: OldDocument) => OldDocument;
}

/** One step for every version that came before the current one. Version 1.0 is the first. */
export const migrations: readonly Migration[] = [];

function isOlder(version: FormatVersion, other: FormatVersion): boolean {
  return version.major === other.major ? version.minor < other.minor : version.major < other.major;
}

/**
 * Converts a document step by step to the target version. A document that is not older stays the same.
 *
 * @returns nothing when a step is missing
 */
export function migrateDocument(
  document: OldDocument,
  version: FormatVersion,
  target: FormatVersion,
  steps: readonly Migration[],
): OldDocument | undefined {
  if (!isOlder(version, target)) return document;
  const step = steps.find(
    ({ from }) => from.major === version.major && from.minor === version.minor,
  );
  if (!step) return undefined;
  const converted = { ...step.migrate(document), formatVersion: step.to };
  return migrateDocument(converted, step.to, target, steps);
}
