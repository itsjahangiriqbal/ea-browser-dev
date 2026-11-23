// The watcher check: fetch the page, extract its text, hash it, and diff against the last check. A change writes an
// evidence record (what changed, when, from which source) and a one-line summary onto the rule. V1 has no alarms and
// no model inside the check: the user asks, the hash answers, the evidence proves.
import { newEvidenceId } from '@src/evidence/capture';
import type { EvidenceRecord } from '@src/evidence/schema';
import { EVIDENCE_QUOTE_MAX } from '@src/evidence/schema';
import { putEvidence } from '@src/evidence/store';
import { WATCH_CHANGES_MAX, WATCH_TEXT_MAX, watchersStorage, watchConversationId, type WatchRule } from './model';

/** HTML to text: scripts and styles out, tags out, the common entities decoded, whitespace collapsed. */
export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?(?:<\/script>|$)/gi, ' ')
    .replace(/<style[\s\S]*?(?:<\/style>|$)/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, WATCH_TEXT_MAX);
}

/** FNV-1a, as a short hex string: stable across runs, cheap on 20k characters. */
export function textHash(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** A one-line summary of what changed: up to four new sentences and up to two gone ones. */
export function lineDiff(oldText: string, newText: string): string {
  const sentences = (text: string) =>
    text
      .split(/(?<=[.!?])\s+/)
      .map(s => s.trim())
      .filter(Boolean);
  const before = new Set(sentences(oldText));
  const after = sentences(newText);
  const added = after.filter(line => !before.has(line)).slice(0, 4);
  const removed = [...before].filter(line => !after.includes(line)).slice(0, 2);
  const parts: string[] = [];
  if (added.length) parts.push(`new: ${added.join(' | ')}`);
  if (removed.length) parts.push(`gone: ${removed.join(' | ')}`);
  return (parts.join(' · ') || 'content changed').slice(0, 400);
}

export interface WatchCheckResult {
  rule: WatchRule;
  changed: boolean;
  summary: string;
  error?: string;
}

/** Checks one watcher once. Never throws: a failed check is a reported result, not a crashed run. */
export async function checkWatch(rule: WatchRule, now = new Date()): Promise<WatchCheckResult> {
  try {
    const response = await fetch(rule.url, {
      cache: 'no-store',
      // A page that accepts a connection but never answers must not keep the worker alive forever.
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text = htmlToText(await response.text());
    const hash = textHash(text);
    const checkedAt = now.toISOString();
    let changes = rule.changes;
    let changed = false;
    let summary = 'First check recorded. This is the baseline.';
    if (rule.lastHash !== undefined && rule.lastHash !== hash) {
      changed = true;
      summary = lineDiff(rule.lastText ?? '', text);
      const record: EvidenceRecord = {
        id: newEvidenceId(),
        conversationId: watchConversationId(rule.id),
        runId: `${rule.id}:${rule.revision + 1}`,
        toolCallId: 'watch-check',
        tool: 'watch-check',
        quote: text.slice(0, EVIDENCE_QUOTE_MAX),
        url: rule.url,
        capturedAt: checkedAt,
        pageRev: rule.revision + 1,
        artifact: { kind: 'text', ref: '' },
      };
      const recorded = await putEvidence(record);
      changes = [{ at: checkedAt, summary, ...(recorded ? { evidenceId: record.id } : {}) }, ...rule.changes].slice(
        0,
        WATCH_CHANGES_MAX,
      );
    } else if (rule.lastHash !== undefined) {
      summary = 'No change since the last check.';
    }
    const next: WatchRule = {
      ...rule,
      lastCheckedAt: checkedAt,
      lastHash: hash,
      lastText: text,
      revision: rule.revision + 1,
      changes,
    };
    await watchersStorage.set(list => list.map(w => (w.id === rule.id ? next : w)));
    return { rule: next, changed, summary };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { rule, changed: false, summary: `Check failed: ${message}`, error: message };
  }
}

/** Checks every watcher once, in order. */
export async function checkAllWatchers(now = new Date()): Promise<WatchCheckResult[]> {
  const results: WatchCheckResult[] = [];
  for (const rule of await watchersStorage.get()) {
    results.push(await checkWatch(rule, now));
  }
  return results;
}
