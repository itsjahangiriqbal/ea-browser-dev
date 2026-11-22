// Plan Mode, end to end: the gate drafts a plan from the scripted model, the panel shows the PlanCard, the user
// approves (the run proceeds with the binding intent in the model's system prompt), and a rejection with a note
// re-enters drafting. Two runs: approve on the first, reject-then-approve on the second.
import { getRun } from '@src/store/conversations';
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { defineCheck } from './registry';
import { sleep, waitForLoad } from './helpers';
import { panel, scriptReplies, seedFixtureModel } from './panel-chat';

async function until<T>(read: () => Promise<T>, ok: (v: T) => boolean, what: string): Promise<T> {
  for (let i = 0; i < 80; i++) {
    const v = await read();
    if (ok(v)) return v;
    await sleep(150);
  }
  throw new Error(`${what}: timed out`);
}

async function conversationOf(tabId: number): Promise<string> {
  const scope = (await chrome.storage.session.get('nb.scope'))['nb.scope'] as
    { tabs: Record<string, { conversationId: string }> } | undefined;
  return scope?.tabs[tabId]?.conversationId ?? '';
}

defineCheck({
  name: 'plan',
  title: 'Plan Mode, end to end',
  description:
    'The gate drafts a plan, the PlanCard opens, approve binds the run (the model sees the plan) and the run finishes; a rejection with a note re-enters drafting.',
  async run() {
    await seedFixtureModel();
    // This check turns the gate on; the other checks run with it off (seedFixtureModel).
    const stored = (await chrome.storage.local.get('nb.settings'))['nb.settings'] ?? {};
    await chrome.storage.local.set({ 'nb.settings': { ...stored, planGate: true } });
    const page = await chrome.tabs.create({ url: `${FIXTURE_ORIGIN}/c-text.html`, active: false });
    await waitForLoad(page.id!);
    const view = await chrome.tabs.create({
      url: chrome.runtime.getURL(`/sidepanel.html#tab=${page.id}`),
      active: true,
    });
    await waitForLoad(view.id!);
    await sleep(600);
    const report: Record<string, unknown> = {};
    try {
      // Run 1: the plan drafts, the card opens with the one-tap hint (no mutating steps), approve, the run proceeds.
      await scriptReplies([
        { toolCalls: [{ name: 'plan', input: { steps: [{ text: 'Read the page text', mutates: false }] } }] },
        { toolCalls: [{ name: 'snapshot', input: { tabId: page.id } }] },
        { text: 'The page is read.' },
      ]);
      await panel(page.id!, 'type-send', { text: 'Read this page' });
      const conversationId = await until(
        () => conversationOf(page.id!),
        id => !!id,
        'conversation',
      );
      report.cardOpens = await until(
        async () => {
          const body = (await panel(page.id!, 'read')).body;
          const step = (await panel(page.id!, 'field', { label: 'Step 1' })) as unknown as {
            ok: boolean;
            value: string;
          };
          return body.includes('Approve plan') && step.ok && step.value.includes('Read the page text');
        },
        ok => ok,
        'PlanCard',
      );
      report.oneTapHint = (await panel(page.id!, 'read')).body.includes('No page changes in this plan.');
      await panel(page.id!, 'click', { label: 'Approve plan' });
      await until(
        async () => (await panel(page.id!, 'read')).status,
        s => s === 'Done',
        'run 1 done',
      );
      const requests = (await (await fetch('http://localhost:8787/__llm/requests')).json()) as Array<{
        messages: Array<{ role: string; content: string }>;
      }>;
      report.boundIntent = requests.some(r => JSON.stringify(r).includes('The user approved this plan'));
      const record1 = await getRun(conversationId);
      report.planCompleted = record1?.plan?.status === 'completed';
      report.planSteps = record1?.plan?.steps.length === 1;
      report.planExecuted = record1?.plan?.status === 'completed' && !!record1?.plan?.approvedAt;

      // Run 2: the rejection path. The note re-enters drafting (a second plan call), then approve and finish.
      await scriptReplies([
        { toolCalls: [{ name: 'plan', input: { steps: [{ text: 'Wrong first plan', mutates: true }] } }] },
        { toolCalls: [{ name: 'plan', input: { steps: [{ text: 'Better second plan', mutates: false }] } }] },
        { toolCalls: [{ name: 'snapshot', input: { tabId: page.id } }] },
        { text: 'The second plan worked.' },
      ]);
      await panel(page.id!, 'type-send', { text: 'Read it again' });
      await until(
        async () => {
          const step = (await panel(page.id!, 'field', { label: 'Step 1' })) as unknown as {
            ok: boolean;
            value: string;
          };
          return step.ok && step.value.includes('Wrong first plan');
        },
        ok => ok,
        'first draft',
      );
      await panel(page.id!, 'click', { label: 'Reject' });
      await panel(page.id!, 'fill', { label: 'What should change?', text: 'It should read, not change the page.' });
      await panel(page.id!, 'click', { label: 'Send note' });
      report.redrafted = await until(
        async () => {
          const body = (await panel(page.id!, 'read')).body;
          const step = (await panel(page.id!, 'field', { label: 'Step 1' })) as unknown as {
            ok: boolean;
            value: string;
          };
          return body.includes('Approve plan') && step.ok && step.value.includes('Better second plan');
        },
        ok => ok,
        'second draft',
      );
      await panel(page.id!, 'click', { label: 'Approve plan' });
      await until(
        async () => (await panel(page.id!, 'read')).status,
        s => s === 'Done',
        'run 2 done',
      );
      const record2 = await getRun(conversationId);
      report.attemptsTwo = record2?.plan?.attempts === 2;
      report.planCompletedAgain = record2?.plan?.status === 'completed';
      const failed = Object.entries(report).filter(([k, v]) => k !== 'image' && !v);
      if (failed.length) throw new Error(`failed: ${JSON.stringify(report)}`);
      return report;
    } finally {
      await chrome.tabs.remove(view.id!).catch(() => undefined);
      await chrome.tabs.remove(page.id!).catch(() => undefined);
      // The gate goes off again, for the checks that run after this one in the same worker.
      const after = (await chrome.storage.local.get('nb.settings'))['nb.settings'] ?? {};
      await chrome.storage.local.set({ 'nb.settings': { ...after, planGate: false } });
    }
  },
});
