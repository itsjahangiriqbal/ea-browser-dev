// The audit view's content: a per-run plain-language timeline assembled from the durable records only. Intents,
// receipts, confirmations, notices, downloads and the plan come from the conversation's branch; usage and how the run
// ended come from the run record. Nothing here re-reads a page or asks the model: the audit reports what already
// happened, in words a non-expert reads.
import { activityLine } from '@src/side-panel/activity-label';
import type { ToolRow } from '@src/ui/protocol';
import { activeBranch, getRun } from '@src/store/conversations';
import type { Usage } from '@src/store/types';

export interface AuditLine {
  at: string;
  text: string;
  kind: 'you' | 'step' | 'notice' | 'plan' | 'end';
}

export interface AuditReport {
  lines: AuditLine[];
  status?: string;
  outcome?: 'success' | 'partial' | 'failed';
  usage?: Usage;
  plan?: { status: string; steps: number; deviations?: string[] };
}

const cap = (text: string, n = 90): string => {
  const one = text.replace(/\s+/g, ' ').trim();
  return one.length > n ? `${one.slice(0, n)}…` : one;
};

/** Assembles the timeline for a conversation's current branch. */
export async function assembleAudit(conversationId: string): Promise<AuditReport> {
  const [branch, run] = await Promise.all([activeBranch(conversationId), getRun(conversationId)]);
  const lines: AuditLine[] = [];
  const intents = new Map<string, { tool: string; args: unknown; at: string }>();

  if (run?.plan?.steps.length) {
    lines.push({
      at: run.plan.approvedAt ?? run.plan.createdAt,
      text: run.plan.approvedAt
        ? `You approved the plan (${run.plan.steps.length} steps).`
        : `The plan is ${run.plan.status} (${run.plan.steps.length} steps).`,
      kind: 'plan',
    });
  }

  for (const e of branch) {
    if (e.type === 'message') {
      if (e.appOwned) continue;
      if (e.message.role === 'user') {
        const text = e.message.parts
          .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
          .map(p => p.text)
          .join(' ');
        if (text.trim()) lines.push({ at: e.at, text: `You asked: ${cap(text)}`, kind: 'you' });
      } else if (e.message.role === 'tool') {
        for (const p of e.message.parts) {
          if (p.type !== 'tool-result') continue;
          const intent = intents.get(p.toolCallId);
          const row: ToolRow = {
            toolCallId: p.toolCallId,
            tool: intent?.tool ?? p.toolName,
            args: intent?.args,
            status: p.text.startsWith('skipped:') ? 'skipped' : p.isError ? 'failed' : 'done',
            text: p.text,
          };
          const label = activityLine(row).label || p.toolName;
          const result = e.result as { receipt?: { allowedBy?: string } } | undefined;
          const approved =
            result?.receipt?.allowedBy === 'user'
              ? ' (you approved it)'
              : result?.receipt?.allowedBy === 'site-rule'
                ? ' (your site rule allowed it)'
                : '';
          const failed = row.status === 'failed' ? ' — failed' : row.status === 'skipped' ? ' — skipped' : '';
          lines.push({ at: e.at, text: `${cap(label, 70)}${failed}${approved}`, kind: 'step' });
        }
      }
    } else if (e.type === 'intent') {
      intents.set(e.toolCallId, { tool: e.tool, args: e.args, at: e.at });
    } else if (e.type === 'ui') {
      if (e.kind === 'notice') {
        const data = e.data as { text: string; tone?: string };
        lines.push({ at: e.at, text: cap(data.text, 120), kind: data.tone === 'error' ? 'notice' : 'notice' });
      } else if (e.kind === 'download') {
        const data = e.data as { name: string };
        lines.push({ at: e.at, text: `The page started downloading ${cap(data.name, 60)}.`, kind: 'step' });
      }
    }
  }

  if (run) {
    const tokens = run.usage.input + run.usage.output;
    // The provider-reported cost exists only for some providers; never invent one for the rest.
    const cost =
      typeof run.usage.cost === 'number' && Number.isFinite(run.usage.cost)
        ? ` The provider reported a cost of $${run.usage.cost.toFixed(4)}.`
        : '';
    lines.push({
      at: run.updatedAt,
      text: `The run ${run.status}${run.outcome ? ` (${run.outcome})` : ''}. About ${tokens.toLocaleString()} tokens of model use.${cost}`,
      kind: 'end',
    });
  }

  return {
    lines,
    status: run?.status,
    outcome: run?.outcome,
    usage: run?.usage,
    ...(run?.plan
      ? {
          plan: {
            status: run.plan.status,
            steps: run.plan.steps.length,
            ...(run.plan.deviations ? { deviations: run.plan.deviations } : {}),
          },
        }
      : {}),
  };
}
