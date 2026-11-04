// Page watchers: the rules for pages the user wants checked for changes. V1 checks run when the user asks (Settings →
// Watchers → Check now), never on a timer, and every detected change is recorded as an evidence record: what changed,
// when, and from which source. Rules sit in chrome.storage.local, so they survive worker death.
import { createStorage } from '@src/store/storage';

export interface WatchChange {
  /** ISO timestamp of the check that found the change. */
  at: string;
  /** One-line summary of what changed. */
  summary: string;
  /** The evidence record of the new content, when it was written. */
  evidenceId?: string;
}

export interface WatchRule {
  id: string;
  /** The exact page URL to check. */
  url: string;
  name: string;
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

export const watchersStorage = createStorage<WatchRule[]>('nb.watchers', [], { liveUpdate: true });

export function newWatchId(): string {
  return `w-${crypto.randomUUID().slice(0, 8)}`;
}

/** The evidence conversation id a watcher's change records live under. */
export function watchConversationId(ruleId: string): string {
  return `watch:${ruleId}`;
}
