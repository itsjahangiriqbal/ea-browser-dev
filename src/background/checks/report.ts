// The report registry, end to end: the scripted model's done carries a structured table; the gate validates it, the
// panel renders it as a table, and an invalid payload degrades to the answer text alone.
import { activeBranch } from '@src/store/conversations';

async function conversationOf(tabId: number): Promise<string> {
  const scope = (await chrome.storage.session.get('nb.scope'))['nb.scope'] as
    { tabs: Record<string, { conversationId: string }> } | undefined;
  return scope?.tabs[tabId]?.conversationId ?? '';
}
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

defineCheck({
  name: 'report',
  title: 'The report registry, end to end',
  description:
    "A done with a structured table renders as the registry's table card; a malformed payload renders nothing beyond the answer.",
  async run() {
    await seedFixtureModel();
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
      // A valid table payload renders as the registry's table.
      await scriptReplies([
        {
          toolCalls: [
            {
              name: 'done',
              input: {
                outcome: 'success',
                summary: 'The plans, in the table.',
                report: {
                  title: 'Fees',
                  components: [
                    {
                      type: 'table',
                      columns: ['Plan', 'Price'],
                      rows: [
                        ['Basic', '$5'],
                        ['Pro', '$12'],
                      ],
                    },
                  ],
                },
              },
            },
          ],
        },
      ]);
      await panel(page.id!, 'type-send', { text: `${FIXTURE_ORIGIN}/c-text.html the fees, as a table` });
      const conversationId = await until(
        () => conversationOf(page.id!),
        id => !!id,
        'conversation',
      );
      try {
        // The user's message carries a URL: it renders as the link container, with the ask affordance.
        report.linkCard = await until(
          async () => {
            const body = (await panel(page.id!, 'read')).body;
            return body.includes('Ask about this page') && body.includes('Open');
          },
          ok => ok,
          'link card',
        );
        report.tableRenders = await until(
          async () => {
            const body = (await panel(page.id!, 'read')).body;
            return body.includes('Fees') && body.includes('$12') && body.includes('Basic');
          },
          ok => ok,
          'table card',
        );
      } catch (error) {
        const read = await panel(page.id!, 'read');
        const branch = await activeBranch(conversationId);
        const uiKinds = branch.filter(e => e.type === 'ui').map(e => (e as { kind: string }).kind);
        throw new Error(
          `${String(error)} | DEBUG ${JSON.stringify({
            uiKinds,
            hasReportEntry: uiKinds.includes('report'),
            bodyExcerpt: read.body.slice(0, 400),
          })}`,
        );
      }

      // An invalid payload (a row longer than its columns) degrades: the answer shows, and no broken table renders.
      await scriptReplies([
        {
          toolCalls: [
            {
              name: 'done',
              input: {
                outcome: 'success',
                summary: 'The malformed report was dropped; this line is the answer.',
                report: {
                  components: [{ type: 'table', columns: ['A'], rows: [['garbage-cell-1', 'garbage-cell-2']] }],
                },
              },
            },
          ],
        },
      ]);
      await panel(page.id!, 'type-send', { text: 'Break the gate' });
      report.fallbackHolds = await until(
        async () => {
          const read = await panel(page.id!, 'read');
          return (
            read.body.includes('The malformed report was dropped; this line is the answer.') &&
            !read.body.includes('garbage-cell-1')
          );
        },
        ok => ok,
        'fallback',
      );
      // Task 3: a choices payload renders actionable buttons; clicking one sends its message.
      await scriptReplies([
        {
          toolCalls: [
            {
              name: 'done',
              input: {
                outcome: 'success',
                summary: 'Where next?',
                report: {
                  components: [
                    {
                      type: 'choices',
                      question: 'What should EA Browser do next?',
                      options: [
                        { label: 'Compare plans', send: 'Compare the plans on this page' },
                        { label: 'Summarize', send: 'Summarize this page' },
                      ],
                    },
                  ],
                },
              },
            },
          ],
        },
      ]);
      await panel(page.id!, 'type-send', { text: 'One more question' });
      report.choicesRender = await until(
        async () => (await panel(page.id!, 'read')).body.includes('Compare plans'),
        ok => ok,
        'choice buttons',
      );
      await panel(page.id!, 'click', { label: 'Compare plans' });
      // The choice first reveals the exact message; the user must confirm it in a second click.
      await panel(page.id!, 'click', { label: 'Send' });
      report.choiceSends = await until(
        async () => (await panel(page.id!, 'read')).body.includes('Compare the plans on this page'),
        ok => ok,
        'choice sent',
      );

      const failed = Object.entries(report).filter(([k, v]) => k !== 'image' && !v);
      if (failed.length) throw new Error(`failed: ${JSON.stringify(report)}`);
      return report;
    } finally {
      await chrome.tabs.remove(view.id!).catch(() => undefined);
      await chrome.tabs.remove(page.id!).catch(() => undefined);
    }
  },
});
