// The evidence store: the `evidence` object store through the foundation's NanoDB. Write-once, queried by run for
// the panel and by conversation for cleanup.
import { db } from '@src/store/db';
import type { EvidenceRecord } from './schema';

/**
 * Records one evidence entry. Write-once: a record whose id already exists is left exactly as it is, so a capture
 * retried after a failure can never rewrite history. False means the record was already there.
 */
export async function putEvidence(record: EvidenceRecord): Promise<boolean> {
  const database = await db();
  try {
    await database.add('evidence', record);
    return true;
  } catch {
    return false;
  }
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

export async function countEvidence(): Promise<number> {
  return (await db()).count('evidence');
}
