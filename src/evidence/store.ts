// The evidence store: the `evidence` object store through the foundation's NanoDB. Write-once, queried by run for
// the panel and by conversation for cleanup.
import { db } from '@src/store/db';
import type { EvidenceRecord } from './schema';

/**
 * Records one evidence entry. Write-once: a record whose id already exists is left exactly as it is, so a capture
 * retried after a failure can never rewrite history. False means the record was already there.
 */
/** A long research session must not fill the extension's IndexedDB quota with screenshots. */
export const EVIDENCE_PER_CONVERSATION_MAX = 500;

export async function putEvidence(record: EvidenceRecord): Promise<boolean> {
  const database = await db();
  try {
    await database.add('evidence', record);
  } catch {
    return false;
  }
  // Keep the newest records; older ones have already been shown in the transcript.
  const all = await evidenceForConversation(record.conversationId);
  if (all.length > EVIDENCE_PER_CONVERSATION_MAX) {
    const oldest = all
      .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))
      .slice(0, all.length - EVIDENCE_PER_CONVERSATION_MAX);
    const tx = database.transaction('evidence', 'readwrite');
    for (const item of oldest) await tx.store.delete(item.id);
    await tx.done;
  }
  return true;
}

export async function evidenceById(id: string): Promise<EvidenceRecord | undefined> {
  return (await db()).get('evidence', id);
}

export async function evidenceForRun(runId: string): Promise<EvidenceRecord[]> {
  return (await db()).getAllFromIndex('evidence', 'runId', runId);
}

export async function evidenceForConversation(conversationId: string): Promise<EvidenceRecord[]> {
  return (await db()).getAllFromIndex('evidence', 'conversationId', conversationId);
}

/** Deletes every record of one conversation, in its own transaction. */
export async function deleteEvidenceForConversation(conversationId: string): Promise<void> {
  const database = await db();
  const tx = database.transaction('evidence', 'readwrite');
  const keys = await tx.objectStore('evidence').index('conversationId').getAllKeys(conversationId);
  for (const key of keys) await tx.objectStore('evidence').delete(key);
  await tx.done;
}

export async function countEvidence(): Promise<number> {
  return (await db()).count('evidence');
}
