// C7: the full-page capture and its save, driven through the same code the header button drives — the layer's own
// full-page screenshot path, then the Downloads save. The button itself is standard panel wiring.
import { createAgentSession } from '@src/extension/agent-session';
import { layer } from '../layer';
import { newId } from '@src/store/conversations';
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { defineCheck } from './registry';
import { saveText } from '../../extension/downloads';
import { waitForLoad } from './helpers';
import { RunWriter } from '@src/agent/records';

async function captureFullPage(tabId: number) {
  const { controller } = await layer();
  const agentSession = createAgentSession(controller, { urlPolicy: { allow: [], deny: [], blocked: [] } });
  agentSession.shareTab(tabId);
  try {
    return await agentSession.call('screenshot', { tabId, fullPage: true });
  } finally {
    await controller.closeSession(agentSession);
  }
}

defineCheck({
  name: 'capture-page',
  title: 'Full-page capture and save',
  description:
    "The layer's full-page screenshot path returns the whole page as a PNG, and the capture saves to Downloads and lands in the transcript as a file entry.",
  async run() {
    const page = await chrome.tabs.create({ url: `${FIXTURE_ORIGIN}/c-text.html`, active: false });
    await waitForLoad(page.id!);
    const conversation = await (
      await import('@src/store/conversations')
    ).createConversation({
      mode: 'ask',
      tabs: [page.id!],
    });
    const report: Record<string, unknown> = {};
    try {
      // The full-page capture through the layer, the exact call the header button's handler makes.
      const result = await captureFullPage(page.id!);
      const data = result.ok ? (result as { data?: { base64?: string; mimeType?: string } }).data : undefined;
      report.captured = !!data?.base64;
      const bytes = data?.base64 ? Uint8Array.from(atob(data.base64), c => c.charCodeAt(0)) : new Uint8Array();
      report.pngBytes = bytes.length > 1000;
      // A PNG starts with the 8-byte signature 89 50 4E 47.
      report.pngHeader =
        bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;

      // The save: the same helper the handler calls, with the binary string the offscreen blob expects.
      const binary = Array.from(bytes, b => String.fromCharCode(b)).join('');
      const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
      const filename = `EA-Browser-capture-${stamp}.png`;
      const saved = await saveText({ filename, content: binary, mimeType: 'image/png' });
      report.saved = !!saved.downloadId;
      report.savedName = saved.name.includes('EA-Browser-capture-');
      const items = (await chrome.downloads?.search({ id: saved.downloadId })) ?? [];
      report.fileOnDisk = items[0]?.state === 'complete';

      // The transcript entry, written the way the handler writes it.
      const writer = new RunWriter(conversation.id, `capture-${newId()}`);
      const entry = await writer.ui('download', {
        name: saved.name,
        downloadId: saved.downloadId,
        bytes: bytes.length,
      });
      report.entryWritten = !!entry.id;
    } finally {
      await chrome.tabs.remove(page.id!).catch(() => undefined);
    }
    const failed = Object.entries(report).filter(([, v]) => v === false);
    if (failed.length) throw new Error(`failed: ${JSON.stringify(report)}`);
    return report;
  },
});
