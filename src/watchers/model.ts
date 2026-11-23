// Page watchers: the rules for pages the user wants checked for changes. Checks run when the user asks or on a simple
// schedule, and every detected change is recorded as an evidence record: what changed, when, and from which source.
// Rules sit in chrome.storage.local, so they survive worker death.
import { createStorage } from '@src/store/storage';

export interface WatchChange {
  /** ISO timestamp of the check that found the change. */
  at: string;
  /** One-line summary of what changed. */
  summary: string;
  /** The evidence record of the new content, when it was written. */
  evidenceId?: string;
}

export type WatchCadence = 'off' | 'hourly' | 'daily' | 'weekly';

/** Minutes between automatic checks. Zero means the user checks by hand. */
export function cadenceMinutes(cadence: WatchCadence | undefined): number {
  switch (cadence) {
    case 'hourly':
      return 60;
    case 'daily':
      return 1_440;
    case 'weekly':
      return 10_080;
    default:
      return 0;
  }
}

export interface WatchRule {
  id: string;
  /** The exact page URL to check. */
  url: string;
  name: string;
  /** How often Chrome checks on its own. Older rules default to manual checks. */
  cadence?: WatchCadence;
  createdAt: string;
  lastCheckedAt?: string;
  /** Hash of the last rendered text. */
  lastHash?: string;
  /** The last rendered text, capped, kept for the line diff. */
  lastText?: string;
  /** Increments once per check; the evidence record's pageRev. */
  revision: number;
  /** Newest first, capped. */
  changes: WatchChange[];
}

export const WATCH_TEXT_MAX = 20_000;
export const WATCH_CHANGES_MAX = 10;

/** A rule saved before scheduling existed gets the safe default; no migration of stored data is needed. */
export function mergeWatchers(stored: unknown): WatchRule[] {
  if (!Array.isArray(stored)) return [];
  return stored
    .filter((rule): rule is WatchRule => !!rule && typeof rule === 'object' && typeof rule.url === 'string')
    .map(rule => ({
      ...rule,
      cadence: rule.cadence ?? ('off' as const),
      changes: Array.isArray(rule.changes) ? rule.changes : [],
      revision: Number.isFinite(rule.revision) ? rule.revision : 0,
      name: rule.name || rule.url,
      createdAt: rule.createdAt || new Date(0).toISOString(),
    }));
}

export const watchersStorage = createStorage<WatchRule[]>('nb.watchers', [], {
  liveUpdate: true,
  merge: mergeWatchers,
});

export function newWatchId(): string {
  return `w-${crypto.randomUUID().slice(0, 8)}`;
}

/** The evidence conversation id a watcher's change records live under. */
export function watchConversationId(ruleId: string): string {
  return `watch:${ruleId}`;
}
