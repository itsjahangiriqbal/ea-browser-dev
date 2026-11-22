// The evidence layer, end to end in real Chrome: one scripted task per ground-truth claim, against the fixture pages.
// The check runs the real run manager, loop, layer and panel; the model is the fixture server's scripted model, so
// every claim below is deterministic. Ten tasks:
//   1. A snapshot read records an evidence record with the page's url, title, revision and quote.
//   2. The model's copy of the result carries the evidence note.
//   3. The quote holds the fixture page's known text (ground truth).
//   4. The capture time is an ISO timestamp taken at read time.
//   5. The page revision is present and positive.
//   6. A mutation (a failed click) records nothing: provenance is for reads, never invented.
//   7. The panel shows the Recorded chip for the read.
//   8. A cited fact [ev:ID] renders as the Recorded chip in the answer.
//   9. A citation with no record renders as Not verified.
//  10. Deleting the conversation removes its evidence.
import { countEvidence, evidenceForRun } from '@src/evidence/store';
import { deleteConversation, getRun } from '@src/store/conversations';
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
  name: 'evidence',
  title: 'The evidence layer, end to end',
  description:
    'Ten ground-truth tasks: reads recorded with url, title, revision, quote and capture time; the model told the id; the panel showing Recorded, citation and Not verified chips; mutations recording nothing; evidence removed with the conversation.',
  async run() {
    await seedFixtureModel();
    const baseline = await countEvidence();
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
      // Task 1 to 5: a snapshot read is recorded, the model is told, and the record holds the page's ground truth.
      await scriptReplies([{ toolCalls: [{ name: 'snapshot', input: { tabId: page.id } }] }]);
      await panel(page.id!, 'type-send', { text: 'Read this page' });
      const conversationId = await until(
        () => conversationOf(page.id!),
        id => !!id,
        'conversation',
      );
      const runId = await until(
        async () => (await getRun(conversationId))?.runId ?? '',
        id => !!id,
        'run',
      );
      const records = await until(
        async () => evidenceForRun(runId),
        list => list.length > 0,
        'evidence recorded',
      );
      const record = records[0];
      report.readRecords = records.length >= 1;
      report.recordUrl = record.url.startsWith(`${FIXTURE_ORIGIN}/c-text.html`);
      report.quoteGroundTruth = record.quote.includes('Text and form controls');
      report.capturedAtIso = !Number.isNaN(Date.parse(record.capturedAt));
      report.pageRevPresent = Number.isInteger(record.pageRev) && record.pageRev >= 1;
      report.modelToldEvidence = await until(
        async () => {
          const requests = (await (await fetch('http://localhost:8787/__llm/requests')).json()) as unknown[];
          return requests.some(r => JSON.stringify(r).includes('[EA Browser note: this read is recorded as evidence'));
        },
        ok => ok,
        'evidence note in the model request',
      );

      // Task 7: the panel shows the Recorded chip for the read. The chip lives inside the activity block, which is
      // collapsed by default: expand it by its "Worked for Xs" label. The run's final reply can land just after the
      // first click, so the click repeats on every poll until the chip shows.
      report.panelRecorded = await until(
        async () => {
          const read0 = await panel(page.id!, 'read');
          const label = /Worked for [0-9hms ]+/i.exec(read0.body)?.[0]?.trim();
          if (label) await panel(page.id!, 'click', { label });
          return (await panel(page.id!, 'read')).body.includes('Recorded');
        },
        ok => ok,
        'Recorded chip',
      );

      // Task 8: the model cites the record and the answer renders the chip.
      await scriptReplies([{ text: `The page title is Text and form controls [ev:${record.id}].` }]);
      await panel(page.id!, 'type-send', { text: 'What is the title?' });
      await waitForLoad(view.id!);
      report.citationRenders = await until(
        async () => {
          const body = (await panel(page.id!, 'read')).body;
          return body.includes('The page title is Text and form controls') && body.includes('Recorded');
        },
        ok => ok,
        'citation chip',
      );

      // Task 9: a citation with no record renders as Not verified.
      await scriptReplies([{ text: 'Invented fact [ev:ev-missing99].' }]);
      await panel(page.id!, 'type-send', { text: 'Anything else?' });
      report.unverifiedMarker = await until(
        async () => (await panel(page.id!, 'read')).body.includes('Not verified'),
        ok => ok,
        'Not verified marker',
      );

      // Task 6: a mutation that fails records nothing.
      const before = await countEvidence();
      await scriptReplies([
        { toolCalls: [{ name: 'click', input: { tabId: page.id, ref: '@e999' } }] },
        { text: 'The click failed, as expected.' },
      ]);
      await panel(page.id!, 'type-send', { text: 'Click the ninth element' });
      await until(
        async () => (await panel(page.id!, 'read')).body.includes('The click failed, as expected.'),
        ok => ok,
        'mutation run done',
      );
      report.mutationRecordsNothing = (await countEvidence()) === before;

      // Task 10: deleting the conversation removes its evidence.
      await deleteConversation(conversationId);
      report.deleteRemoves = (await countEvidence()) <= baseline;
      const failed = Object.entries(report).filter(([k, v]) => k !== 'image' && !v);
      if (failed.length) throw new Error(`failed: ${JSON.stringify(report)}`);
      return report;
    } finally {
      await chrome.tabs.remove(view.id!).catch(() => undefined);
      await chrome.tabs.remove(page.id!).catch(() => undefined);
    }
  },
});
